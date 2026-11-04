/**
 * Sincroniza los pagos de Upya (detalle por contrato) hacia la tabla `payments` de Bantos.
 *
 * Uso (desde server/):
 *   node src/scripts/sync-upya-payments.js --tenant c-romel               # DRY-RUN (default): solo genera CSV/JSON
 *   node src/scripts/sync-upya-payments.js --tenant c-romel --limit 5     # prueba rápida con 5 contratos
 *   node src/scripts/sync-upya-payments.js --tenant c-romel --only BHNMEXMLX6HK,ABC123XYZ9
 *   node src/scripts/sync-upya-payments.js --tenant c-romel --commit      # escribe en BD y recalcula paid_value
 *   node src/scripts/sync-upya-payments.js --tenant c-romel --commit --from-json <archivo.json>  # importa un dry-run ya revisado
 */
import fs from 'fs';
import { PAID_STATUS_SQL } from '../services/paymentStatus.js';
import path from 'path';
import pool from '../config/db.js';
import { scrapeUpyaContractPayments, parseDetailPaymentRow } from '../upyaContractPaymentsScraper.js';
import { applyCreatorsAndTotals } from '../upyaCreatorMapping.js';

const args = process.argv.slice(2);
const arg = (name, def = null) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? (args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : true) : def;
};

const tenantId = arg('tenant', 'c-romel');
const commit = !!arg('commit', false);
const limit = arg('limit') ? parseInt(arg('limit'), 10) : Infinity;
const only = arg('only') ? String(arg('only')).split(',').map(s => s.trim()) : null;
const fromJson = arg('from-json');
const outDir = path.resolve(process.cwd(), 'exports');

