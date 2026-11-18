export const createMysqlCatalogImportRepository = (pool) => ({
  async manufacturers(tenantId) {
    const [rows] = await pool.query('SELECT manufacturer FROM product_manufacturers WHERE tenant_id = ? ORDER BY manufacturer ASC', [tenantId]);
    return rows.map(r => r.manufacturer);
  },
  async addManufacturer(tenantId, manufacturer) {
    await pool.query('INSERT IGNORE INTO product_manufacturers (tenant_id, manufacturer) VALUES (?, ?)', [tenantId, manufacturer]);
  },
  async models(tenantId, manufacturer) {
    const [rows] = await pool.query('SELECT model FROM product_models WHERE tenant_id = ? AND manufacturer = ? ORDER BY model ASC', [tenantId, manufacturer]);
    return rows.map(r => r.model);
  },
  async addModel(tenantId, manufacturer, model) {
    await pool.query('INSERT IGNORE INTO product_models (tenant_id, manufacturer, model) VALUES (?, ?, ?)', [tenantId, manufacturer, model]);
  },
  async upsertProduct(tenantId, n) {
    await pool.query(
      `INSERT INTO products (upya_id, tenant_id, name, model, variant, category, reference, is_lockable, manufacturer, is_serialized, description, status, base_value)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Active', ?)
       ON DUPLICATE KEY UPDATE 
         name = VALUES(name),
         model = VALUES(model),
         variant = VALUES(variant),
         category = VALUES(category), 
         manufacturer = VALUES(manufacturer), 
         base_value = VALUES(base_value)`,
      [n.upyaId, tenantId, n.name, n.model, n.variant, n.category, n.ref, n.isLockable, n.manufacturer, n.isSerialized ? 1 : 0, n.description, n.baseValue]
    );
  },
  async upsertInventory(tenantId, serial, productName) {
    await pool.query(
      `INSERT INTO inventory (upya_id, serial_number, tenant_id, model, status)
       VALUES (?, ?, ?, ?, 'In Stock')
       ON DUPLICATE KEY UPDATE model = VALUES(model), status = VALUES(status)`,
      [`INV-${serial}`, serial, tenantId, productName]
    );
  },
  async upsertDevice(tenantId, n) {
    await pool.query(
      `INSERT INTO trustonic_devices (imei1, imei2, tenant_id, service, status, brand, model)
       VALUES (?, ?, ?, 'Prepago', 'Listo para su uso', ?, ?)
       ON DUPLICATE KEY UPDATE brand = VALUES(brand), model = VALUES(model)`,
      [n.imei1, n.imei2, tenantId, n.manufacturer, n.name]
    );
  },
  async userIdByUsername(username) {
    const [u] = await pool.query('SELECT id FROM users WHERE username = ?', [username]);
    return u.length ? u[0].id : null;
  },
  async log(userId, tenantId, detail) {
    await pool.query('INSERT INTO operation_logs (user_id, tenant_id, process_type, process_id, detail, status) VALUES (?, ?, ?, ?, ?, ?)',
      [userId, tenantId, 'PRODUCT_IMPORT_BATCH', `IMPORT-${Date.now()}`, JSON.stringify(detail), 'SUCCESS']);
  }
});
