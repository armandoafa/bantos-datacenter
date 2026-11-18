export const createMysqlTrustonicRepository = (pool) => ({
  async userByUsername(username) {
    const [u] = await pool.query('SELECT username, role, tenant_id FROM users WHERE username = ? LIMIT 1', [username]);
    return u[0] || null;
  },
  async keyInfo(tenantId) {
    const [r] = await pool.query('SELECT trustonic_api_key_enc IS NOT NULL AS configured, trustonic_key_last4, trustonic_key_updated_at, trustonic_key_updated_by FROM tenant_settings WHERE tenant_id = ?', [tenantId]);
    return r[0] || null;
  },
  async devices(tenantId) {
    const [d] = await pool.query('SELECT * FROM trustonic_devices WHERE tenant_id = ? ORDER BY last_change DESC', [tenantId]);
    return d;
  },
  async summary(tenantId) {
    const [s] = await pool.query(`
      SELECT 
        service,
        COUNT(CASE WHEN status = 'Inactivo' THEN 1 END) as inactivo,
        COUNT(CASE WHEN status = 'Listo para su uso' THEN 1 END) as listo,
        COUNT(CASE WHEN status = 'Activo' THEN 1 END) as activo,
        COUNT(CASE WHEN status = 'Bloqueado' THEN 1 END) as bloqueado,
        COUNT(CASE WHEN status = 'Liberado' THEN 1 END) as liberado,
        COUNT(*) as total
      FROM trustonic_devices
      WHERE tenant_id = ?
      GROUP BY service
    `, [tenantId]);
    return s;
  },
  async insertDevice(tenantId, d) {
    await pool.query(
      'INSERT INTO trustonic_devices (imei1, imei2, tenant_id, service, status, brand, model, expiration_date, last_change) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW())',
      [d.imei1, d.imei2, tenantId, d.service, d.status, d.brand, d.model, d.expiration_date || null]
    );
  },
  async updateDevice(tenantId, imei1, d) {
    await pool.query(
      'UPDATE trustonic_devices SET service = ?, status = ?, brand = ?, model = ?, expiration_date = ?, last_change = NOW() WHERE imei1 = ? AND tenant_id = ?',
      [d.service, d.status, d.brand, d.model, d.expiration_date || null, imei1, tenantId]
    );
  },
  async setStatus(imei, status) {
    await pool.query('UPDATE trustonic_devices SET status = ?, last_change = NOW() WHERE imei1 = ? OR imei2 = ?', [status, imei, imei]);
  },
  async logAction(imei, tenantId, action, status, comment) {
    await pool.query(
      `INSERT INTO trustonic_logs (imei1, tenant_id, operation_date, operation_type, status, comment) VALUES (?, ?, NOW(), ?, ?, ?)`,
      [imei, tenantId, `Acción Ejecutada: ${String(action).toUpperCase()}`, status || 'Completado', comment]
    );
  }
});
