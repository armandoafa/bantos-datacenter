// Adaptador MySQL de usuarios y sus alcances (user_scopes).
export const createMysqlUserRepository = (pool) => {
  const insertScope = (q, userId, scope, tenantId) =>
    q.query('INSERT INTO user_scopes (user_id, org_id, role, tenant_id) VALUES (?, ?, ?, ?)', [userId, scope.orgId, scope.role, tenantId]);

  return {
    async list(tenantId, onlyUserId) {
      let sql = `SELECT u.id, u.username, COALESCE(u.contact_name, u.username) as contact_name, u.email, u.role as global_role, u.store_id,
                  s.org_id, s.role as scope_role, o.name as org_name
           FROM users u
           LEFT JOIN user_scopes s ON u.id = s.user_id
           LEFT JOIN org_structure o ON s.org_id = o.id
           WHERE u.tenant_id = ?`;
      const params = [tenantId];
      if (onlyUserId !== null) { sql += ' AND u.id = ?'; params.push(onlyUserId); }
      const [rows] = await pool.query(sql + ' ORDER BY COALESCE(u.contact_name, u.username) ASC', params);
      return rows;
    },

    async existsByUsername(username) {
      const [r] = await pool.query('SELECT id FROM users WHERE username = ?', [username]);
      return r.length > 0;
    },

    async create(u) {
      const [r] = await pool.query(
        'INSERT INTO users (upya_id, tenant_id, username, password, contact_name, email, role) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [u.upyaId, u.tenantId, u.username, u.passwordHash, u.contactName, u.email, 'agent']);
      if (u.scope) await insertScope(pool, r.insertId, u.scope, u.tenantId);
      return r.insertId;
    },

    async update(u) {
      // Solo usuarios del propio tenant: un usuario global (tenant_id nulo) no se edita ni se reasigna desde aquí.
      const where = 'WHERE id=? AND tenant_id=?';
      if (u.passwordHash) {
        await pool.query(`UPDATE users SET contact_name=?, email=?, password=? ${where}`,
          [u.contactName, u.email, u.passwordHash, u.id, u.tenantId]);
      } else {
        await pool.query(`UPDATE users SET contact_name=?, email=? ${where}`,
          [u.contactName, u.email, u.id, u.tenantId]);
      }
      await pool.query('DELETE FROM user_scopes WHERE user_id = ?', [u.id]);
      if (u.scope) await insertScope(pool, u.id, u.scope, u.tenantId);
    },

    async ownedBy(id, tenantId) {
      const [r] = await pool.query('SELECT id FROM users WHERE id = ? AND tenant_id = ?', [id, tenantId]);
      return r.length > 0;
    },

    async countTransfers(id) {
      const [[{ n }]] = await pool.query('SELECT COUNT(*) AS n FROM inventory_transfers WHERE user_id = ?', [id]);
      return n;
    },

    // Conserva el historial de auditoría: solo se desvincula al usuario.
    async removeKeepingHistory(id, tenantId) {
      await pool.query('UPDATE operation_logs SET user_id = NULL WHERE user_id = ?', [id]);
      await pool.query('UPDATE inventory_transfers SET reverted_by = NULL WHERE reverted_by = ?', [id]);
      await pool.query('DELETE FROM user_scopes WHERE user_id = ?', [id]);
      await pool.query('DELETE FROM users WHERE id = ? AND tenant_id = ?', [id, tenantId]);
    },
  };
};
