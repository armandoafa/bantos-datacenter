// Adaptador MySQL de products (y lecturas de inventario necesarias para calcular stock).
export const createMysqlProductRepository = (pool) => {
  const cols = (p) => [p.name, p.model, p.variant, p.category, p.reference, p.lockable, p.manufacturer, p.isSerialized, p.description];
  return {
    async list(tenantId) {
      const [rows] = await pool.query('SELECT * FROM products WHERE tenant_id = ? ORDER BY name ASC', [tenantId]);
      return rows;
    },
    async assignedInventoryCounts(tenantId, userId) {
      const [r] = await pool.query('SELECT model, variant, COUNT(*) as count FROM inventory WHERE tenant_id = ? AND assigned_to_user_id = ? AND status != ? GROUP BY model, variant', [tenantId, userId, 'SOLD']);
      return r;
    },
    async scopedInventoryCounts(tenantId, scope) {
      const [r] = await pool.query(`SELECT model, variant, COUNT(*) as count FROM inventory WHERE tenant_id = ? AND status != ? AND ${scope.filter} GROUP BY model, variant`, [tenantId, 'SOLD', ...scope.params]);
      return r;
    },
    async orgName(orgId) {
      const [r] = await pool.query('SELECT name FROM org_structure WHERE id = ?', [orgId]);
      return r.length ? r[0].name : null;
    },
    async insert(tenantId, id, p) {
      await pool.query(
        `INSERT INTO products (upya_id, tenant_id, name, model, variant, category, reference, is_lockable, manufacturer, is_serialized, description, status, picture_url, tac, build, default_managed_by, base_value, vat_rate) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [id, tenantId, ...cols(p), p.status, p.pictureUrl, p.tac, p.build, p.defaultManagedBy, p.baseValue, p.vatRate]);
    },
    async update(tenantId, id, p) {
      await pool.query(
        `UPDATE products SET name=?, model=?, variant=?, category=?, reference=?, is_lockable=?, manufacturer=?, is_serialized=?, description=?, picture_url=?, tac=?, build=?, default_managed_by=?, base_value=?, vat_rate=? WHERE upya_id = ? AND tenant_id = ?`,
        [...cols(p), p.pictureUrl, p.tac, p.build, p.defaultManagedBy, p.baseValue, p.vatRate, id, tenantId]);
    },
    async remove(tenantId, id) {
      await pool.query('DELETE FROM products WHERE upya_id = ? AND tenant_id = ?', [id, tenantId]);
    },
    // Bitácora de la operación, si el usuario existe.
    async logOperation(username, tenantId, type, processId, detail) {
      const [u] = await pool.query('SELECT id FROM users WHERE username = ?', [username]);
      if (u.length > 0) {
        await pool.query('INSERT INTO operation_logs (user_id, tenant_id, process_type, process_id, detail, status) VALUES (?, ?, ?, ?, ?, ?)',
          [u[0].id, tenantId, type, processId, JSON.stringify(detail), 'SUCCESS']);
      }
    },
  };
};
