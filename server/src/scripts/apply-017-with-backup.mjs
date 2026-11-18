import pool from '../config/db.js';
const q = async (s, p) => (await pool.query(s, p))[0];
try {
  await q('CREATE TABLE IF NOT EXISTS payments_bak_20261017 AS SELECT * FROM payments');
  await q('CREATE TABLE IF NOT EXISTS contract_history_bak_20261017 AS SELECT * FROM contract_history');
  console.log('Respaldo OK:', (await q('SELECT COUNT(*) n FROM payments_bak_20261017'))[0].n, 'pagos,',
    (await q('SELECT COUNT(*) n FROM contract_history_bak_20261017'))[0].n, 'contratos');
  const cols = await q("SHOW COLUMNS FROM payments LIKE 'currency'");
  if (cols.length) console.log('Columna currency ya existe');
  else { await q('ALTER TABLE payments ADD COLUMN currency VARCHAR(3) NULL'); console.log('Migración 017 aplicada'); }
  console.log('Pagos c-romel antes:', (await q("SELECT COUNT(*) n, COALESCE(SUM(amount),0) s FROM payments WHERE tenant_id='c-romel'"))[0]);
} finally { await pool.end(); }
