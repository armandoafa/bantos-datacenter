// Dominio: planes de pago. Normaliza los valores por defecto.
export const newPlanId = () => `PLAN-${Date.now()}`;

const valueType = (v) => (v === 'Porciento' ? 'Porciento' : 'Monto');

export const buildPlan = (d) => ({
  type: d.type || 'PAYG',
  name: d.name,
  productName: d.product_name,
  totalCost: d.total_cost || 0,
  status: d.status || 'Active',
  description: d.description || '',
  upfrontPercentage: d.upfront_percentage || 0,
  interestPercentage: d.interest_percentage || 0,
  frequencyDays: d.frequency_days || null,
  installmentsCount: d.installments_count || null,
  creditPeriodMonths: d.credit_period_months || 12,
  upfrontType: valueType(d.upfront_type),
  interestType: valueType(d.interest_type),
});
