// Interpretación pura de estados de cuenta bancarios y conciliación (sin I/O).

const DATE_RE = /^(\d{2}-[A-Z]{3}-\d{2})/;

// Estados en PDF: cada movimiento empieza con fecha; un depósito es un movimiento cuyo saldo sube.
export const parsePdfDeposits = (text) => {
  const lines = text.split('\n');
  const deposits = [];
  let currentTx = null;
  let currentBalance = null;

  const processTx = (tx) => {
    if (!tx || tx.amounts.length === 0) return;
    const newBalance = tx.amounts[tx.amounts.length - 1];
    if (currentBalance === null) { currentBalance = newBalance; return; }
    const diff = newBalance - currentBalance;
    if (diff > 0.01) {
      let depositAmount = tx.amounts[0];
      if (Math.abs(depositAmount - diff) > 0.05) depositAmount = Math.round(diff * 100) / 100;
      deposits.push({ date: tx.date, amount: depositAmount, description: tx.description });
    }
    currentBalance = newBalance;
  };

  for (const raw of lines) {
    const line = raw.trim();
    const dateMatch = line.match(DATE_RE);
    if (dateMatch) {
      processTx(currentTx);
      currentTx = { date: dateMatch[1], description: line, amounts: [] };
    } else if (currentTx) {
      currentTx.description += ' ' + line;
    }
    if (currentTx) {
      const m = line.match(/\$[\d,]+\.\d{2}/g);
      if (m) for (const a of m) currentTx.amounts.push(parseFloat(a.replace(/[$,]/g, '')));
    }
  }
  processTx(currentTx);
  return deposits;
};

export const parseCsvDeposits = (records) => {
  const deposits = [];
  for (const r of records) {
    const dep = parseFloat(r.Deposito || 0);
    if (dep > 0) deposits.push({ date: r.Fecha, amount: dep, description: r.Descripcion });
  }
  return deposits;
};

export const isPdf = (filename) => String(filename).toLowerCase().endsWith('.pdf');

// Empareja cada depósito con un pago pendiente cuyo neto estimado coincide (±0.01). Cada pago se usa una sola vez.
export const matchDeposits = (deposits, payments) => {
  const pool = payments.map(p => ({ ...p, matched: false }));
  const matches = [];
  let unmatched = 0;
  for (const d of deposits) {
    const p = pool.find(x => !x.matched && Math.abs(parseFloat(x.estimated_net) - d.amount) < 0.01);
    if (p) { p.matched = true; matches.push({ payment: p, deposit: d }); }
    else unmatched++;
  }
  return { matches, unmatched };
};
