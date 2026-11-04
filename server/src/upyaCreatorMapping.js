/**
 * Asigna creador (created_by_user_id), organización (org_id) y valor total a los contratos
 * importados desde Upya, y propaga creador/organización a sus pagos.
 *
 * Criterios:
 *  - Usuario: se cruza por nombre el "App user" que muestra Upya en el listado de contratos
 *    (ej. "L. BAUTISTA RUIZ") con users.contact_name. Solo se asigna si la coincidencia es única.
 *  - Organización: la tienda cuyo `administrator` coincide con ese usuario; si no, por nombre
 *    de entidad de Upya (ej. PLAYZONE = org "Playzone").
 *  - Valor total: pagado + pendiente ("MXN 3,560 paid" + "MXN 5,100 left") del detalle del contrato.
 *  - Pagos: heredan creador y organización del contrato (Upya no indica quién registró cada pago).
 *  - Sin coincidencia: se deja vacío (nunca se inventa).
 */
const norm = s => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim();
const money = s => { const m = String(s || '').match(/[\d,.]+/); return m ? parseFloat(m[0].replace(/,/g, '')) : null; };

function matchUser(appUser, users) {
  const toks = norm(appUser).split(' ').filter(Boolean);
  if (!toks.length) return null;
  const initial = toks[0].length === 1 ? toks[0] : null;
  const surnames = toks.slice(initial ? 1 : 0).filter(s => s.length > 2);
  if (!surnames.length) return null;
  const cands = users.filter(u => {
    const name = norm(u.contact_name || u.username);
    const first = name.split(' ')[0];
    const surnameOk = surnames.some(s => name.includes(s) || norm(u.username).includes(s));
    const firstOk = initial ? first.startsWith(initial) : toks.some(t => t.length > 2 && name.split(' ').includes(t));
    return surnameOk && firstOk;
  });
  return cands.length === 1 ? cands[0] : null;
}

export async function applyCreatorsAndTotals(pool, tenantId, scraped, { dryRun = false, log = console.log } = {}) {
  const [users] = await pool.query('SELECT id, username, contact_name FROM users WHERE tenant_id = ?', [tenantId]);
  const [orgs] = await pool.query('SELECT id, name, administrator FROM org_structure WHERE tenant_id = ?', [tenantId]);

  const report = [];
  const stats = { contracts: 0, withUser: 0, withOrg: 0, totals: 0, payments: 0 };

  for (const c of scraped.contracts) {
    const row = c.listRow || [];
    const entity = row[1];
    const appUser = row[6];
    const user = matchUser(appUser, users);

    let org = null;
    if (user) org = orgs.find(o => o.administrator && norm(o.administrator) === norm(user.contact_name));
    if (!org) org = orgs.find(o => norm(o.name) === norm(entity));

    const paid = money(c.summary?.paid);
    const left = money(c.summary?.left);
    const total = paid !== null && left !== null ? paid + left : null;

    report.push({ contrato: c.contractNumber, usuario: user?.contact_name || '(vacío)', org: org?.name || '(vacío)', total });
    if (dryRun) continue;

    const [r] = await pool.query(
      `UPDATE contract_history SET
         created_by_user_id = COALESCE(?, created_by_user_id),
         org_id = COALESCE(?, org_id),
         total_value = CASE WHEN ? IS NOT NULL AND (total_value IS NULL OR total_value = 0) THEN ? ELSE total_value END
       WHERE contract_number = ? AND tenant_id = ?`,
      [user?.id ?? null, org?.id ?? null, total, total, c.contractNumber, tenantId]);
    if (!r.affectedRows) continue;
    stats.contracts++;
    if (user) stats.withUser++;
    if (org) stats.withOrg++;
    if (total !== null) stats.totals++;

    if (user || org) {
      const [p] = await pool.query(
        `UPDATE payments SET created_by_user_id = COALESCE(created_by_user_id, ?), org_id = COALESCE(org_id, ?)
         WHERE contract_id = ? AND tenant_id = ?`,
        [user?.id ?? null, org?.id ?? null, c.contractNumber, tenantId]);
      stats.payments += p.affectedRows;
    }
  }

  if (dryRun) console.table?.(report);
  log(`[Creadores] contratos=${stats.contracts} con_usuario=${stats.withUser} con_org=${stats.withOrg} con_total=${stats.totals} pagos_actualizados=${stats.payments}`);
  return { stats, report };
}
