export const createMysqlSuperadminUserRepository = (pool) => ({
  async list() {
    const [rows] = await pool.query(
      `SELECT u.id, u.username, u.email, u.tenant_id, u.role, u.status, u.created_at,
              s.org_id, s.role as scope_role, o.name as org_name, o.type as org_type
       FROM users u
       LEFT JOIN user_scopes s ON u.id = s.user_id
       LEFT JOIN org_structure o ON s.org_id = o.id`
    );
    return rows;
  },
  async insert(u) {
    const [r] = await pool.query('INSERT INTO users (username, email, password, tenant_id, role, status) VALUES (?, ?, ?, ?, ?, ?)',
      [u.username, u.email || null, u.password, u.tenantId, u.role || 'agent', u.status || 'active']);
    return r.insertId;
  },
  async update(id, u) {
    if (u.password) {
      await pool.query('UPDATE users SET username = ?, email = ?, tenant_id = ?, role = ?, status = ?, password = ? WHERE id = ?',
        [u.username, u.email || null, u.tenantId, u.role || 'agent', u.status || 'active', u.password, id]);
    } else {
      await pool.query('UPDATE users SET username = ?, email = ?, tenant_id = ?, role = ?, status = ? WHERE id = ?',
        [u.username, u.email || null, u.tenantId, u.role || 'agent', u.status || 'active', id]);
    }
  },
  async clearScopes(id) { await pool.query('DELETE FROM user_scopes WHERE user_id = ?', [id]); },
  async addScope(userId, orgId, role, tenantId) {
    await pool.query('INSERT INTO user_scopes (user_id, org_id, role, tenant_id) VALUES (?, ?, ?, ?)', [userId, orgId, role, tenantId]);
  },
  async transferCount(id) {
    const [[{ n }]] = await pool.query('SELECT COUNT(*) AS n FROM inventory_transfers WHERE user_id = ?', [id]);
    return n;
  },
  // Conserva el historial de auditoría: solo se desvincula el usuario.
  async remove(id) {
    await pool.query('UPDATE operation_logs SET user_id = NULL WHERE user_id = ?', [id]);
    await pool.query('UPDATE inventory_transfers SET reverted_by = NULL WHERE reverted_by = ?', [id]);
    await pool.query('DELETE FROM user_scopes WHERE user_id = ?', [id]);
    await pool.query('DELETE FROM users WHERE id = ?', [id]);
  }
});
