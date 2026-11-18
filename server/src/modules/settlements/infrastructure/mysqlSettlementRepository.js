export const createMysqlSettlementRepository = (pool, paidStatusSql) => ({
  async findContract(tenantId, id, withClientNumber) {
    const [rows] = await pool.query(
      `SELECT c.*, cl.name as client_name${withClientNumber ? ', cl.client_number' : ''}
       FROM contract_history c
       LEFT JOIN client_history cl ON (cl.upya_id = c.client_id AND cl.tenant_id = c.tenant_id)
       WHERE (c.upya_id = ? OR c.contract_number = ?) AND c.tenant_id = ?`,
      [id, id, tenantId]
    );
    return rows[0] || null;
  },
  async totalPaid(tenantId, con) {
    const [r] = await pool.query(
      `SELECT COALESCE(SUM(amount), 0) as total_paid FROM payments
       WHERE contract_id IN (?, ?) AND tenant_id = ? AND UPPER(status) IN ${paidStatusSql}`,
      [con.upya_id, con.contract_number, tenantId]
    );
    return r[0]?.total_paid;
  },
  async insertSettlement(tenantId, p) {
    await pool.query(
      `INSERT INTO payments (
        upya_id, transaction_id, tenant_id, contract_id, client_id, amount, method, status, 
        payment_date, is_settlement, discount_amount, created_by_user_id, org_id
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 'COMPLETED', NOW(), 1, ?, ?, ?)`,
      [p.payId, `TX-${p.payId}`, tenantId, p.contractRef, p.clientId, p.amount, p.method, p.discount, p.userId || null, p.orgId || null]
    );
  },
  async markSettled(tenantId, con, paidValue) {
    await pool.query(
      `UPDATE contract_history SET status = 'SETTLED', paid_value = ? WHERE (upya_id = ? OR contract_number = ?) AND tenant_id = ?`,
      [paidValue, con.upya_id, con.contract_number, tenantId]
    );
  },
  async log(userId, tenantId, id, detail) {
    await pool.query('INSERT INTO operation_logs (user_id, tenant_id, process_type, process_id, detail, status) VALUES (?, ?, ?, ?, ?, ?)',
      [userId || null, tenantId, 'CONTRACT_SETTLEMENT', id, JSON.stringify(detail), 'SUCCESS']);
  }
});
