// Adaptador MySQL de inventario y transferencias.
export const createMysqlInventoryRepository = (pool) => {
  const inTx = async (work) => {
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

  return {
    async listScoped(tenantId, scope) {
      const [rows] = await pool.query(`SELECT * FROM inventory WHERE tenant_id = ? AND (${scope.filter}) ORDER BY synced_at DESC`, [tenantId, ...scope.params]);
      return rows;
    },

    async findBySerial(tenantId, serial) {
      const [r] = await pool.query('SELECT id, upya_id, model FROM inventory WHERE tenant_id = ? AND TRIM(serial_number) = ? LIMIT 1', [tenantId, serial]);
      return r[0] || null;
    },

    async insert(tenantId, upyaId, d) {
      await pool.query('INSERT INTO inventory (tenant_id, upya_id, serial_number, model, variant, status) VALUES (?, ?, ?, ?, ?, ?)',
        [tenantId, upyaId, d.serialNumber, d.model, d.variant, d.status]);
    },

    async update(tenantId, id, d) {
      await pool.query(
        'UPDATE inventory SET serial_number = ?, model = COALESCE(?, model), variant = COALESCE(?, variant), status = COALESCE(?, status) WHERE (id = ? OR upya_id = ?) AND tenant_id = ?',
        [d.serialNumber, d.model, d.variant, d.status, id, id, tenantId]);
    },

    async assign(tenantId, sellerId, ids) {
      await pool.query('UPDATE inventory SET assigned_to_user_id = ? WHERE tenant_id = ? AND id IN (?)', [sellerId, tenantId, ids]);
    },

    async unassign(tenantId, ids) {
      await pool.query('UPDATE inventory SET assigned_to_user_id = NULL WHERE tenant_id = ? AND id IN (?)', [tenantId, ids]);
    },

    // `authorize(centralStore, originStoreId)` lanza si el origen no está permitido (regla del dominio).
    transfer: (tenantId, i, authorize) => inTx(async (conn) => {
      const [central] = await conn.query('SELECT id, name FROM org_structure WHERE tenant_id = ? AND is_central_store = 1 LIMIT 1', [tenantId]);
      authorize(central[0] || null, i.originStoreId);
      await conn.query('UPDATE inventory SET store_id = ?, assigned_to_user_id = NULL WHERE tenant_id = ? AND store_id = ? AND id IN (?)',
        [i.destStoreId, tenantId, i.originStoreId, i.inventoryIds]);
      const [r] = await conn.query('INSERT INTO inventory_transfers (tenant_id, origin_store_id, dest_store_id, user_id) VALUES (?, ?, ?, ?)',
        [tenantId, i.originStoreId, i.destStoreId, i.userId]);
      await conn.query('INSERT INTO inventory_transfer_items (transfer_id, inventory_id) VALUES ?', [i.inventoryIds.map((inv) => [r.insertId, inv])]);
      return r.insertId;
    }),

    async listTransfers(tenantId, f) {
      let q = `SELECT t.*, o.name as origin_store_name, d.name as dest_store_name, u.username as user_name,
               (SELECT COUNT(*) FROM inventory_transfer_items WHERE transfer_id = t.id) as total_items
        FROM inventory_transfers t
        LEFT JOIN org_structure o ON t.origin_store_id = o.id
        LEFT JOIN org_structure d ON t.dest_store_id = d.id
        LEFT JOIN users u ON t.user_id = u.id
        WHERE t.tenant_id = ?`;
      const p = [tenantId];
      if (f.originStoreId) { q += ' AND t.origin_store_id = ?'; p.push(f.originStoreId); }
      if (f.destStoreId) { q += ' AND t.dest_store_id = ?'; p.push(f.destStoreId); }
      if (f.userId) { q += ' AND t.user_id = ?'; p.push(f.userId); }
      // storeId general (agente/manager): transferencias donde su tienda es origen o destino.
      if (f.storeId) { q += ' AND (t.origin_store_id = ? OR t.dest_store_id = ?)'; p.push(f.storeId, f.storeId); }
      const [rows] = await pool.query(q + ' ORDER BY t.transferred_at DESC', p);
      for (const row of rows) {
        const [items] = await pool.query(
          `SELECT i.id, i.serial_number, i.model, i.variant FROM inventory_transfer_items ti JOIN inventory i ON ti.inventory_id = i.id WHERE ti.transfer_id = ?`, [row.id]);
        row.items = items;
      }
      return rows;
    },

    revertTransfer: (tenantId, transferId, userId, msg) => inTx(async (conn) => {
      const [transfers] = await conn.query('SELECT * FROM inventory_transfers WHERE id = ? AND tenant_id = ?', [transferId, tenantId]);
      if (transfers.length === 0) throw new Error(msg.TRANSFER_NOT_FOUND);
      const transfer = transfers[0];
      if (transfer.is_reverted) throw new Error(msg.TRANSFER_ALREADY_REVERTED);
      const [items] = await conn.query('SELECT inventory_id FROM inventory_transfer_items WHERE transfer_id = ?', [transferId]);
      const ids = items.map((i) => i.inventory_id);
      if (ids.length > 0) {
        await conn.query('UPDATE inventory SET store_id = ? WHERE tenant_id = ? AND store_id = ? AND id IN (?)',
          [transfer.origin_store_id, tenantId, transfer.dest_store_id, ids]);
      }
      await conn.query('UPDATE inventory_transfers SET is_reverted = TRUE, reverted_at = CURRENT_TIMESTAMP, reverted_by = ? WHERE id = ?', [userId, transferId]);
    }),
  };
};
