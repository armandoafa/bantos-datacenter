// Adaptador MySQL de tenants.
// Nunca se devuelven credenciales (upya_pass, trustonic_api_key): solo si hay clave y sus últimos 4 caracteres.
const SAFE_COLS = `id, tenant_id, company_name, status, created_at, trustonic_domain, upya_user,
  (trustonic_api_key IS NOT NULL AND trustonic_api_key <> '') AS has_trustonic_key,
  RIGHT(trustonic_api_key, 4) AS trustonic_key_last4`;

export const createMysqlTenantRepository = (pool) => ({
  async listActiveNames() {
    const [rows] = await pool.query('SELECT tenant_id, company_name FROM tenants WHERE status = ? ORDER BY company_name ASC', ['active']);
    return rows;
  },
  async listAll() {
    const [rows] = await pool.query(`SELECT ${SAFE_COLS} FROM tenants`);
    return rows;
  },
  async stats() {
    const [rows] = await pool.query(`
      SELECT
        t.id, t.tenant_id, t.company_name, t.status, t.created_at, t.trustonic_domain,
        (t.trustonic_api_key IS NOT NULL AND t.trustonic_api_key <> '') AS has_trustonic_key,
        RIGHT(t.trustonic_api_key, 4) AS trustonic_key_last4,
        (SELECT COUNT(*) FROM inventory WHERE tenant_id = t.tenant_id) AS devices_count,
        (SELECT COUNT(*) FROM payment_plans WHERE tenant_id = t.tenant_id) AS plans_count,
        (SELECT COUNT(*) FROM contract_history WHERE tenant_id = t.tenant_id) AS contracts_count,
        (SELECT COUNT(*) FROM payments WHERE tenant_id = t.tenant_id) AS payments_count,
        (SELECT COUNT(*) FROM licenses WHERE tenant_id = t.tenant_id) AS total_licenses,
        (SELECT COUNT(*) FROM licenses WHERE tenant_id = t.tenant_id AND status = 'available') AS available_licenses
      FROM tenants t
    `);
    return rows;
  },
  async insert(tenantId, t) {
    await pool.query('INSERT INTO tenants (tenant_id, company_name, status, trustonic_api_key, trustonic_domain) VALUES (?, ?, ?, ?, ?)',
      [tenantId, t.companyName, t.status, t.trustonicApiKey, t.trustonicDomain]);
  },
  async update(tenantId, t) {
    const sets = ['company_name = ?', 'status = ?'];
    const vals = [t.companyName, t.status];
    if (t.trustonicApiKey !== undefined) { sets.push('trustonic_api_key = ?'); vals.push(t.trustonicApiKey); }
    if (t.trustonicDomain !== undefined) { sets.push('trustonic_domain = ?'); vals.push(t.trustonicDomain); }
    await pool.query(`UPDATE tenants SET ${sets.join(', ')} WHERE tenant_id = ?`, [...vals, tenantId]);
  },
  async remove(tenantId) {
    await pool.query('DELETE FROM tenants WHERE tenant_id = ?', [tenantId]);
  },
});
