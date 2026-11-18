const BY_ID = '(upya_id = ? OR contract_number = ?) AND tenant_id = ?';

export const createMysqlContractRepository = (pool) => ({
  async list(tenantId, scope) {
    const [rows] = await pool.query(
      `SELECT ch.*, cl.name AS client_name, cl.email, cl.external_id AS client_external_id, u.contact_name AS creator_name 
       FROM contract_history ch 
       LEFT JOIN client_history cl ON (ch.client_id = cl.upya_id OR (ch.client_number = cl.client_number AND ch.client_number IS NOT NULL)) 
       AND ch.tenant_id = cl.tenant_id
       LEFT JOIN users u ON ch.created_by_user_id = u.id
       WHERE ch.tenant_id = ? AND (${scope.filter})
       ORDER BY ch.synced_at DESC`,
      [tenantId, ...scope.params]
    );
    return rows;
  },
  async plans(tenantId) {
    const [r] = await pool.query('SELECT upya_id, name, installments_count FROM payment_plans WHERE tenant_id = ?', [tenantId]);
    return r;
  },
  async devicesByImei(tenantId, imeis) {
    const [r] = await pool.query('SELECT imei1, imei2, status FROM trustonic_devices WHERE tenant_id = ? AND (imei1 IN (?) OR imei2 IN (?))', [tenantId, imeis, imeis]);
    return r;
  },
  async insert(tenantId, c) {
    await pool.query(
      'INSERT INTO contract_history (upya_id, tenant_id, contract_number, client_id, product_name, deal_name, total_value, paid_value, status, signature_image, created_by_user_id, org_id, imei) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [c.id, tenantId, c.contract_number || null, c.client_id || null, c.product_name || null, c.deal_name || null, c.total_value || 0, c.paid_value || 0, c.status || 'Signed', c.signature_image || null, c.userId || null, c.orgId || null, c.imei]
    );
  },
  async setDocumentNumberById(tenantId, id, doc) {
    await pool.query('UPDATE contract_history SET document_number = ? WHERE upya_id = ? AND tenant_id = ?', [doc, id, tenantId]);
  },
  async setClientExternalId(tenantId, clientId, doc) {
    await pool.query('UPDATE client_history SET external_id = ? WHERE upya_id = ? AND tenant_id = ?', [doc, clientId, tenantId]);
  },
  async setRegistrationDateById(tenantId, id, date) {
    await pool.query('UPDATE contract_history SET registration_date = ? WHERE upya_id = ? AND tenant_id = ?', [date, id, tenantId]);
  },
  async setPaymentTermsById(tenantId, id, { rf, ra, up }) {
    await pool.query('UPDATE contract_history SET repayment_frequency = COALESCE(?, repayment_frequency), repayment_amount = COALESCE(?, repayment_amount), upfront_payment = COALESCE(?, upfront_payment) WHERE upya_id = ? AND tenant_id = ?', [rf, ra, up, id, tenantId]);
  },
  async previousDealName(tenantId, id) {
    const [r] = await pool.query('SELECT deal_name FROM contract_history WHERE (upya_id = ? OR contract_number = ?) AND tenant_id = ? LIMIT 1', [id, id, tenantId]);
    return r.length ? r[0].deal_name : undefined;
  },
  async update(tenantId, id, c) {
    await pool.query(
      `UPDATE contract_history SET contract_number=?, client_id=?, product_name=?, deal_name=?, total_value=?, paid_value=?, status=?, signature_image=? WHERE ${BY_ID}`,
      [c.contract_number || null, c.client_id || null, c.product_name || null, c.deal_name || null, c.total_value || 0, c.paid_value || 0, c.status || 'Signed', c.signature_image || null, id, id, tenantId]
    );
  },
  async setImei(tenantId, id, imei) {
    await pool.query(`UPDATE contract_history SET imei = ? WHERE ${BY_ID}`, [imei, id, id, tenantId]);
  },
  async setDocumentNumber(tenantId, id, doc) {
    await pool.query(`UPDATE contract_history SET document_number = ? WHERE ${BY_ID}`, [doc, id, id, tenantId]);
  },
  async setRegistrationDate(tenantId, id, date) {
    await pool.query(`UPDATE contract_history SET registration_date = ? WHERE ${BY_ID}`, [date, id, id, tenantId]);
  },
  async setPaymentTerms(tenantId, id, { rf, ra, up }) {
    await pool.query(`UPDATE contract_history SET repayment_frequency = COALESCE(?, repayment_frequency), repayment_amount = COALESCE(?, repayment_amount), upfront_payment = COALESCE(?, upfront_payment) WHERE ${BY_ID}`, [rf, ra, up, id, id, tenantId]);
  },
  async sign(tenantId, id, signatureData) {
    await pool.query(`UPDATE contract_history SET status="FIRMADO", signature_image=? WHERE ${BY_ID}`, [signatureData, id, id, tenantId]);
  },
  async log(userId, tenantId, type, id, detail) {
    await pool.query('INSERT INTO operation_logs (user_id, tenant_id, process_type, process_id, detail, status) VALUES (?, ?, ?, ?, ?, ?)',
      [userId || null, tenantId, type, id, JSON.stringify(detail), 'SUCCESS']);
  }
});
