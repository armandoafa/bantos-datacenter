// Alta / actualización del cliente desde el asistente de Ventas (generate-and-sign).
// Garantiza que los datos capturados en la venta (incluidos INE y selfie) queden en el módulo de Clientes
// sin duplicar clientes ni borrar datos existentes.

const clean = (v) => {
  if (v === undefined || v === null) return null;
  const s = String(v).trim();
  return s === '' ? null : s;
};

const toIntOrNull = (v) => {
  const n = parseInt(v, 10);
  return Number.isFinite(n) ? n : null;
};

/** Normaliza el payload del contrato a columnas de client_history. */
export const saleClientFields = (data = {}) => {
  const first = clean(data.first_name);
  const last = clean(data.last_name);
  return {
    name: clean(data.client_name) || clean([first, last].filter(Boolean).join(' ')),
    first_name: first,
    last_name: last,
    email: clean(data.email),
    phone: clean(data.phone),
    reference_contact: clean(data.referenceName),
    reference_phone: clean(data.reference_phone || data.phone_2),
    address: clean(data.address),
    external_id: clean(data.document_number),
    client_id_front: clean(data.idFront),
    client_selfie: clean(data.selfie),
  };
};

/**
 * Busca el cliente de la venta: 1) el seleccionado en el paso 2 (client_id),
 * 2) uno del mismo tenant con el mismo nº de documento. Devuelve la fila o null.
 */
export async function findSaleClient(pool, tenantId, data = {}) {
  const selected = clean(data.client_id);
  if (selected) {
    const [rows] = await pool.query(
      'SELECT id, upya_id, client_number FROM client_history WHERE (upya_id = ? OR id = ?) AND tenant_id = ? LIMIT 1',
      [selected, toIntOrNull(selected) ?? -1, tenantId]
    );
    if (rows[0]) return rows[0];
  }
  const doc = clean(data.document_number);
  if (doc) {
    const [rows] = await pool.query(
      'SELECT id, upya_id, client_number FROM client_history WHERE external_id = ? AND tenant_id = ? ORDER BY id ASC LIMIT 1',
      [doc, tenantId]
    );
    if (rows[0]) return rows[0];
  }
  return null;
}

/**
 * Crea o actualiza el cliente de la venta y devuelve { upya_id, client_number, created }.
 * - Existente: solo actualiza los campos que traen valor (nunca borra datos ni fotos); no toca entity ni client_number.
 * - Nuevo: INSERT completo con tienda, agente (vendedor) y usuario creador para que sea visible en Clientes.
 */
export async function upsertSaleClient(pool, tenantId, data = {}, actor = {}) {
  if (!tenantId) throw new Error('tenantId requerido para guardar el cliente');
  const f = saleClientFields(data);
  const storeId = toIntOrNull(actor.storeId);
  const agent = clean(actor.username);
  const userId = toIntOrNull(actor.userId);

  const existing = await findSaleClient(pool, tenantId, data);
  if (existing) {
    await pool.query(
      `UPDATE client_history SET
         name = COALESCE(?, name), first_name = COALESCE(?, first_name), last_name = COALESCE(?, last_name),
         email = COALESCE(?, email), phone = COALESCE(?, phone),
         reference_contact = COALESCE(?, reference_contact), reference_phone = COALESCE(?, reference_phone),
         address = COALESCE(?, address), external_id = COALESCE(?, external_id),
         client_id_front = COALESCE(?, client_id_front), client_selfie = COALESCE(?, client_selfie),
         store_id = COALESCE(store_id, ?), agent = COALESCE(NULLIF(agent, ''), ?)
       WHERE id = ? AND tenant_id = ?`,
      [f.name, f.first_name, f.last_name, f.email, f.phone, f.reference_contact, f.reference_phone,
        f.address, f.external_id, f.client_id_front, f.client_selfie, storeId, agent, existing.id, tenantId]
    );
    return { upya_id: existing.upya_id, client_number: existing.client_number, created: false };
  }

  const upyaId = `CLI-${Date.now()}`;
  const clientNumber = clean(data.client_number) || f.external_id || `C${Math.floor(Math.random() * 1e9).toString().padStart(9, '0')}`;
  await pool.query(
    `INSERT INTO client_history
       (upya_id, client_number, tenant_id, store_id, name, first_name, last_name, external_id, email, phone,
        reference_contact, reference_phone, address, agent, status, signing_date, created_by_user_id, client_id_front, client_selfie)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Signed', NOW(), ?, ?, ?)`,
    [upyaId, clientNumber, tenantId, storeId, f.name || 'Cliente', f.first_name, f.last_name, f.external_id, f.email, f.phone,
      f.reference_contact, f.reference_phone, f.address, agent, userId, f.client_id_front, f.client_selfie]
  );
  return { upya_id: upyaId, client_number: clientNumber, created: true };
}
