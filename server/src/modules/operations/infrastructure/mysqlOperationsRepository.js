export const createMysqlOperationsRepository = (pool) => ({
  async count(sql, params) { const [r] = await pool.query(sql, params); return r[0].t; },
  async summary(tenantId, sc, sp, si) {
    const c = (sql, params) => this.count(sql, params);
    return {
      totalClients: await c('SELECT COUNT(*) as t FROM client_history WHERE tenant_id = ?', [tenantId]),
      totalContracts: await c(`SELECT COUNT(*) as t FROM contract_history ch WHERE tenant_id = ? AND (${sc.filter})`, [tenantId, ...sc.params]),
      totalInventory: await c(`SELECT COUNT(*) as t FROM inventory i WHERE tenant_id = ? AND (${si.filter})`, [tenantId, ...si.params]),
      totalProducts: await c('SELECT COUNT(*) as t FROM products WHERE tenant_id = ?', [tenantId]),
      totalDataCollections: await c('SELECT COUNT(*) as t FROM data_collections WHERE tenant_id = ?', [tenantId]),
      totalPaid: await c(`SELECT COALESCE(SUM(amount),0) as t FROM payments p WHERE tenant_id = ? AND (${sp.filter})`, [tenantId, ...sp.params])
    };
  },
  async actions(tenantId) {
    const [r] = await pool.query('SELECT * FROM operation_actions WHERE tenant_id = ? ORDER BY due_date ASC, status DESC', [tenantId]);
    return r;
  },
  async insertAction(tenantId, id, a) {
    await pool.query('INSERT INTO operation_actions (upya_id, tenant_id, type, status, assigned_to, due_date, description, client_id, contract_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [id, tenantId, a.type, a.status, a.assigned_to, a.due_date || null, a.description, a.client_id || null, a.contract_id || null]);
  },
  async updateAction(tenantId, id, a) {
    await pool.query('UPDATE operation_actions SET type=?, status=?, assigned_to=?, due_date=?, description=?, client_id=?, contract_id=? WHERE upya_id=? AND tenant_id=?',
      [a.type, a.status, a.assigned_to, a.due_date || null, a.description, a.client_id || null, a.contract_id || null, id, tenantId]);
  },
  async drafts(tenantId, scope) {
    const [r] = await pool.query(
      `SELECT sd.*, COALESCE(NULLIF(u.contact_name, ''), u.username) AS creator_name
       FROM sales_drafts sd
       LEFT JOIN users u ON sd.created_by_user_id = u.id
       WHERE sd.tenant_id = ? AND (${scope.filter})
       ORDER BY sd.updated_at DESC`, [tenantId, ...scope.params]);
    return r;
  },
  async saveDraft(tenantId, d) {
    await pool.query(
      `INSERT INTO sales_drafts (id, tenant_id, created_by_user_id, org_id, store_id, client_name, device_name, status, payload)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
       client_name = VALUES(client_name),
       device_name = VALUES(device_name),
       status = VALUES(status),
       payload = VALUES(payload)`,
      [d.id, tenantId, d.created_by_user_id, d.org_id || null, d.store_id || null, d.client_name || '', d.device_name || '', d.status || '', d.payload || '{}']);
  },
  async deleteDraft(tenantId, id) {
    await pool.query('DELETE FROM sales_drafts WHERE id = ? AND tenant_id = ?', [id, tenantId]);
  },
  async audit(tenantId, scope) {
    const [r] = await pool.query(
      `SELECT ol.process_id AS ref_contrato, u.username AS cliente, u.email AS email, ol.status AS estado, ol.created_at AS fecha_registro, ol.process_type AS tipo, ol.detail AS detalle 
       FROM operation_logs ol 
       LEFT JOIN users u ON (ol.user_id = u.id AND ol.tenant_id = u.tenant_id)
       WHERE ol.tenant_id = ? AND (${scope.filter})
       ORDER BY ol.created_at DESC LIMIT 500`, [tenantId, ...scope.params]);
    return r;
  },
  async trustonicLogs(tenantId) {
    const [r] = await pool.query(`
      SELECT l.*, d.brand, d.model, d.created_at as registration_date, d.last_connection as last_active
      FROM trustonic_logs l
      LEFT JOIN trustonic_devices d ON l.imei1 = d.imei1 AND l.tenant_id = d.tenant_id
      WHERE l.tenant_id = ? 
      ORDER BY l.operation_date DESC, l.id DESC
    `, [tenantId]);
    return r;
  }
});
