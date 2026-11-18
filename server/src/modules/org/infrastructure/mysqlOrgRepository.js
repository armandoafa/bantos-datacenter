// Infraestructura: adaptador MySQL del repositorio de estructura organizacional.
const createMysqlOrgRepository = (pool) => {
  const withTx = async (work) => {
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      const out = await work(conn);
      await conn.commit();
      return out;
    } catch (e) {
      await conn.rollback();
      throw e;
    } finally {
      conn.release();
    }
  };

  const clearCentral = (conn, tenantId) =>
    conn.query('UPDATE org_structure SET is_central_store = 0 WHERE tenant_id = ?', [tenantId]);
  const assignUser = (conn, orgId, userId, tenantId) =>
    conn.query('UPDATE users SET store_id = ? WHERE id = ? AND tenant_id = ?', [orgId, userId, tenantId]);

  return {
    async list(tenantId) {
      const [rows] = await pool.query('SELECT * FROM org_structure WHERE tenant_id = ? ORDER BY type ASC, name ASC', [tenantId]);
      return rows;
    },

    create: (tenantId, u, upyaId) => withTx(async (conn) => {
      if (u.isCentral) await clearCentral(conn, tenantId);
      const [r] = await conn.query(
        'INSERT INTO org_structure (upya_id, tenant_id, name, type, parent_id, administrator, user_id, is_central_store) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        [upyaId, tenantId, u.name, u.type, u.parentId, u.administrator, u.userId, u.isCentral ? 1 : 0]
      );
      if (u.userId) await assignUser(conn, r.insertId, u.userId, tenantId);
      return r.insertId;
    }),

    update: (tenantId, id, u) => withTx(async (conn) => {
      if (u.isCentral) await clearCentral(conn, tenantId);
      await conn.query(
        'UPDATE org_structure SET name=?, type=?, parent_id=?, administrator=?, user_id=?, is_central_store=? WHERE id=? AND tenant_id=?',
        [u.name, u.type, u.parentId, u.administrator, u.userId, u.isCentral ? 1 : 0, id, tenantId]
      );
      if (u.userId) await assignUser(conn, id, u.userId, tenantId);
    }),

    async remove(tenantId, id) {
      // Los hijos no deben quedar huérfanos con un parent_id inválido.
      await pool.query('UPDATE org_structure SET parent_id = NULL WHERE parent_id = ? AND tenant_id = ?', [id, tenantId]);
      await pool.query('DELETE FROM org_structure WHERE id = ? AND tenant_id = ?', [id, tenantId]);
    },
  };
};

export { createMysqlOrgRepository };
