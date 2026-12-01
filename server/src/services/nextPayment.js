// Cálculo de la fecha de próximo pago de un contrato (calendario fijo).
//
// Modelo: el contrato nace en `registration_date`. El enganche (upfront) se paga en la fecha de registro
// y cada cuota k (k = 1..N) vence en registration_date + k * frequencyDays. La cuota vigente es la primera
// que aún no está cubierta por lo pagado. Validado contra `nextDueDate` de Upya (contrato A12375131:
// 500 de enganche + 10 cuotas de 317 pagadas -> registro + 11 * 15 días = 2026-10-30).

import { planFigures, usesPlanTypes } from './planMath.js';

const DAY_MS = 86400000;

export function toDateOnly(v) {
  if (!v) return null;
  if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)) return v;
  const d = v instanceof Date ? v : new Date(v);
  if (isNaN(d.getTime())) return null;
  // Columnas DATE de MySQL llegan como Date a medianoche local: usar la fecha calendario tal cual
  if (v instanceof Date && d.getHours() === 0 && d.getMinutes() === 0 && d.getSeconds() === 0 && d.getMilliseconds() === 0) {
    const p = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  }
  // Marcas de tiempo (p. ej. UTC de Upya): fecha calendario en hora de México
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Mexico_City' }).format(d);
}

function addDays(dateStr, days) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const t = Date.UTC(y, m - 1, d) + days * DAY_MS;
  return new Date(t).toISOString().slice(0, 10);
}

function diffDays(aStr, bStr) {
  const [ay, am, ad] = aStr.split('-').map(Number);
  const [by, bm, bd] = bStr.split('-').map(Number);
  return Math.round((Date.UTC(ay, am - 1, ad) - Date.UTC(by, bm - 1, bd)) / DAY_MS);
}

export function todayMx(now = new Date()) {
  return toDateOnly(now);
}

const SETTLED_STATUSES = ['PAIDOFF', 'PAID_OFF', 'SETTLED', 'FINIQUITADO', 'CANCELLED', 'CANCELED', 'REJECTED'];

/**
 * @param {object} c  fila de contract_history (registration_date, repayment_frequency, repayment_amount,
 *                    upfront_payment, total_value, paid_value, status)
 * @param {Date}   now
 * @returns {{ nextPaymentDate: string|null, status: 'paid'|'ok'|'due_soon'|'overdue'|'no_schedule',
 *             daysOverdue: number, daysUntil: number|null, installmentAmount: number|null, installmentsCovered: number }}
 */
export function computeNextPayment(c, now = new Date()) {
  const total = Number(c.total_value || 0);
  const paid = Number(c.paid_value || 0);
  const upfront = Number(c.upfront_payment || 0);
  const freq = parseInt(c.repayment_frequency, 10) || 15;
  const amount = Number(c.repayment_amount || 0) || null;
  const reg = toDateOnly(c.registration_date);
  const today = todayMx(now);

  const base = { nextPaymentDate: null, daysOverdue: 0, daysUntil: null, installmentAmount: amount, installmentsCovered: 0 };

  if ((total > 0 && paid >= total - 0.005) || SETTLED_STATUSES.includes(String(c.status || '').toUpperCase())) {
    return { ...base, status: 'paid' };
  }
  if (!reg || !amount) return { ...base, status: 'no_schedule' };

  let next;
  let covered = 0;
  if (paid + 0.005 < upfront) {
    next = reg; // el enganche vence en la fecha de registro
  } else {
    covered = Math.floor((paid - upfront) / amount + 1e-9);
    next = addDays(reg, (covered + 1) * freq);
  }

  const delta = diffDays(next, today);
  let status = 'ok';
  let daysOverdue = 0;
  if (delta < 0) { status = 'overdue'; daysOverdue = -delta; } else if (delta <= 3) { status = 'due_soon'; }
  return { ...base, nextPaymentDate: next, status, daysOverdue, daysUntil: delta, installmentsCovered: covered };
}

// Cuota por periodo a partir de un plan: (total - enganche) / número de cuotas
export function installmentFromPlan(totalValue, upfront, installments) {
  const n = Number(installments || 0);
  if (!n) return null;
  const v = (Number(totalValue || 0) - Number(upfront || 0)) / n;
  return v > 0 ? Math.round(v * 100) / 100 : null;
}

