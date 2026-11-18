// Reglas puras del dominio de pagos.
export const LOCKED_STATUSES = ['ACCEPTED', 'PAID', 'VALIDATED', 'ACEPTADO', 'PAGADO', 'VALIDADO'];
export const isLocked = (status) => LOCKED_STATUSES.includes(String(status || '').toUpperCase());

// Número de cuotas de un contrato: del plan si existe; si no, (total - enganche) / cuota.
export const installmentsTotal = (c, plan) => {
  let n = Number(plan?.installments_count || 0);
  const amt = Number(c.repayment_amount || 0);
  if (!n && amt > 0) n = Math.round((Number(c.total_value || 0) - Number(c.upfront_payment || 0)) / amt);
  return n || null;
};

// Número de pago = cuotas cubiertas tras este pago (acumulado pagado menos enganche entre cuota).
// `payments` debe venir en orden cronológico. Devuelve Map(paymentId -> número).
export const paymentNumbers = (payments, contractsByNumber, paidStatuses) => {
  const cum = new Map(); const out = new Map();
  for (const p of payments) {
    if (!paidStatuses.includes(String(p.status || '').toUpperCase())) continue;
    const k = String(p.contract_id);
    const c = contractsByNumber.get(k); if (!c) continue;
    const total = (cum.get(k) || 0) + Number(p.amount || 0);
    cum.set(k, total);
    const amt = Number(c.repayment_amount || 0);
    if (!amt) continue;
    out.set(p.id, Math.max(0, Math.floor((total - Number(c.upfront_payment || 0)) / amt + 1e-9)));
  }
  return out;
};
