export const createMysqlPaymentRepository = (pool) => ({
  async list(tenantId, scope) {
    const [rows] = await pool.query(`
      SELECT p.*, c.name as client_name, h.product_name, c.client_number, c.email, h.repayment_frequency, h.repayment_amount, u.contact_name AS creator_name,
        h.deal_name AS contract_deal_name, h.total_value AS contract_total_value, h.paid_value AS contract_paid_value, h.imei AS contract_imei, h.status AS contract_status, h.next_payment_date AS contract_next_payment_date, h.registration_date AS contract_registration_date
      FROM payments p
      LEFT JOIN contract_history h ON (p.contract_id = h.contract_number AND p.tenant_id = h.tenant_id)
      LEFT JOIN client_history c ON (c.upya_id = COALESCE(p.client_id, h.client_id) AND c.tenant_id = p.tenant_id)
      LEFT JOIN users u ON p.created_by_user_id = u.id
      WHERE p.tenant_id = ? AND (${scope.filter})
      ORDER BY p.payment_date DESC
    `, [tenantId, ...scope.params]);
    return rows;
  },
  async chronological(tenantId) {
    const [r] = await pool.query('SELECT id, contract_id, amount, status, payment_date FROM payments WHERE tenant_id = ? AND contract_id IS NOT NULL ORDER BY payment_date ASC, id ASC', [tenantId]);
    return r;
  },
  async contractsForNumbering(tenantId) {
    const [r] = await pool.query('SELECT contract_number, upfront_payment, repayment_amount, total_value, plan_id, deal_name FROM contract_history WHERE tenant_id = ?', [tenantId]);
    return r;
  },
  async plans(tenantId) {
    const [r] = await pool.query('SELECT upya_id, name, installments_count FROM payment_plans WHERE tenant_id = ?', [tenantId]);
    return r;
  },
  async statusByUpyaId(tenantId, id) {
    const [r] = await pool.query('SELECT status FROM payments WHERE upya_id = ? AND tenant_id = ? LIMIT 1', [id, tenantId]);
    return r.length ? r[0].status : null;
  },
  async contractIdOfPayment(tenantId, id) {
    const [r] = await pool.query('SELECT contract_id FROM payments WHERE (upya_id = ? OR transaction_id = ? OR id = ?) AND tenant_id = ? LIMIT 1', [id, id, id, tenantId]);
    return r.length ? { contract_id: r[0].contract_id } : null;
  },
  async updateByTransaction(tenantId, transactionId, p) {
    const [r] = await pool.query(
      `UPDATE payments SET 
        contract_id = ?, amount = ?, method = ?, status = ?, payment_date = ?, 
        account_number = ?, card_holder = ?, is_recurring = ?, recurring_dates = ?, client_id = ?, org_id = ?
       WHERE transaction_id = ? AND tenant_id = ?`,
      [p.contract_id || null, p.amount || 0, p.method || 'Other', p.status || 'Pending', p.payment_date || new Date(),
        p.account_number || null, p.card_holder || null, p.is_recurring || false,
        p.recurring_dates ? JSON.stringify(p.recurring_dates) : null, p.client_id || null, p.orgId || null, transactionId, tenantId]
    );
    return r.affectedRows;
  },
  async insert(tenantId, payId, p) {
    const [r] = await pool.query(
      `INSERT INTO payments (
        upya_id, transaction_id, tenant_id, contract_id, amount, method, status, payment_date,
        account_number, card_holder, is_recurring, recurring_dates, client_id, created_by_user_id, org_id
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [payId, p.transaction_id || null, tenantId, p.contract_id || null, p.amount || 0, p.method || 'Other', p.status || 'Pending',
        p.payment_date || new Date(), p.account_number || null, p.card_holder || null, p.is_recurring || false,
        p.recurring_dates ? JSON.stringify(p.recurring_dates) : null, p.client_id || null, p.userId || null, p.orgId || null]
    );
    return r.insertId;
  },
  async updateByUpyaId(tenantId, id, p) {
    await pool.query(
      `UPDATE payments SET 
        transaction_id=?, contract_id=?, amount=?, method=?, status=?, payment_date=?,
        account_number=?, card_holder=?, is_recurring=?, recurring_dates=?, client_id=?
      WHERE upya_id = ? AND tenant_id = ?`,
      [p.transaction_id || null, p.contract_id || null, p.amount || 0, p.method || 'Other', p.status || 'Pending',
        p.payment_date || null, p.account_number || null, p.card_holder || null, p.is_recurring || false,
        p.recurring_dates ? JSON.stringify(p.recurring_dates) : null, p.client_id || null, id, tenantId]
    );
  },
  async log(userId, tenantId, type, id, detail, status = 'SUCCESS') {
    await pool.query('INSERT INTO operation_logs (user_id, tenant_id, process_type, process_id, detail, status) VALUES (?, ?, ?, ?, ?, ?)',
      [userId || null, tenantId, type, id, JSON.stringify(detail), status]);
  }
});
