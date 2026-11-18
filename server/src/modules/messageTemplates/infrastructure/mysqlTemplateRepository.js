// Adaptador MySQL de plantillas de mensaje.
export const createMysqlTemplateRepository = (pool) => {
  const byId = async (id) => (await pool.query('SELECT * FROM message_templates WHERE id = ?', [id]))[0][0];
  return {
    async list(tenantId, module) {
      let q = 'SELECT * FROM message_templates WHERE tenant_id = ?';
      const p = [tenantId];
      if (module) { q += ' AND module = ?'; p.push(module); }
      const [rows] = await pool.query(q + ' ORDER BY created_at DESC', p);
      return rows;
    },
    async create(tenantId, t) {
      const [r] = await pool.query(
        'INSERT INTO message_templates (tenant_id, module, message_type, message_text, logo_base64) VALUES (?, ?, ?, ?, ?)',
        [tenantId, t.module, t.messageType, t.messageText, t.logoBase64]);
      return byId(r.insertId);
    },
    // tenantScope: si viene, la fila debe pertenecer a ese tenant. Devuelve null/false si no existe o es ajena.
    async update(id, t, tenantScope) {
      const [r] = await pool.query(
        `UPDATE message_templates SET module = ?, message_type = ?, message_text = ?, logo_base64 = ? WHERE id = ?${tenantScope ? ' AND tenant_id = ?' : ''}`,
        [t.module, t.messageType, t.messageText, t.logoBase64, id, ...(tenantScope ? [tenantScope] : [])]);
      return r.affectedRows ? byId(id) : null;
    },
    async remove(id, tenantScope) {
      const [r] = await pool.query(
        `DELETE FROM message_templates WHERE id = ?${tenantScope ? ' AND tenant_id = ?' : ''}`,
        [id, ...(tenantScope ? [tenantScope] : [])]);
      return r.affectedRows > 0;
    },
  };
};
