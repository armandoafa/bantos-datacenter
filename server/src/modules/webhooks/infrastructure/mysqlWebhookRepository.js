export const createMysqlWebhookRepository = (pool, paidStatusSql) => ({
  async customerTenant(customerId) {
    const [r] = await pool.query(
      `SELECT u.tenant_id, u.id AS user_id, u.username
       FROM webview_customers w JOIN users u ON w.username = u.username
       WHERE w.customer_id = ? LIMIT 1`, [customerId]);
    return r[0] || null;
  },
  async clientIdByCustomer(customerId) {
    const [r] = await pool.query(
      'SELECT upya_id FROM client_history WHERE email = (SELECT email FROM webview_customers WHERE customer_id = ?) OR phone = (SELECT phone FROM webview_customers WHERE customer_id = ?) LIMIT 1',
      [customerId, customerId]);
    return r.length ? r[0].upya_id : null;
  },
  async activeContract(clientId, tenantId) {
    const [r] = await pool.query(
      `SELECT upya_id, contract_number FROM contract_history 
       WHERE client_id = ? AND tenant_id = ? AND status != 'SETTLED' ORDER BY synced_at DESC LIMIT 1`, [clientId, tenantId]);
    return r[0] || null;
  },
  async paymentExists(txId) {
    const [r] = await pool.query('SELECT id FROM payments WHERE upya_id = ?', [txId]);
    return r.length > 0;
  },
  async updatePayment(txId, p) {
    await pool.query(
      `UPDATE payments 
       SET status = ?, contract_id = COALESCE(contract_id, ?), client_id = COALESCE(client_id, ?),
           customer_name = COALESCE(customer_name, ?), card_last4 = COALESCE(card_last4, ?),
           card_exp_date = COALESCE(card_exp_date, ?), card_type = COALESCE(card_type, ?),
           issuing_bank = COALESCE(issuing_bank, ?) 
       WHERE upya_id = ?`,
      [p.status, p.contractId, p.clientId, p.card.name, p.card.last4, p.card.expDate, p.card.type, p.card.bank, txId]);
  },
  async insertPayment(tenantId, p) {
    await pool.query(
      `INSERT INTO payments (
        upya_id, transaction_id, tenant_id, contract_id, amount, method, status, payment_date,
        is_recurring, client_id, customer_name, card_last4, card_exp_date, card_type, issuing_bank
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [p.txId, `TX-${p.txId}`, tenantId, p.contractId, p.amount, 'Tarjeta Automática', p.status, new Date(),
        1, p.clientId, p.card.name, p.card.last4, p.card.expDate, p.card.type, p.card.bank]);
  },
  async totalPaid(contractId, tenantId) {
    const [r] = await pool.query(
      `SELECT COALESCE(SUM(amount), 0) as total_paid FROM payments
       WHERE contract_id IN (?, ?) AND tenant_id = ? AND UPPER(status) IN ${paidStatusSql}`, [contractId, contractId, tenantId]);
    return parseFloat(r[0]?.total_paid || 0);
  },
  async settlementInfo(txId, tenantId) {
    const [r] = await pool.query('SELECT is_settlement, discount_amount FROM payments WHERE upya_id = ? AND tenant_id = ? LIMIT 1', [txId, tenantId]);
    return r.length ? { isSettlement: r[0].is_settlement, discount: parseFloat(r[0].discount_amount || 0) } : { isSettlement: 0, discount: 0 };
  },
  async settleContract(contractId, tenantId, paidValue) {
    await pool.query(`UPDATE contract_history SET status = 'SETTLED', paid_value = ? WHERE (upya_id = ? OR contract_number = ?) AND tenant_id = ?`,
      [paidValue, contractId, contractId, tenantId]);
  },
  async setPaidValue(contractId, tenantId, paidValue) {
    await pool.query(`UPDATE contract_history SET paid_value = ? WHERE (upya_id = ? OR contract_number = ?) AND tenant_id = ?`,
      [paidValue, contractId, contractId, tenantId]);
  }
});
