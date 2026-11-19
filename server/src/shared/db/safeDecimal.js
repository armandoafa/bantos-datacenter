// Helper: Sanitizar valores para columnas DECIMAL en MySQL
export const safeDecimal = (val) => {
  const n = parseFloat(val);
  if (isNaN(n) || !isFinite(n)) return 0;
  // Evitar desbordamiento de decimal(20,2) -> max 18 dígitos enteros
  if (n > 999999999999999999.99) return 999999999999999999.99;
  if (n < -999999999999999999.99) return -999999999999999999.99;
  return n;
};
