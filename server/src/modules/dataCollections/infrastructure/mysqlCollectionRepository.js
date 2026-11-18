// Adaptador MySQL de data_collections.
export const createMysqlCollectionRepository = (pool) => ({
  async list(tenantId) {
    const [rows] = await pool.query('SELECT * FROM data_collections WHERE tenant_id = ? ORDER BY name ASC', [tenantId]);
    return rows;
  },
  async insert(tenantId, upyaId, c) {
    await pool.query(
      'INSERT INTO data_collections (upya_id, tenant_id, name, category, status, questions_json) VALUES (?, ?, ?, ?, ?, ?)',
      [upyaId, tenantId, c.name, c.category, c.status, JSON.stringify(c.questions)]);
  },
  async update(tenantId, id, c) {
    await pool.query('UPDATE data_collections SET name=?, category=?, questions_json=? WHERE upya_id = ? AND tenant_id = ?',
      [c.name, c.category, JSON.stringify(c.questions || []), id, tenantId]);
  },
});
