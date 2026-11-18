// Reglas puras del dominio de contratos.
export const addDaysStr = (s, n) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d) + n * 86400000).toISOString().slice(0, 10);
};

// Número de cuotas: del plan si existe; si no, se deduce de (total - enganche) / cuota.
export const installmentsTotal = (row, plan) => {
  let n = Number(plan?.installments_count || 0);
  const amount = Number(row.repayment_amount || 0);
  if (!n && amount > 0) n = Math.round((Number(row.total_value || 0) - Number(row.upfront_payment || 0)) / amount);
  return n || null;
};

export const parseUpfront = (v) => (v !== undefined && v !== '' && v !== null ? Number(v) : null);
