// Adaptador MySQL de client_history.
const LIST_COLS = `ch.id, ch.tenant_id, ch.upya_id, ch.client_number, ch.name, ch.email, ch.wallet_client_id, ch.wallet_account_id, ch.clabe, ch.status, ch.synced_at, ch.first_name, ch.last_name, ch.external_id, ch.phone, ch.reference_contact, ch.reference_phone, ch.address, ch.entity, ch.agent, ch.signing_date, ch.store_id, ch.created_by_user_id, u.contact_name AS creator_name`;

export const createMysqlClientRepository = (pool) => ({
  async list(tenantId, vis) {
    let q = `SELECT ${LIST_COLS} FROM client_history ch LEFT JOIN users u ON ch.created_by_user_id = u.id WHERE ch.tenant_id = ?`;
    const p = [tenantId];
    if (vis.kind === 'own') { q += ' AND ch.store_id = ? AND ch.agent = ?'; p.push(vis.storeId, vis.username); }
    else if (vis.kind === 'store') { q += ' AND (ch.store_id = ? OR ch.store_id IS NULL)'; p.push(vis.storeId); }
    const [rows] = await pool.query(q + ' ORDER BY ch.name ASC', p);
    return rows;
  },

  async documents(numericId, id, tenantId) {
    const [rows] = await pool.query('SELECT client_id_front, client_proof_address, client_selfie FROM client_history WHERE (id = ? OR upya_id = ?) AND tenant_id = ?', [numericId, id, tenantId]);
    return rows[0] || null;
  },

  async insert(tenantId, upyaId, c) {
    await pool.query(
      `INSERT INTO client_history
       (upya_id, client_number, tenant_id, store_id, name, first_name, last_name, external_id, email, phone, reference_contact, reference_phone, address, entity, agent, status, signing_date, created_by_user_id, client_id_front, client_proof_address, client_selfie)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [upyaId, c.number, tenantId, c.storeId || null, c.fullName, c.first_name || null, c.last_name || null, c.external_id || null, c.email || null, c.phone || null,
        c.reference_contact || null, c.reference_phone || null, c.address || null, c.entity || null, c.agent || null, c.status || 'Signed', c.signingDate, c.userId || null,
        c.client_id_front || null, c.client_proof_address || null, c.client_selfie || null]);
  },

  // Actualización parcial: los campos ausentes conservan su valor (COALESCE).
  async update(tenantId, id, numericId, c) {
    const keep = (v) => (v !== undefined ? (v || null) : null);
    await pool.query(
      `UPDATE client_history SET
        name = COALESCE(?, name), first_name = COALESCE(?, first_name), last_name = COALESCE(?, last_name),
        email = COALESCE(?, email), phone = COALESCE(?, phone), reference_contact = COALESCE(?, reference_contact),
        reference_phone = COALESCE(?, reference_phone), address = COALESCE(?, address), entity = COALESCE(?, entity), agent = COALESCE(?, agent),
        status = COALESCE(?, status), client_number = COALESCE(?, client_number), external_id = COALESCE(?, external_id),
        signing_date = COALESCE(?, signing_date), client_id_front = COALESCE(?, client_id_front),
        client_proof_address = COALESCE(?, client_proof_address), client_selfie = COALESCE(?, client_selfie)
       WHERE (upya_id = ? OR id = ? OR client_number = ?) AND tenant_id = ?`,
      [c.fullName, c.first_name || null, c.last_name || null, c.email || null, c.phone || null, c.reference_contact || null,
        c.reference_phone || null, c.address || null, c.entity || null, c.agent || null, c.status || null, c.client_number || null, c.external_id || null,
        c.signing_date || null, keep(c.client_id_front), keep(c.client_proof_address), keep(c.client_selfie),
        id, numericId, id, tenantId]);
  },

  async findForDelete(numericId, id, tenantId) {
    const [rows] = await pool.query('SELECT id, upya_id, client_number FROM client_history WHERE (id = ? OR upya_id = ? OR client_number = ?) AND tenant_id = ?', [numericId, id, id, tenantId]);
    return rows[0] || null;
  },

  async countContracts(client, tenantId) {
    const [r] = await pool.query(
      'SELECT COUNT(*) AS count FROM contract_history WHERE (client_id = ? OR client_id = ? OR (client_number = ? AND client_number IS NOT NULL AND client_number != "")) AND tenant_id = ?',
      [client.upya_id, String(client.id), client.client_number || '___NONE___', tenantId]);
    return r[0].count;
  },

  // Pagos directos o asociados a un contrato del cliente.
  async countPayments(client, tenantId) {
    const [r] = await pool.query(
      `SELECT COUNT(*) AS count FROM payments p
       LEFT JOIN contract_history ch ON (p.contract_id = ch.contract_number AND p.tenant_id = ch.tenant_id)
       WHERE (p.client_id = ? OR p.client_id = ? OR ch.client_id = ? OR ch.client_id = ?) AND p.tenant_id = ?`,
      [client.upya_id, String(client.id), client.upya_id, String(client.id), tenantId]);
    return r[0].count;
  },

  async remove(client, tenantId) {
    await pool.query('DELETE FROM client_history WHERE (id = ? OR upya_id = ?) AND tenant_id = ?', [client.id, client.upya_id, tenantId]);
  },

  async walletInfo(id, tenantId) {
    const [r] = await pool.query('SELECT clabe, wallet_account_id, wallet_client_id FROM client_history WHERE upya_id = ? AND tenant_id = ?', [id, tenantId]);
    return r[0];
  },
});
