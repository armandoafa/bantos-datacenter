// Número de pago de cada pago aceptado: se acumula lo pagado por contrato en orden cronológico y se
// calcula cuántas cuotas quedan cubiertas tras descontar el enganche. 0 = enganche / abono previo a la 1a cuota.
import { PAID_STATUSES } from './paymentStatus.js';
import { normalizePlanName } from './nextPayment.js';

export async function computePaymentNumbers(pool, tenantId) {
  const [allPays] = await pool.query(
    'SELECT id, contract_id, amount, status FROM payments WHERE tenant_id = ? AND contract_id IS NOT NULL ORDER BY payment_date ASC, id ASC',
    [tenantId]
  );
  const [cons] = await pool.query(
    'SELECT contract_number, upfront_payment, repayment_amount, total_value, plan_id, deal_name FROM contract_history WHERE tenant_id = ?',
    [tenantId]
  );
  const [plans] = await pool.query('SELECT upya_id, name, installments_count FROM payment_plans WHERE tenant_id = ?', [tenantId]);
  const planById = new Map(plans.map(p => [String(p.upya_id), p]));
  const planByName = new Map(plans.map(p => [normalizePlanName(p.name), p]));
  const conBy = new Map(cons.map(c => [String(c.contract_number), c]));

  const cum = new Map();
  const numById = new Map();
  for (const p of allPays) {
    if (!PAID_STATUSES.includes(String(p.status || '').toUpperCase())) continue;
    const k = String(p.contract_id);
    const c = conBy.get(k);
    if (!c) continue;
    const total = (cum.get(k) || 0) + Number(p.amount || 0);
    cum.set(k, total);
    const amt = Number(c.repayment_amount || 0);
    if (!amt) continue;
    numById.set(p.id, Math.max(0, Math.floor((total - Number(c.upfront_payment || 0)) / amt + 1e-9)));
  }

  const totalFor = (contractId) => {
    const c = conBy.get(String(contractId));
    if (!c) return null;
    const pl = planById.get(String(c.plan_id)) || planByName.get(normalizePlanName(c.deal_name));
    let n = Number(pl?.installments_count || 0);
    const amt = Number(c.repayment_amount || 0);
    if (!n && amt > 0) n = Math.round((Number(c.total_value || 0) - Number(c.upfront_payment || 0)) / amt);
    return n || null;
  };

  return { numById, totalFor };
}

// Texto para mostrar: "10/24", o "Enganche (0/24)" si aún no cubre una cuota
export function formatPaymentNumber(number, total) {
  if (number == null) return '';
  const t = total ? `/${total}` : '';
  return number === 0 ? `Enganche / abono previo (0${t})` : `${number}${t}`;
}

export async function paymentNumberLabel(pool, tenantId, payment) {
  try {
    const { numById, totalFor } = await computePaymentNumbers(pool, tenantId);
    return formatPaymentNumber(numById.has(payment.id) ? numById.get(payment.id) : null, totalFor(payment.contract_id));
  } catch (e) {
    console.error('paymentNumberLabel:', e.message);
    return '';
  }
}
