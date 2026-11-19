export const ACCEPTED_STATUSES = ['PAID', 'VALIDATED', 'ACCEPTED', 'ACEPTADO', 'PAGADO', 'VALIDADO'];

export const FAILED_STATUSES = ['FAILED', 'FALLADO', 'REJECTED', 'CANCELED', 'RECHAZADO', 'CANCELADO', 'REVERSED'];

export const UNASSIGNED_STATUSES = ['UNASSIGNED', 'NO ASIGNADO', 'PENDING_ASSIGNMENT', 'PENDIENTE', 'UNASSIGNED_PAYMENT'];

export const FINAL_STATUSES = [...ACCEPTED_STATUSES]; // Solo los aceptados son finales/bloqueados ahora

export const normalizeMethod = (method) => {
  if (!method) return 'Transferencia';
  const upper = method.toUpperCase();
  if (upper.includes('TARJETA') || upper.includes('CREDIT') || upper.includes('DEBIT')) return 'Tarjeta Crédito';
  if (upper === 'CASH') return 'Efectivo';
  if (upper === 'TRANSFER') return 'Transferencia';
  if (upper === 'CHEQUE') return 'Cheque';
  if (['Transferencia', 'Tarjeta Crédito', 'Tarjeta Débito', 'Efectivo', 'Cheque', 'CLABE'].includes(method)) return method;
  return 'Transferencia';
};
