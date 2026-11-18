export const createMysqlLicenseRepository = (pool) => ({
  async list(tenantId) {
    const [r] = await pool.query(`SELECT * FROM licenses${tenantId ? ' WHERE tenant_id = ?' : ''} ORDER BY created_at DESC`, tenantId ? [tenantId] : []);
    return r;
  },
  async insert(key, tenantId, cost) {
    await pool.query('INSERT INTO licenses (license_key, tenant_id, unit_cost, status) VALUES (?, ?, ?, ?)', [key, tenantId, cost, 'available']);
  },
  async update(id, status, imei) {
    await pool.query('UPDATE licenses SET status = COALESCE(?, status), device_imei = COALESCE(?, device_imei) WHERE id = ?', [status, imei, id]);
  },
  async statusOf(id) {
    const [r] = await pool.query('SELECT status FROM licenses WHERE id = ?', [id]);
    return r.length ? r[0].status : null;
  },
  async remove(id) { await pool.query('DELETE FROM licenses WHERE id = ?', [id]); },
  async trustonicInventory() {
    const [r] = await pool.query('SELECT imei, tenant, service, tac, brand, model, status, DATE_FORMAT(expiration_date, "%Y-%m-%d") as expiration_date FROM trustonic_inventory ORDER BY brand, model');
    return r;
  }
});
