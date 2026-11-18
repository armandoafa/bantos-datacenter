// Adaptador MySQL de tenant_settings.
import { EDITABLE_FIELDS, PUBLIC_FIELDS } from '../domain/settings.js';

export const createMysqlSettingsRepository = (pool) => ({
  async find(tenantId) {
    const [rows] = await pool.query(`SELECT ${PUBLIC_FIELDS.join(', ')} FROM tenant_settings WHERE tenant_id = ?`, [tenantId]);
    return rows[0] || null;
  },
  async exists(tenantId) {
    const [rows] = await pool.query('SELECT tenant_id FROM tenant_settings WHERE tenant_id = ?', [tenantId]);
    return rows.length > 0;
  },
  async update(tenantId, changes) {
    const cols = Object.keys(changes);
    await pool.query(`UPDATE tenant_settings SET ${cols.map((c) => `${c} = ?`).join(', ')} WHERE tenant_id = ?`, [...cols.map((c) => changes[c]), tenantId]);
  },
  async insert(tenantId, v) {
    await pool.query(
      `INSERT INTO tenant_settings (tenant_id, ${EDITABLE_FIELDS.join(', ')}) VALUES (?${', ?'.repeat(EDITABLE_FIELDS.length)})`,
      [tenantId, ...EDITABLE_FIELDS.map((f) => v[f])]);
  },
});
