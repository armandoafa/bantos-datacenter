// API key de Trustonic por tenant: almacenada cifrada en tenant_settings y resuelta con caché en memoria.
import { TrustonicClient } from '../../modules/trustonic-api-client/index.js';
import { encryptSecret, decryptSecret } from './secretCrypto.js';

const clients = new Map(); // tenantId -> { client, key }

export function clearTrustonicClientCache(tenantId) {
  if (tenantId) clients.delete(tenantId); else clients.clear();
}

/** Devuelve la API key (en claro) del tenant o null. Prioridad: BD cifrada → variable TRUSTONIC_API_KEY_<TENANT>. */
export async function getTenantTrustonicKey(pool, tenantId) {
  if (!tenantId) return null;
  const [rows] = await pool.query('SELECT trustonic_api_key_enc FROM tenant_settings WHERE tenant_id = ?', [tenantId]);
  if (rows[0]?.trustonic_api_key_enc) return decryptSecret(rows[0].trustonic_api_key_enc);
  const envName = `TRUSTONIC_API_KEY_${String(tenantId).toUpperCase().replace(/[^A-Z0-9]/g, '_')}`;
  return process.env[envName] || null;
}

/** Cliente Trustonic con la API key propia del tenant; null si el tenant no tiene key configurada. */
export async function getTenantTrustonicClient(pool, tenantId) {
  const key = await getTenantTrustonicKey(pool, tenantId);
  if (!key) return null;
  const cached = clients.get(tenantId);
  if (cached && cached.key === key) return cached.client;
  const client = new TrustonicClient(key, null);
  clients.set(tenantId, { client, key });
  return client;
}

/** Valida la key contra Trustonic (token + query/tenant). Lanza error si es inválida. */
export async function verifyTrustonicKey(apiKey) {
  const c = new TrustonicClient(apiKey, null);
  await c.authorize();
  let tenants = [];
  try {
    const info = await c.query.getTenantInfo();
    tenants = (info?.tenantList || []).map(t => t.tenantId);
  } catch (_) { /* algunos roles no pueden listar tenants: el token válido basta */ }
  return { valid: true, tenants };
}

export async function saveTenantTrustonicKey(pool, tenantId, apiKey, actor) {
  const enc = encryptSecret(apiKey);
  const last4 = apiKey.slice(-4);
  const [ex] = await pool.query('SELECT tenant_id FROM tenant_settings WHERE tenant_id = ?', [tenantId]);
  if (ex.length) {
    await pool.query(
      'UPDATE tenant_settings SET trustonic_api_key_enc = ?, trustonic_key_last4 = ?, trustonic_key_updated_at = NOW(), trustonic_key_updated_by = ? WHERE tenant_id = ?',
      [enc, last4, actor, tenantId]
    );
  } else {
    await pool.query(
      'INSERT INTO tenant_settings (tenant_id, trustonic_api_key_enc, trustonic_key_last4, trustonic_key_updated_at, trustonic_key_updated_by) VALUES (?, ?, ?, NOW(), ?)',
      [tenantId, enc, last4, actor]
    );
  }
  clearTrustonicClientCache(tenantId);
  // Suscribe el webhook con la key del tenant (import dinámico para evitar dependencia circular)
  import('./trustonicApi.js')
    .then(m => m.registerTenantTrustonicWebhooks(pool, tenantId))
    .catch(e => console.error(`[Trustonic] No se pudo suscribir webhook de ${tenantId}:`, e.message));
}

export async function deleteTenantTrustonicKey(pool, tenantId) {
  await pool.query(
    'UPDATE tenant_settings SET trustonic_api_key_enc = NULL, trustonic_key_last4 = NULL, trustonic_key_updated_at = NOW() WHERE tenant_id = ?',
    [tenantId]
  );
  clearTrustonicClientCache(tenantId);
}
