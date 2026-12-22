// Bloqueo automático por mora: revisa contratos de crédito con equipo enrolado en Trustonic cuya cuota vigente
// venció (más los días de gracia del tenant) sin pago registrado, y envía Lock al dispositivo.
// Al registrarse el pago, el flujo de pagos ya desbloquea/recarga el equipo (reloadDevice).
import { computeNextPayment } from './nextPayment.js';

const ALREADY_BLOCKED = /bloq|lock|liber|releas|robad|stolen|inactiv|archiv/i;
const isUnlocked = (s) => /unlock|desbloq/i.test(String(s || ''));

/**
 * Decide si un contrato debe bloquearse. Pura (testeable).
 * @param {object} c       fila de contract_history
 * @param {object|null} d  fila de trustonic_devices del IMEI (status, service, expiration_date)
 * @param {number} graceDays días de gracia: se bloquea cuando los días de atraso SUPERAN la gracia
 * @returns {{ lock: boolean, reason: string, np?: object }}
 */
export function shouldAutoLock(c, d, graceDays = 1, now = new Date()) {
  if (!c?.imei) return { lock: false, reason: 'sin IMEI' };
  if (!d) return { lock: false, reason: 'IMEI no enrolado en Trustonic' };
  const st = String(d.status || '');
  if (ALREADY_BLOCKED.test(st) && !isUnlocked(st)) return { lock: false, reason: `ya en estado ${st}` };
  const np = computeNextPayment(c, now);
  if (np.status !== 'overdue') return { lock: false, reason: `al corriente (${np.status})`, np };
  if (np.daysOverdue <= graceDays) return { lock: false, reason: `en gracia (${np.daysOverdue}/${graceDays} días)`, np };
  // Prepago: Trustonic bloquea solo al vencer nextDue; solo se fuerza si sigue vigente/activo tras vencer el pago
  if (/pre/i.test(String(d.service || '')) && d.expiration_date && new Date(d.expiration_date).getTime() > now.getTime()) {
    return { lock: false, reason: 'prepago vigente en Trustonic (se bloqueará al expirar)', np };
  }
  return { lock: true, reason: `cuota del ${np.nextPaymentDate} vencida hace ${np.daysOverdue} días`, np };
}

/**
 * Ejecuta la revisión. dryRun=true solo reporta. Devuelve el detalle por contrato candidato.
 * `lockFn(tenantId, imei, message)` envía el Lock (inyectable para pruebas).
 */
export async function runAutoLock(pool, { lockFn, dryRun = true, tenantId = null, now = new Date() } = {}) {
  const [settings] = await pool.query('SELECT tenant_id, auto_lock_enabled, auto_lock_grace_days FROM tenant_settings');
  const cfg = new Map(settings.map(s => [s.tenant_id, s]));
  const params = [];
  let where = `c.imei IS NOT NULL AND c.imei <> '' AND COALESCE(c.repayment_amount, 0) > 0`;
  if (tenantId) { where += ' AND c.tenant_id = ?'; params.push(tenantId); }
  const [rows] = await pool.query(
    `SELECT c.*, d.status AS dev_status, d.service AS dev_service, d.expiration_date AS dev_expiration
       FROM contract_history c
       LEFT JOIN trustonic_devices d ON d.imei1 = c.imei
      WHERE ${where}`, params);

  const results = [];
  for (const c of rows) {
    const s = cfg.get(c.tenant_id);
    if (s && Number(s.auto_lock_enabled) === 0) continue; // activo por defecto en todos los tenants
    const grace = s?.auto_lock_grace_days != null ? Number(s.auto_lock_grace_days) : 1;
    const dev = c.dev_status == null && c.dev_service == null ? null : { status: c.dev_status, service: c.dev_service, expiration_date: c.dev_expiration };
    const v = shouldAutoLock(c, dev, grace, now);
    if (!v.lock) continue;
    const item = { tenantId: c.tenant_id, contract: c.contract_number || c.upya_id, client: c.client_name, imei: c.imei, nextPaymentDate: v.np.nextPaymentDate, daysOverdue: v.np.daysOverdue, reason: v.reason };
    if (!dryRun) {
      try {
        await lockFn(c.tenant_id, c.imei, 'Pago vencido. Comuníquese para regularizar su cuenta.');
        await pool.query(
          `INSERT INTO trustonic_logs (imei1, tenant_id, operation_date, operation_type, status, comment) VALUES (?, ?, NOW(), 'Bloqueo automático por mora', 'Bloqueado', ?)`,
          [c.imei, c.tenant_id, `Contrato ${item.contract}: ${v.reason}`]);
        item.locked = true;
      } catch (e) {
        item.locked = false; item.error = e.message;
        await pool.query(
          `INSERT INTO trustonic_logs (imei1, tenant_id, operation_date, operation_type, status, comment) VALUES (?, ?, NOW(), 'Bloqueo automático por mora', 'Error', ?)`,
          [c.imei, c.tenant_id, `Contrato ${item.contract}: ${e.message}`.slice(0, 500)]).catch(() => {});
      }
    }
    results.push(item);
  }
  return { dryRun, count: results.length, results };
}

/** Programa la revisión diaria a la hora indicada (hora de México). */
export function scheduleAutoLock(run, { hour = 9 } = {}) {
  let lastDay = null;
  const tick = async () => {
    const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Mexico_City', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' }).formatToParts(new Date());
    const get = (t) => parts.find(p => p.type === t)?.value;
    const day = `${get('year')}-${get('month')}-${get('day')}`;
    if (Number(get('hour')) >= hour && lastDay !== day) {
      lastDay = day;
      try { const r = await run(); console.log(`[AutoLock] ${day}: ${r.count} equipo(s) ${r.dryRun ? 'detectados (simulación)' : 'procesados'}`); }
      catch (e) { console.error('[AutoLock] Error:', e.message); }
    }
  };
  return setInterval(tick, 10 * 60 * 1000);
}
