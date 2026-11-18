// Reglas puras del finiquito.
export const remainingBalance = (totalValue, paidAmount) => Math.max(0, totalValue - paidAmount);
// El contrato queda con lo ya pagado + lo liquidado + el descuento otorgado.
export const newPaidValue = (current, amount, discount) => parseFloat(current || 0) + amount + discount;
