// Reglas puras de licencias.
export const parseGenerate = ({ tenant_id, quantity, unit_cost }) => ({
  tenantId: tenant_id, qty: parseInt(quantity, 10), cost: parseFloat(unit_cost) || 0,
  valid: !!tenant_id && !!quantity && quantity > 0
});
// Una licencia activa no puede eliminarse.
export const canDelete = (status) => status !== 'active';