const csvEscape = (v) => {
  if (v === null || v === undefined) return '';
  const s = v instanceof Date ? v.toISOString() : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

async function main() {
  console.log(`[sync-upya-payments] tenant=${tenantId} modo=${commit ? 'COMMIT' : 'DRY-RUN'}`);

  let scraped;
  if (fromJson) {
    scraped = JSON.parse(fs.readFileSync(fromJson, 'utf8'));
    console.log(`Usando datos previamente extraídos: ${fromJson}`);
  } else {
    const [rows] = await pool.query('SELECT upya_user, upya_pass FROM tenants WHERE tenant_id = ?', [tenantId]);
    const user = rows[0]?.upya_user || process.env.UPYA_USER;
    const pass = rows[0]?.upya_pass || process.env.UPYA_PASS;
    if (!user || !pass) throw new Error(`No hay credenciales Upya para el tenant ${tenantId}`);
    console.log(`Credenciales Upya: ${user}`);

    scraped = await scrapeUpyaContractPayments(user, pass, {
      limit, only,
      onProgress: (i, n, c) => console.log(`  [${i}/${n}] ${c}`)
    });
  }

  // Normalizar
  const payments = [];
  const summary = [];
  for (const c of scraped.contracts) {
    const parsed = c.payments.map(p => parseDetailPaymentRow(p, c.contractNumber));
    payments.push(...parsed);
    const accepted = parsed.filter(p => !p.status || ['ACCEPTED', 'COMPLETED'].includes(p.status));
    summary.push({
      contractNumber: c.contractNumber,
      paymentsCount: parsed.length,
      totalPaid: accepted.reduce((s, p) => s + p.amount, 0),
      currency: parsed.find(p => p.currency)?.currency || null,
      upyaListPaid: (c.listRow || []).find(x => /^[A-Z]{3}\s?[\d,.]+$/.test(x)) || null,
      error: c.error
    });
  }

  // Exportar
  fs.mkdirSync(outDir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const base = path.join(outDir, `upya_payments_${tenantId}_${stamp}`);
  if (!fromJson) fs.writeFileSync(`${base}.json`, JSON.stringify(scraped, null, 2));

  const pHeader = ['contract_number', 'transaction_id', 'payment_date', 'amount', 'currency', 'method', 'status', 'raw'];
  fs.writeFileSync(`${base}_pagos.csv`, [pHeader.join(',')].concat(payments.map(p =>
    [p.contractNumber, p.transactionId, p.paymentDate, p.amount, p.currency, p.method, p.status, p.raw.join(' | ')].map(csvEscape).join(','))).join('\n'));

  const sHeader = ['contract_number', 'num_pagos', 'total_pagado', 'moneda', 'pagado_segun_listado_upya', 'error'];
  fs.writeFileSync(`${base}_resumen_contratos.csv`, [sHeader.join(',')].concat(summary.map(s =>
    [s.contractNumber, s.paymentsCount, s.totalPaid, s.currency, s.upyaListPaid, s.error].map(csvEscape).join(','))).join('\n'));

  console.log(`\nContratos: ${summary.length} | Pagos: ${payments.length} | Contratos sin pagos: ${summary.filter(s => !s.paymentsCount).length} | Errores: ${scraped.errors?.length || 0}`);
  console.log(`Archivos:\n  ${base}_pagos.csv\n  ${base}_resumen_contratos.csv${fromJson ? '' : `\n  ${base}.json`}`);

  if (!commit) {
    console.log('\nDRY-RUN: no se escribió nada en la BD. Revisa los CSV y vuelve a correr con --commit --from-json <json>.');
    return;
  }

  // ---- Escritura en BD ----
  let inserted = 0, updated = 0, failed = 0, skipped = 0;
  let matched = 0;
  const usedIds = new Set();
  for (const p of payments) {
    if (!p.paymentDate || !p.amount) { skipped++; continue; }
    // ID determinista: transactionId si existe; si no, hash estable de contrato+fecha+monto
    const key = p.transactionId || `${p.contractNumber}-${p.paymentDate.getTime()}-${p.amount}`;
    const upyaId = `PAY-${key}`;
    try {
      // ¿Ya existe este pago (sincronizado antes por API u otro origen)? Mismo contrato, monto y fecha ±1 día
      const [ex] = await pool.query(
        `SELECT id FROM payments WHERE tenant_id = ? AND contract_id = ? AND amount = ? AND upya_id <> ?
           AND ABS(DATEDIFF(payment_date, ?)) <= 1 ORDER BY ABS(DATEDIFF(payment_date, ?)), id`,
        [tenantId, p.contractNumber, p.amount, upyaId, p.paymentDate, p.paymentDate]);
      const hit = ex.find(e => !usedIds.has(e.id));
      if (hit) {
        usedIds.add(hit.id);
        await pool.query('UPDATE payments SET currency = COALESCE(currency, ?) WHERE id = ?', [p.currency, hit.id]);
        matched++;
        continue;
      }

      const [cRows] = await pool.query('SELECT client_id FROM contract_history WHERE contract_number = ? AND tenant_id = ? LIMIT 1', [p.contractNumber, tenantId]);
      const [res] = await pool.query(
        `INSERT INTO payments (upya_id, transaction_id, tenant_id, contract_id, client_id, amount, currency, method, status, payment_date)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE contract_id=VALUES(contract_id), client_id=COALESCE(VALUES(client_id), client_id),
           amount=VALUES(amount), currency=VALUES(currency), method=COALESCE(VALUES(method), method),
           status=COALESCE(VALUES(status), status), payment_date=VALUES(payment_date)`,
        [upyaId, p.transactionId, tenantId, p.contractNumber, cRows[0]?.client_id || null, p.amount, p.currency,
         p.method || 'CASH', p.status || 'ACCEPTED', p.paymentDate]
      );
      if (res.affectedRows === 1) inserted++; else updated++;
    } catch (e) {
      failed++;
      console.error(`  Error pago ${upyaId} (${p.contractNumber}): ${e.message}`);
    }
  }
  console.log(`Pagos ya existentes en Bantos (no duplicados): ${matched}`);

  // Recalcular paid_value por contrato
  const [r] = await pool.query(
    `UPDATE contract_history h
     JOIN (SELECT contract_id, SUM(amount) total FROM payments
           WHERE tenant_id = ? AND UPPER(status) IN ${PAID_STATUS_SQL} GROUP BY contract_id) p
       ON p.contract_id = h.contract_number
     SET h.paid_value = p.total
     WHERE h.tenant_id = ?`, [tenantId, tenantId]);

  console.log(`\nBD: insertados=${inserted} actualizados=${updated} omitidos=${skipped} fallidos=${failed} | contratos con paid_value recalculado=${r.affectedRows}`);

  // Creador, organización y valor total de cada contrato (y herencia a sus pagos)
  await applyCreatorsAndTotals(pool, tenantId, scraped);
}

main()
  .catch(err => { console.error('[sync-upya-payments] ERROR:', err.message); process.exitCode = 1; })
  .finally(() => pool.end());
