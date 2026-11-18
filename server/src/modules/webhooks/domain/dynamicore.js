// Interpretación pura de una transacción de Dynamicore (sin I/O).
export const mapStatus = (code) => (code === 1 ? 'PAID' : (code === 2 ? 'FAILED' : 'PENDING'));

export const parseTransactions = (body) => {
  const data = body?.data || body?.message?.data;
  return Array.isArray(data) ? data : null;
};

export const parseTransaction = (tx) => {
  const extObj = tx.status?.extras || tx.extras || {};
  const binInfo = extObj.original_service?.binInformation || {};
  return {
    txId: tx.id,
    customerId: tx.client,
    amount: tx.amount,
    tenantHint: tx.extras?.tenant_id || null,
    status: mapStatus(tx.status?.code),
    card: {
      name: extObj.customer_name || extObj.name || null,
      last4: extObj.last4 || extObj.card_last4 || (extObj.first6 ? extObj.first6.slice(-4) : null) || null,
      expDate: extObj.exp_date || extObj.expiration || null,
      type: binInfo.type || extObj.card_type || extObj.type || extObj.brand || null,
      bank: binInfo.bank || extObj.bank || extObj.issuing_bank || extObj.issuer || null
    }
  };
};

// El webhook de Trustonic exige token solo si hay uno configurado.
export const isTokenValid = (expected, received) => !expected || received === expected;