// Normaliza el nombre de un plan para empatar "ESTANDAR - PAGO A 36 QUINCENAS " con el catálogo
export function normalizePlanName(s) {
  return String(s || '').trim().replace(/\s+/g, ' ').toUpperCase();
}

/**
 * Busca un plan del catálogo (payment_plans) por id o por nombre y copia sus parámetros al contrato
 * (plan_id, deal_name, repayment_frequency, upfront_payment, repayment_amount) cuando no vienen fijados.
 * Devuelve el plan o null.
 */
export async function applyPlanToContract(pool, tenantId, contractKey, { planId, planName, force = false } = {}) {
  const [cs] = await pool.query(
    'SELECT * FROM contract_history WHERE tenant_id = ? AND (upya_id = ? OR contract_number = ?) LIMIT 1',
    [tenantId, contractKey, contractKey]
  );
  if (!cs.length) return null;
  const c = cs[0];

  let plan = null;
  if (planId) {
    const [p] = await pool.query('SELECT * FROM payment_plans WHERE tenant_id = ? AND (upya_id = ? OR id = ?) LIMIT 1', [tenantId, planId, planId]);
    plan = p[0] || null;
  }
  if (!plan && planName) {
    const [all] = await pool.query('SELECT * FROM payment_plans WHERE tenant_id = ?', [tenantId]);
    const wanted = normalizePlanName(planName);
    plan = all.find(p => normalizePlanName(p.name) === wanted) || null;
  }
  if (!plan) return null;

  const freq = plan.frequency_days || c.repayment_frequency || 15;

  // Tenants con enganche/interés en $ o % por término: cuota con interés y total = precio + interés.
  if (usesPlanTypes(tenantId)) {
    const isCredit = ['CRÉDITO', 'CREDITO', 'INSTALMENTS', 'ABONO'].includes(String(plan.type || '').trim().toUpperCase());
    // Solo al crearse (sin cuota aún): total_value todavía es el precio del dispositivo, así no se suma el interés dos veces.
    if (!Number(c.repayment_amount)) {
      const price = Number(c.total_value || 0);
      const f = planFigures(price, plan);
      await pool.query(
        `UPDATE contract_history SET plan_id = ?, deal_name = ?, repayment_frequency = ?, upfront_payment = ?, repayment_amount = ?, total_value = ? WHERE id = ?`,
        [plan.upya_id, plan.name, freq, isCredit ? f.upfront : price, isCredit ? f.installment : null, isCredit ? f.total : price, c.id]
      );
    } else {
      await pool.query('UPDATE contract_history SET plan_id = ?, deal_name = ?, repayment_frequency = ? WHERE id = ?', [plan.upya_id, plan.name, freq, c.id]);
    }
    return plan;
  }

  const upfront = Number(plan.upfront_percentage || 0); // en este catálogo el campo guarda el monto de enganche
  const upfrontVal = force || !Number(c.upfront_payment) ? upfront : Number(c.upfront_payment);
  const amount = force || !Number(c.repayment_amount)
    ? installmentFromPlan(c.total_value, upfrontVal, plan.installments_count)
    : Number(c.repayment_amount);

  await pool.query(
    `UPDATE contract_history SET plan_id = ?, deal_name = ?, repayment_frequency = ?, upfront_payment = ?, repayment_amount = ? WHERE id = ?`,
    [plan.upya_id, plan.name, freq, upfrontVal, amount, c.id]
  );
  return plan;
}

/**
 * Recalcula y guarda contract_history.next_payment_date. Idempotente; llamar tras crear/editar pagos o el plan.
 */
export async function refreshContractNextPayment(pool, tenantId, contractKey) {
  if (!contractKey) return null;
  const [cs] = await pool.query(
    'SELECT * FROM contract_history WHERE tenant_id = ? AND (upya_id = ? OR contract_number = ?) LIMIT 1',
    [tenantId, contractKey, contractKey]
  );
  if (!cs.length) return null;
  const c = cs[0];
  const result = computeNextPayment(c);
  await pool.query('UPDATE contract_history SET next_payment_date = ? WHERE id = ?', [result.nextPaymentDate, c.id]);
  return { ...result, contract: c };
}
