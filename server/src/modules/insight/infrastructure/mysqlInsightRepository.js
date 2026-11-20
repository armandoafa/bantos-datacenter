const where = (tenantId) => (tenantId ? { w: 'WHERE tenant_id = ?', p: [tenantId] } : { w: '', p: [] });

export const createMysqlInsightRepository = (pool) => ({
  // Solo id y nombre de tenants activos (sin credenciales) para el selector de Insight
  async tenants() {
    const [rows] = await pool.query('SELECT id, tenant_id, company_name FROM tenants WHERE status = ? ORDER BY company_name ASC', ['active']);
    return rows;
  },
  async clearing(tenantId) {
    const [rows] = await pool.query(`
      SELECT 
          p.id, p.transaction_id, p.tenant_id, t.company_name AS tenant_name, p.payment_date, p.amount, p.method, p.status,
          p.is_recurring, p.is_reconciled, p.bank_reference, p.client_id AS customer_id, p.customer_name,
          p.card_last4, p.card_exp_date, p.card_type, p.issuing_bank,
          ROUND(p.amount * 0.035 + 2.50, 2) AS estimated_fee,
          ROUND(p.amount - (p.amount * 0.035 + 2.50), 2) AS estimated_net
      FROM payments p
      LEFT JOIN tenants t ON p.tenant_id = t.tenant_id
      ${tenantId ? 'WHERE p.tenant_id = ?' : ''}
      ORDER BY p.payment_date DESC LIMIT 1000`, tenantId ? [tenantId] : []);
    return rows;
  },
  async pendingForReconcile() {
    const [r] = await pool.query(`
      SELECT p.id, p.transaction_id, p.amount, p.payment_date,
             ROUND(p.amount - (p.amount * 0.035 + 2.50), 2) AS estimated_net
      FROM payments p
      WHERE p.status IN ('PAID', 'SUCCESS') AND (p.is_reconciled = 0 OR p.is_reconciled IS NULL)`);
    return r;
  },
  async markReconciled(paymentId, reference) {
    await pool.query('UPDATE payments SET is_reconciled = 1, reconciled_at = NOW(), bank_reference = ? WHERE id = ?', [reference, paymentId]);
  },
  async dashboard(tenantId) {
    const { w, p } = where(tenantId);
    const one = async (sql) => (await pool.query(sql, p))[0][0];
    const { total_value } = await one(`SELECT SUM(total_value) as total_value FROM contract_history ${w}`);
    const { paid_value } = await one(`SELECT SUM(paid_value) as paid_value FROM contract_history ${w}`);
    const { total_contracts } = await one(`SELECT COUNT(*) as total_contracts FROM contract_history ${w}`);
    const { total_clients } = await one(`SELECT COUNT(*) as total_clients FROM client_history ${w}`);
    const { total_devices } = await one(`SELECT COUNT(*) as total_devices FROM inventory ${w}`);
    const [monthly] = await pool.query(
      `SELECT DATE_FORMAT(created_at_upya, '%Y-%m') as month, SUM(total_value) as sales_val, COUNT(*) as count 
       FROM contract_history ${w} GROUP BY month ORDER BY month DESC LIMIT 12`, p);
    const [byStatus] = await pool.query(`SELECT status, COUNT(*) as count FROM contract_history ${w} GROUP BY status`, p);
    return { total_value, paid_value, total_contracts, total_clients, total_devices, monthly, byStatus };
  },
  async reports(tenantId, type, limit, offset) {
    const conds = []; const params = [];
    if (tenantId) { conds.push('tenant_id = ?'); params.push(tenantId); }
    if (type) { conds.push('process_type = ?'); params.push(type); }
    const [rows] = await pool.query(
      `SELECT id, tenant_id, process_type, process_id, status, created_at, detail FROM operation_logs
       ${conds.length ? `WHERE ${conds.join(' AND ')}` : ''} ORDER BY created_at DESC LIMIT ? OFFSET ?`,
      [...params, Number(limit), Number(offset)]);
    return rows;
  },
  async trustonicStats(tenantId) {
    const { w, p } = where(tenantId);
    const [[{ total }]] = await pool.query(`SELECT COUNT(*) as total FROM trustonic_devices ${w}`, p);
    const [statusBreakdown] = await pool.query(
      `SELECT status, COUNT(*) as count FROM trustonic_devices ${w} GROUP BY status
       HAVING status IS NOT NULL AND status != '' AND LENGTH(status) < 50 ORDER BY count DESC`, p);
    const [brandBreakdown] = await pool.query(
      `SELECT COALESCE(brand, 'Generic') as brand, COUNT(*) as count FROM trustonic_devices ${w} GROUP BY brand
       HAVING brand IS NOT NULL AND brand != '' ORDER BY count DESC LIMIT 10`, p);
    const [growth] = await pool.query(
      `SELECT DATE_FORMAT(operation_date, '%Y-%m') as month, COUNT(*) as count FROM trustonic_logs
       ${w ? w + ' AND YEAR(operation_date) > 2000' : 'WHERE YEAR(operation_date) > 2000'}
       GROUP BY month ORDER BY month DESC LIMIT 12`, p);
    const [opTypes] = await pool.query(
      `SELECT operation_type, COUNT(*) as count FROM trustonic_logs ${w} GROUP BY operation_type ORDER BY count DESC LIMIT 10`, p);
    return { total, statusBreakdown, brandBreakdown, growth, opTypes };
  }
});
