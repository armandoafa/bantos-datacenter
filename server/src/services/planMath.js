// Cálculo financiero de un término (plan) a crédito.
// - Enganche: 'Monto' = valor en $; 'Porciento' = % del precio.
// - Interés:  'Monto' = valor en $; 'Porciento' = % del precio. El interés se reparte en las mensualidades.
// - Cuota = (precio − enganche + interés) / nº de pagos.  Total a pagar = precio + interés.

const num = (v) => {
  const n = parseFloat(v);
  return Number.isFinite(n) ? n : 0;
};
const round2 = (v) => Math.round(v * 100) / 100;

export const TENANTS_WITH_PLAN_TYPES = ['tests'];
export const usesPlanTypes = (tenantId) => TENANTS_WITH_PLAN_TYPES.includes(String(tenantId || '').toLowerCase());

export function planFigures(price, plan = {}) {
  const p = num(price);
  const upRaw = num(plan.upfront_percentage);
  const inRaw = num(plan.interest_percentage);
  const upfront = round2(Math.min(p, plan.upfront_type === 'Porciento' ? p * upRaw / 100 : upRaw));
  const interest = round2(plan.interest_type === 'Porciento' ? p * inRaw / 100 : inRaw);
  const n = parseInt(plan.installments_count, 10) || 0;
  const financed = round2(Math.max(0, p - upfront) + interest);
  const installment = n > 0 && financed > 0 ? round2(financed / n) : null;
  return { price: p, upfront, interest, financed, installments: n, installment, total: round2(p + interest) };
}
