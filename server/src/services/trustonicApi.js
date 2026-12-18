import { TrustonicClient } from '../../modules/trustonic-api-client/index.js';
import { scrapeTrustonic } from './trustonic.js';
import { getTenantTrustonicClient } from './trustonicKeys.js';

import 'dotenv/config';

const API_KEY = process.env.TRUSTONIC_API_KEY;
if (!API_KEY) {
    console.error('[Trustonic API] Falta la variable de entorno TRUSTONIC_API_KEY');
}
const client = new TrustonicClient(API_KEY);

export async function getTrustonicToken() {
    return await client.authorize();
}

export async function validateDevice(imei) {
    try {
        const response = await client.query.getDeviceInfo(imei);
        // La API v2 retorna { "deviceResponseList": [ ... ] }
        if (response && response.deviceResponseList && response.deviceResponseList.length > 0) {
            return { success: true, device: response.deviceResponseList[0] };
        }
        return { success: false, message: 'Dispositivo no encontrado en Trustonic.' };
    } catch (error) {
        if (error.message.includes('404')) {
            return { success: false, message: 'El dispositivo no está registrado en Trustonic.' };
        }
        return { success: false, message: 'Error al consultar Trustonic: ' + error.message };
    }
}

function parseTrustonicDate(dateStr) {
    if (!dateStr || dateStr === '---') return null;
    try {
        const months = {
            'ene': 0, 'feb': 1, 'mar': 2, 'abr': 3, 'may': 4, 'jun': 5,
            'jul': 6, 'ago': 7, 'sep': 8, 'oct': 9, 'nov': 10, 'dic': 11
        };
        // Format: "may 13, 2026 15:28"
        const regex = /([a-z]{3})\s+(\d{1,2}),\s+(\d{4})\s+(\d{1,2}):(\d{2})/;
        const match = dateStr.toLowerCase().match(regex);
        if (match) {
            const [_, monthStr, day, year, hour, min] = match;
            const month = months[monthStr];
            return new Date(year, month, day, hour, min);
        }
        return new Date(dateStr); // Intento fallback nativo
    } catch (e) {
        return null;
    }
}

const STATE_ES = { 'active': 'Activo', 'locked': 'Bloqueado', 'ready for use': 'Listo para su uso', 'released': 'Liberado', 'idle': 'Inactivo', 'protected': 'Protegido', 'enrolled': 'Inscrito', 'delivered': 'Entregado' };

const toSqlDate = (v) => (v ? new Date(v).toISOString().slice(0, 19).replace('T', ' ') : null);
// "Samsung Korea" → "Samsung", "MOTOROLA" → "Motorola", "Motorola Mobility LLC, a Lenovo Company" → "Motorola"
const normalizeBrand = (m) => {
    const w = m ? String(m).trim().split(/[\s,]+/)[0] : '';
    return w ? w.charAt(0).toUpperCase() + w.slice(1).toLowerCase() : null;
};
// Trustonic expone tenantName sin separadores: "c-romel" → "cromel", "el-bodegon" → "elbodegon"
const sameTenant = (tenantName, tenantId) => {
    const n = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    return !!tenantName && n(tenantName) === n(tenantId);
};

// Lista todos los deviceUid que Trustonic tiene en el tenant (GET /query/state?stateName=all, paginado de 1000).
async function listTenantDeviceUids(tenantClient) {
    const uids = [];
    for (let pageNum = 1; pageNum <= 50; pageNum++) {
        const res = await tenantClient.request({ method: 'GET', url: '/query/state', params: { stateName: 'all', pageNum, pageSize: 1000 } });
        const page = (res?.deviceObjectList || []).map(x => (typeof x === 'string' ? x : x?.deviceUid)).filter(Boolean);
        uids.push(...page);
        if (page.length < 1000) break;
    }
    return uids;
}

// Sincroniza trustonic_devices con Trustonic (POST /query/devices, lotes de 100 por el límite de 100 llamadas/min).
// Además descubre los dispositivos enrolados directamente en Trustonic que aún no existen en la plataforma y los da de alta.
// Devuelve null si no hay dispositivos que consultar.
async function syncDevicesFromApi(pool, tenantId) {
    const [rows] = await pool.query(
        'SELECT imei1, tenant_id FROM trustonic_devices WHERE (? IS NULL OR tenant_id = ?) AND imei1 IS NOT NULL',
        [tenantId || null, tenantId || null]
    );
    const known = new Set(rows.map(r => String(r.imei1)));

    // Descubrimiento: IMEIs del tenant en Trustonic que no están en la BD local del tenant
    let discovered = [];
    if (tenantId) {
        try {
            const tenantClient = (await getTenantTrustonicClient(pool, tenantId)) || client.forTenant(tenantId);
            const remote = await listTenantDeviceUids(tenantClient);
            discovered = [...new Set(remote.map(String))].filter(u => !known.has(u));
            if (discovered.length) console.log(`[Trustonic API] ${discovered.length} dispositivo(s) nuevos en Trustonic para ${tenantId}`);
        } catch (e) {
            console.warn(`[Trustonic API] No se pudo listar dispositivos del tenant ${tenantId} en Trustonic:`, e.message);
        }
    }

    const imeis = [...known, ...discovered];
    if (!imeis.length) return null;
    const isNew = new Set(discovered);
    let updated = 0, failed = 0, inserted = 0, skipped = 0;
    const conflicts = [];
    for (let i = 0; i < imeis.length; i += 100) {
        const batch = imeis.slice(i, i + 100);
        const res = await client.query.getDeviceInfo(batch);
        for (const d of (res?.deviceResponseList || [])) {
            if (d.resultCode && d.resultCode !== 'REQUEST_SUCCESS') { failed++; continue; }
            const status = STATE_ES[String(d.transitionState || d.stateInfo || '').toLowerCase()] || d.stateInfo || null;
            const service = /pre/i.test(String(d.serviceDetails || '')) ? 'Prepago' : (/post|pos/i.test(String(d.serviceDetails || '')) ? 'Pospago' : null);
            const exp = d.expirationTime ? new Date(parseInt(d.expirationTime, 10) * 1000).toISOString().slice(0, 19).replace('T', ' ') : null;
            const lastConn = toSqlDate(d.lastCheckIn);
            const lastChg = toSqlDate(d.lastChanged);

            if (isNew.has(String(d.deviceUid))) {
                // query/state puede devolver equipos de otros tenants: solo se da de alta si Trustonic confirma el tenant
                if (!sameTenant(d.tenantName, tenantId)) { skipped++; continue; }
                // imei1 es UNIQUE global: si ya existe en otro tenant no se mueve automáticamente, solo se reporta
                const [ins] = await pool.query(
                    `INSERT IGNORE INTO trustonic_devices (imei1, imei2, tenant_id, service, status, brand, model, expiration_date, last_change, last_connection)
                     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                    [d.deviceUid, d.imei2 || null, tenantId, service, status, normalizeBrand(d.deviceManufacturer), d.deviceMarketName || d.deviceModel || null, exp, lastChg || toSqlDate(d.createdTimeStamp), lastConn]
                );
                if (ins.affectedRows) {
                    inserted++;
                    await pool.query(
                        `INSERT IGNORE INTO trustonic_logs (imei1, tenant_id, operation_date, operation_type, status, comment) VALUES (?, ?, ?, ?, ?, ?)`,
                        [d.deviceUid, tenantId, lastChg || toSqlDate(d.createdTimeStamp) || new Date(), 'Alta (Sync Trustonic)', status, d.createdBy ? `Enrolado en Trustonic por ${d.createdBy}` : null]
                    );
                } else {
                    conflicts.push(d.deviceUid);
                }
                continue;
            }

            await pool.query(
                `UPDATE trustonic_devices SET status = COALESCE(?, status), service = COALESCE(?, service),
                   expiration_date = ?, last_connection = COALESCE(?, last_connection), last_change = COALESCE(?, last_change)
                 WHERE imei1 = ?`,
                [status, service, exp, lastConn, lastChg, d.deviceUid]
            );
            updated++;
        }
        if (i + 100 < imeis.length) await new Promise(r => setTimeout(r, 1000));
    }
    if (conflicts.length) console.warn(`[Trustonic API] IMEIs de ${tenantId} en Trustonic que ya existen en otro tenant local (no se movieron):`, conflicts.join(', '));
    return { success: true, count: updated + inserted, updated, inserted, skipped, failed, conflicts, source: 'API v2' };
}

// Función para sincronizar los movimientos en la base de datos
export async function syncMovements(pool, tenantId) {
    let devices = [];
    let source = 'API';

    // 1) API v2 (query/devices) sobre los IMEIs conocidos: estado, servicio, expiración y última conexión reales
    try {
        const apiRes = await syncDevicesFromApi(pool, tenantId);
        if (apiRes) return apiRes;
    } catch (error) {
        console.warn('>>> [Trustonic API] Error en sincronización por API v2, usando fallback de Scraping:', error.message);
    }

    try {
        throw new Error('API v2 sin resultados');
    } catch (error) {
        console.warn('>>> [Trustonic API] Error en API, usando fallback de Scraping:', error.message);
        try {
            // Sincronizar usando el dominio consolidado bantos-msp
            devices = await scrapeTrustonic('itdevelopment', 'Alika2012.', 'bantos-msp');
            source = 'Scraping';
        } catch (scrapeError) {
            return { success: false, message: 'Error en API y Scraping: ' + scrapeError.message };
        }
    }

    if (devices.length === 0) {
        return { success: true, count: 0, message: 'No se encontraron dispositivos para sincronizar.', source };
    }

    let syncedCount = 0;
    for (const d of devices) {
        const imei1 = d.imei1;
        const status = d.status;
        const lastChange = parseTrustonicDate(d.lastChange || d.last_change);
        const lastConn = parseTrustonicDate(d.lastConnection || d.last_connection);
        let deviceTenant = d.scraped_tenant_id;
        if (!deviceTenant) {
            const [invRows] = await pool.query('SELECT tenant_id FROM inventory WHERE serial_number = ? LIMIT 1', [imei1]);
            if (invRows.length > 0) {
                deviceTenant = invRows[0].tenant_id;
            } else {
                deviceTenant = tenantId || 'c-romel';
            }
        }
        
        // 1. Actualizar tabla maestra (Estado actual siempre se sobreescribe)
        await pool.query(
            `INSERT INTO trustonic_devices (imei1, imei2, tenant_id, service, status, brand, model, last_change, last_connection) 
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) 
             ON DUPLICATE KEY UPDATE 
             tenant_id=IF(VALUES(tenant_id) IS NOT NULL AND VALUES(tenant_id) != '', VALUES(tenant_id), tenant_id),
             service=COALESCE(VALUES(service), service),
             status=VALUES(status), 
             last_change=VALUES(last_change), 
             last_connection=VALUES(last_connection)`,
            [imei1, d.imei2 || null, deviceTenant, d.service, status, d.brand, d.model, lastChange, lastConn]
        );

        // 2. Registrar movimiento (Solo si no existe ya para ese IMEI y fecha)
        await pool.query(
            `INSERT IGNORE INTO trustonic_logs (imei1, tenant_id, operation_date, operation_type, status, comment) 
             VALUES (?, ?, ?, ?, ?, ?)`,
            [
                imei1, 
                deviceTenant, 
                lastChange || new Date(), 
                d.operation_type || 'Actualización de Estado (Sync)', 
                status, 
                d.comment || d.cause || null
            ]
        );
        syncedCount++;
    }

    return { success: true, count: syncedCount, source: source === 'API' ? 'API' : 'Portal' };
}

// --- WEBHOOK LOGIC ---
import poolDb from '../config/db.js';

const TRUSTONIC_V2_BASE = 'https://api.cloud.trustonic.com/api/v2';
const WEBHOOK_BASE_URL = 'https://bantos.cloud/datacenter-api/webhooks/trustonic';

export const getTrustonicWebhookUrl = () => {
    const token = process.env.TRUSTONIC_WEBHOOK_TOKEN;
    return token ? `${WEBHOOK_BASE_URL}?token=${encodeURIComponent(token)}` : WEBHOOK_BASE_URL;
};

export const registerTrustonicWebhook = async () => {
    const events = ['idle', 'readyForUse', 'enrolled', 'active', 'locked', 'released'];
    const results = [];
    for (const event of events) {
        try {
            // La URL absoluta sobrescribe el baseURL v1 del cliente (el webhook solo existe en v2)
            const data = await client.request({
                method: 'POST',
                url: `${TRUSTONIC_V2_BASE}/webhook/subscription`,
                data: { eventType: event, url: getTrustonicWebhookUrl() },
                headers: { tenantId: 'bantos-msp' }
            });
            console.log(`[Trustonic API] Webhook registered for event: ${event}`);
            results.push({ event, ok: true, id: data?.id });
        } catch (error) {
            const duplicate = /WEBHOOK_DUPLICATE_SUBS/i.test(error.message);
            if (duplicate) console.log(`[Trustonic API] Webhook ya existía para evento: ${event}`);
            else console.error(`[Trustonic API] Error registering webhook (${event}):`, error.message);
            results.push({ event, ok: duplicate, alreadyExisted: duplicate, error: duplicate ? undefined : error.message });
        }
    }
    return results;
};

export const listTrustonicWebhooks = async () => {
    return client.request({
        method: 'GET',
        url: `${TRUSTONIC_V2_BASE}/webhook/subscriptions/`,
        headers: { tenantId: 'bantos-msp' }
    });
};


// Registra las suscripciones del webhook con la API key propia de un tenant (los eventos de tenants fuera de bantos-msp
// solo llegan si se suscriben con su key). Duplicados se consideran OK.
export const registerTenantTrustonicWebhooks = async (pool, tenantId) => {
    const tc = await getTenantTrustonicClient(pool, tenantId);
    if (!tc) return [{ tenantId, ok: false, error: 'Sin API key' }];
    const events = ['idle', 'readyForUse', 'enrolled', 'active', 'locked', 'released'];
    const results = [];
    for (const event of events) {
        try {
            await tc.request({ method: 'POST', url: `${TRUSTONIC_V2_BASE}/webhook/subscription`, data: { eventType: event, url: getTrustonicWebhookUrl() } });
            results.push({ tenantId, event, ok: true });
        } catch (error) {
            const duplicate = /WEBHOOK_DUPLICATE_SUBS/i.test(error.message);
            results.push({ tenantId, event, ok: duplicate, alreadyExisted: duplicate, error: duplicate ? undefined : error.message });
        }
    }
    return results;
};

// Estado de Trustonic (stateInfo / eventType) -> estado usado en la UI de Bantos
export const normalizeTrustonicState = (raw) => {
    const s = String(raw || '').toLowerCase().replace(/[\s_-]/g, '');
    if (!s) return null;
    if (s.includes('unlock')) return 'Activo';
    if (s.includes('lock')) return 'Bloqueado';
    if (s.includes('release')) return 'Liberado';
    if (s.includes('readyforuse') || s.includes('enrolled')) return 'Listo para su uso';
    if (s.includes('active')) return 'Activo';
    if (s.includes('idle') || s.includes('archiv') || s.includes('inactive')) return 'Inactivo';
    return raw;
};

// Nombre de tenant en Trustonic ("cromel", "bantosprod") -> tenant_id de Bantos ("c-romel", "bantos-prod")
async function resolveBantosTenant(trustonicName) {
    if (!trustonicName) return null;
    const norm = (v) => String(v || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    const target = norm(trustonicName);
    const [rows] = await poolDb.query('SELECT tenant_id FROM tenant_settings UNION SELECT DISTINCT tenant_id FROM trustonic_devices');
    const hit = rows.find(r => norm(r.tenant_id) === target);
    return hit ? hit.tenant_id : trustonicName;
}

// Consulta el dispositivo con la key del tenant dueño (si se conoce) y, si no, con la key MSP.
async function fetchDeviceInfo(imei, tenantId) {
    const ok = (r) => r?.deviceResponseList?.[0] && (!r.deviceResponseList[0].resultCode || r.deviceResponseList[0].resultCode === 'REQUEST_SUCCESS') ? r.deviceResponseList[0] : null;
    if (tenantId) {
        try { const tc = await getTenantTrustonicClient(poolDb, tenantId); if (tc) { const d = ok(await tc.query.getDeviceInfo([imei])); if (d) return d; } } catch { /* se intenta con MSP */ }
    }
    try { return ok(await client.query.getDeviceInfo([imei])); } catch { return null; }
}

export const processTrustonicWebhook = async (payload) => {
    // Bitácora cruda de cada evento recibido (para diagnóstico del formato real que envía Trustonic)
    try {
        await poolDb.query(`CREATE TABLE IF NOT EXISTS trustonic_webhook_events (
            id INT AUTO_INCREMENT PRIMARY KEY, received_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            device_uid VARCHAR(40) NULL, event_type VARCHAR(60) NULL, status VARCHAR(60) NULL,
            result VARCHAR(255) NULL, payload JSON NULL, INDEX (device_uid), INDEX (received_at))`);
    } catch (e) { console.error('[Trustonic API] No se pudo crear trustonic_webhook_events:', e.message); }

    const events = Array.isArray(payload) ? payload : (Array.isArray(payload?.data) ? payload.data : (Array.isArray(payload?.events) ? payload.events : [payload?.data && typeof payload.data === 'object' ? payload.data : payload]));
    for (const ev of events) {
        const deviceUid = ev?.deviceUid || ev?.imei || ev?.deviceId || null;
        const eventType = ev?.eventType || ev?.event || null;
        const status = ev?.status || null;
        let result = 'ok';
        try {
            if (!deviceUid) { result = 'ignorado: sin deviceUid'; continue; }
            if (status && !/actioncompleted|completed|success/i.test(status)) { result = `ignorado: status ${status}`; continue; }

            const [ex] = await poolDb.query('SELECT tenant_id FROM trustonic_devices WHERE imei1 = ? OR imei2 = ? LIMIT 1', [deviceUid, deviceUid]);
            const knownTenant = ex[0]?.tenant_id || null;
            const info = await fetchDeviceInfo(deviceUid, knownTenant);

            const state = normalizeTrustonicState(info?.transitionState || info?.stateInfo || eventType);
            if (!state) { result = 'ignorado: sin estado'; continue; }
            const tenantId = knownTenant || await resolveBantosTenant(info?.tenantName) || (await poolDb.query('SELECT tenant_id FROM inventory WHERE serial_number = ? LIMIT 1', [deviceUid]))[0][0]?.tenant_id || null;
            let service = ev?.serviceType || null;
            if (info?.serviceDetails) service = Array.isArray(info.serviceDetails) ? info.serviceDetails.map(s => s.serviceName || s).join(', ') : String(info.serviceDetails);
            const expirationFull = info?.expirationTime ? new Date(parseInt(info.expirationTime, 10) * 1000).toISOString().slice(0, 19).replace('T', ' ') : null;

            if (info) {
                await poolDb.query(
                    `INSERT INTO trustonic_inventory (imei, tenant, service, tac, brand, model, status, expiration_date, last_sync)
                     VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW())
                     ON DUPLICATE KEY UPDATE tenant=VALUES(tenant), service=VALUES(service), tac=VALUES(tac), brand=VALUES(brand), model=VALUES(model), status=VALUES(status), expiration_date=VALUES(expiration_date), last_sync=NOW()`,
                    [deviceUid, info.tenantName || tenantId, service, info.tac?.tacId || info.tac || null, info.deviceManufacturer || null, info.deviceModel || null, state, expirationFull ? expirationFull.slice(0, 10) : null]
                ).catch(e => console.error('[Trustonic API] trustonic_inventory:', e.message));
            }
            if (!tenantId) { result = 'ignorado: tenant desconocido'; continue; }

            await poolDb.query(
                `INSERT INTO trustonic_devices (imei1, tenant_id, service, status, brand, model, last_change, expiration_date)
                 VALUES (?, ?, ?, ?, ?, ?, NOW(), ?)
                 ON DUPLICATE KEY UPDATE status=VALUES(status), service=COALESCE(VALUES(service), service), last_change=NOW(), expiration_date=COALESCE(VALUES(expiration_date), expiration_date)`,
                [deviceUid, tenantId, service, state, info?.deviceManufacturer || null, info?.deviceModel || null, expirationFull]
            );
            await poolDb.query(
                `INSERT INTO trustonic_logs (imei1, tenant_id, operation_date, operation_type, status, comment) VALUES (?, ?, NOW(), 'Webhook Trustonic', ?, ?)`,
                [deviceUid, tenantId, state, `Evento ${eventType || '-'}${ev?.actionName ? ` (${ev.actionName})` : ''}`]
            );
            result = `actualizado: ${state} (${tenantId})`;
            console.log(`[Trustonic API] Webhook ${eventType} -> ${deviceUid}: ${state} (${tenantId})`);
        } catch (e) {
            result = `error: ${e.message}`.slice(0, 250);
            console.error('[Trustonic API] Error procesando evento webhook:', e.message);
        } finally {
            await poolDb.query('INSERT INTO trustonic_webhook_events (device_uid, event_type, status, result, payload) VALUES (?, ?, ?, ?, ?)',
                [deviceUid, eventType, status, result, JSON.stringify(ev ?? null)]).catch(() => {});
        }
    }
};

// --- DEVICE ACTION FUNCTIONS ---

export async function getDeviceServiceType(pool, tenantId, imei) {
    if (!imei) return null;
    const [rows] = await pool.query(
        'SELECT service, status, expiration_date FROM trustonic_devices WHERE (imei1 = ? OR imei2 = ?) AND (tenant_id = ? OR ? IS NULL) LIMIT 1',
        [imei, imei, tenantId, tenantId]
    );
    if (rows.length > 0) {
        return rows[0];
    }
    return null;
}

// Verifica la respuesta de una operación (PDF API v2): cada elemento de la lista *ResponseList trae resultCode.
// Éxito = REQUEST_SUCCESS. Si falla cualquier dispositivo se lanza un error con el resultMessage real.
function assertApiOk(resp, imei) {
    if (!resp || typeof resp !== 'object') return resp;
    const lists = Object.entries(resp).filter(([k, v]) => /ResponseList$|^deviceList$/.test(k) && Array.isArray(v));
    for (const [, list] of lists) {
        for (const item of list) {
            const entries = Array.isArray(item?.serviceList) && !item.resultCode ? item.serviceList : [item];
            for (const e of entries) {
                if (e?.resultCode && e.resultCode !== 'REQUEST_SUCCESS') {
                    throw new Error(`Trustonic rechazó la operación para ${item?.deviceUid || imei}: ${e.resultCode} - ${e.resultMessage || ''}`);
                }
            }
        }
    }
    return resp;
}

// Operaciones de escritura: usan SIEMPRE la API key propia del tenant (Sistema > Integración Trustonic).
// La key del contenedor bantos-msp solo sirve para lecturas/administración global. Sin key => error claro.
async function clientForTenant(pool, tenantId) {
    const c = await getTenantTrustonicClient(pool, tenantId);
    if (!c) {
        throw new Error(`El tenant "${tenantId}" no tiene API key de Trustonic configurada. Regístrala en Sistema > Integración Trustonic`);
    }
    return c;
}

const toUnix = (d) => Math.floor(d.getTime() / 1000);

// Estado real en Trustonic (query/devices). Devuelve null si la API no responde.
async function getRemoteInfo(imei) {
    try {
        const r = await validateDevice(imei);
        return r.success ? r.device : null;
    } catch { return null; }
}

const isPrepaidInfo = (remote, localService) => {
    if (/pre/i.test(String(localService || ''))) return true;
    if (/pos/i.test(String(localService || ''))) return false;
    return /prepaid/i.test(JSON.stringify(remote?.serviceDetails || ''));
};

export async function activateDevice(pool, tenantId, imei, fallbackService = 'Pospago') {
    console.log(`[Trustonic API] Solicitud de activación para IMEI: ${imei} (Tenant: ${tenantId})`);
    const deviceInfo = await getDeviceServiceType(pool, tenantId, imei);
    const serviceType = deviceInfo?.service || fallbackService;
    const prepaid = /pre/i.test(serviceType);

    let apiSuccess = false;
    let apiMessage = '';
    try {
        // POST /service/activate (PDF 3.1)
        const response = await (await clientForTenant(pool, tenantId)).service.activate([imei], {
            serviceName: 'deviceFinancing',
            paymentMethod: prepaid ? 'prepaid' : 'postpaid',
            ...(prepaid ? { reloadDays: 15 } : {})
        });
        assertApiOk(response, imei);
        apiSuccess = true;
        apiMessage = 'Activación exitosa vía API Trustonic';
    } catch (error) {
        console.error(`[Trustonic API] Error al activar ${imei}: ${error.message}`);
        apiMessage = error.message;
    }

    if (apiSuccess) {
        await pool.query(
            `UPDATE trustonic_devices SET status = 'Listo para su uso', service = ?, last_change = NOW() WHERE imei1 = ? OR imei2 = ?`,
            [serviceType, imei, imei]
        );
    }
    await pool.query(
        `INSERT INTO trustonic_logs (imei1, tenant_id, operation_date, operation_type, status, comment) VALUES (?, ?, NOW(), 'Activación', ?, ?)`,
        [imei, tenantId || 'c-romel', apiSuccess ? 'Listo para su uso' : 'Error', `Servicio ${serviceType}. ${apiMessage}`]
    );
    return { success: apiSuccess, imei, service: serviceType, status: apiSuccess ? 'Listo para su uso' : (deviceInfo?.status || null), apiSuccess, message: apiMessage };
}

// Valida y normaliza un dispositivo a enrolar (PDF 2.1). Lanza Error con mensaje claro.
export function buildEnrollDevice(d = {}) {
    const idType = d.idType === 'serialNo' ? 'serialNo' : 'imei';
    const uid = String(d.deviceUid || '').trim();
    if (!uid) throw new Error('El identificador del dispositivo es requerido');
    if (idType === 'imei' && !/^\d{14,16}$/.test(uid)) throw new Error(`IMEI inválido (${uid}): debe tener de 14 a 16 dígitos`);
    const deviceType = d.deviceType === 'tablet' ? 'tablet' : 'smartphone';
    const out = { deviceUid: uid, idType, deviceType };
    const imei2 = String(d.imei2 || '').trim();
    if (imei2) {
        if (/[<>|~`^\\=]/.test(imei2)) throw new Error('IMEI 2 contiene caracteres no permitidos');
        out.additionalInfo = { imei2 };
    }
    if (d.service === 'financing') {
        const paymentMethod = d.paymentMethod === 'prepaid' ? 'prepaid' : 'postpaid';
        out.serviceList = [{ serviceName: 'deviceFinancing', paymentMethod }];
        if (paymentMethod === 'prepaid') {
            const rt = Number(d.reloadTime);
            if (!Number.isInteger(rt) || rt < 1 || rt > 1095) throw new Error('Para prepago, reloadTime debe ser un entero entre 1 y 1095');
            const unit = d.reloadTimeUnit || 'day';
            if (!['hour', 'day', 'week', 'month', 'year'].includes(unit)) throw new Error('Unidad de recarga inválida');
            out.reloadTime = rt;
            out.reloadTimeUnit = unit;
        } else if (d.reloadTime) {
            throw new Error('reloadTime solo aplica a prepago');
        }
    } else if (d.reloadTime) {
        throw new Error('reloadTime solo aplica a financiamiento prepago');
    }
    return out;
}

export async function enrollDevices(pool, tenantId, devices, actor = null) {
    if (!Array.isArray(devices) || !devices.length) throw new Error('No hay dispositivos para enrolar');
    const built = devices.map((d) => ({ src: d, body: buildEnrollDevice(d) }));
    const tc = await clientForTenant(pool, tenantId);
    const resp = await tc.inventory.upload(built.map((b) => b.body));
    const results = (resp?.deviceList || []).map((x) => ({
        deviceUid: x.deviceUid, uploadStatus: x.uploadStatus, serviceName: x.serviceName,
        serviceStatus: x.serviceStatus, resultCode: x.resultCode || null, resultMessage: x.resultMessage || null
    }));
    for (const b of built) {
        const uid = b.body.deviceUid;
        const r = results.find((x) => x.deviceUid === uid);
        const failed = r && (r.uploadStatus === 'FAILED' || (r.resultCode && r.resultCode !== 'REQUEST_SUCCESS'));
        const svc = b.body.serviceList ? (b.body.serviceList[0].paymentMethod === 'prepaid' ? 'Prepago' : 'Pospago') : 'Inventario';
        if (!failed) {
            await pool.query(
                `INSERT INTO trustonic_devices (imei1, tenant_id, imei2, service, status, brand, model, last_change, created_at)
                 VALUES (?, ?, ?, ?, 'Listo para su uso', ?, ?, NOW(), NOW())
                 ON DUPLICATE KEY UPDATE service = VALUES(service), status = VALUES(status), last_change = NOW()`,
                [uid, tenantId, b.body.additionalInfo?.imei2 || null, svc, b.src.brand || null, b.src.model || null]
            );
        }
        await pool.query(
            `INSERT INTO trustonic_logs (imei1, tenant_id, operation_date, operation_type, status, comment) VALUES (?, ?, NOW(), 'Enrolamiento', ?, ?)`,
            [uid, tenantId, failed ? 'Error' : 'Listo para su uso', `${failed ? `${r.resultCode}: ${r.resultMessage || ''}` : `uploadId ${resp?.uploadId || ''}`} | Servicio ${svc} | por ${actor || '-'}`]
        );
    }
    return { uploadId: resp?.uploadId || null, uploadStatus: resp?.uploadStatus || null, validDeviceCount: resp?.validDeviceCount, invalidDeviceCount: resp?.invalidDeviceCount, results };
}

export async function enrollStatus(pool, tenantId, uploadId) {
    const tc = await clientForTenant(pool, tenantId);
    return tc.inventory.uploadStatus(uploadId);
}

// Convierte la frecuencia de pago del contrato (número o texto) a días de recarga. Default: 15 (quincenal).
export function frequencyToDays(freq) {
    if (freq === null || freq === undefined || freq === '') return 15;
    const n = parseInt(freq, 10);
    if (!isNaN(n) && n > 0) return n;
    const f = String(freq).toLowerCase();
    if (f.includes('seman') || f.includes('week')) return 7;
    if (f.includes('quinc') || f.includes('bi')) return 15;
    if (f.includes('mens') || f.includes('month')) return 30;
    if (f.includes('dia') || f.includes('día') || f.includes('daily')) return 1;
    return 15;
}

const DAY_MS = 86400000;
const fmtSql = (d) => d.toISOString().slice(0, 19).replace('T', ' ');

// Aplica un pago aceptado al dispositivo en Trustonic (API v2):
//  - Bloqueado: POST /device/unlock (en prepago con nextDue = próximo pago).
//  - Activo prepago: POST /device/reload con nextDue (UNIX) = próximo pago.
//  - Postpago activo: Trustonic no maneja vencimiento; solo se registra localmente la fecha.
// `targetDate` (YYYY-MM-DD) = próximo pago del contrato; si no existe o ya pasó, se usan `reloadDays` desde hoy.
export async function reloadDevice(pool, tenantId, imei, reloadDays = 15, { targetDate = null } = {}) {
    console.log(`[Trustonic API] Recarga IMEI ${imei} (Tenant ${tenantId}, objetivo: ${targetDate || 'n/d'}, días: ${reloadDays})`);
    const logTenant = tenantId || 'c-romel';
    const steps = [];
    try {
        const local = await getDeviceServiceType(pool, tenantId, imei);
        const remote = await getRemoteInfo(imei);
        const tc = await clientForTenant(pool, tenantId);
        const service = String(local?.service || '');
        const prepaid = isPrepaidInfo(remote, service);
        const remoteState = String(remote?.transitionState || remote?.stateInfo || '');
        const wasLocked = /lock|bloq/i.test(remoteState) || (!remote && /bloq|lock/i.test(String(local?.status || '')));
        const now = new Date();

        let targetExp = null;
        if (targetDate) {
            const t = new Date(`${targetDate}T23:59:59Z`);
            if (!isNaN(t.getTime()) && t.getTime() > now.getTime()) targetExp = t;
        }
        if (!targetExp) targetExp = new Date(now.getTime() + reloadDays * DAY_MS);
        const nextDue = toUnix(targetExp);

        // Trustonic rechaza un nextDue menor o igual a la expiración vigente (DEVICE_NEXT_DUE_MUST_BE_GREATER_THAN_EXPIRY):
        // si el dispositivo ya está vigente más allá de la fecha objetivo no hay nada que extender; solo se sincroniza la fecha.
        const remoteExp = remote?.expirationTime ? new Date(parseInt(remote.expirationTime, 10) * 1000) : null;
        const alreadyCovered = !wasLocked && prepaid && remoteExp && remoteExp.getTime() >= targetExp.getTime();
        let effectiveExp = targetExp;

        let apiResponse;
        if (alreadyCovered) {
            effectiveExp = remoteExp;
            steps.push(`prepago: ya vigente hasta ${fmtSql(remoteExp)} (>= próximo pago ${fmtSql(targetExp)}); sin cambios en Trustonic`);
        } else if (wasLocked) {
            apiResponse = assertApiOk(await tc.device.unlock([imei], prepaid ? { nextDue } : {}), imei);
            steps.push(`desbloqueado${prepaid ? ` (nextDue ${fmtSql(targetExp)})` : ''}`);
        } else if (prepaid) {
            apiResponse = assertApiOk(await tc.device.reload([imei], { nextDue }), imei);
            steps.push(`prepago: reload nextDue ${fmtSql(targetExp)}`);
        } else {
            steps.push('postpago activo: sin acción remota (solo fecha local)');
        }

        await pool.query(
            `UPDATE trustonic_devices SET status = 'Activo', expiration_date = ?, last_change = NOW() WHERE imei1 = ? OR imei2 = ?`,
            [fmtSql(effectiveExp), imei, imei]
        );
        await pool.query(
            `INSERT INTO trustonic_logs (imei1, tenant_id, operation_date, operation_type, status, comment) VALUES (?, ?, NOW(), 'Recarga', 'Exitosa', ?)`,
            [imei, logTenant, `${steps.join(' | ')}. Expira: ${fmtSql(effectiveExp)}. API: ${JSON.stringify(apiResponse || null)}`]
        );
        return { success: true, imei, service, prepaid, wasLocked, expiration_date: fmtSql(effectiveExp), steps, response: apiResponse };
    } catch (error) {
        console.error(`[Trustonic API] Error en recarga de ${imei}:`, error.message);
        try {
            await pool.query(
                `INSERT INTO trustonic_logs (imei1, tenant_id, operation_date, operation_type, status, comment) VALUES (?, ?, NOW(), 'Recarga', 'Error', ?)`,
                [imei, logTenant, `Fallo recarga (${steps.join(' | ') || 'sin pasos'}): ${error.message}`]
            );
        } catch (logErr) { console.error('Error guardando log de recarga:', logErr.message); }
        throw error;
    }
}

export async function lockDevice(pool, tenantId, imei, message = 'Dispositivo bloqueado por falta de pago') {
    console.log(`[Trustonic API] Bloqueo IMEI: ${imei}`);
    // POST /device/lock (PDF 4.2). Si falla se propaga: no se marca como bloqueado localmente algo que no ocurrió.
    assertApiOk(await (await clientForTenant(pool, tenantId)).device.lock([imei], message, 'Pago pendiente'), imei);
    await pool.query(`UPDATE trustonic_devices SET status = 'Bloqueado', last_change = NOW() WHERE imei1 = ? OR imei2 = ?`, [imei, imei]);
    await pool.query(
        `INSERT INTO trustonic_logs (imei1, tenant_id, operation_date, operation_type, status, comment) VALUES (?, ?, NOW(), 'Bloqueo', 'Bloqueado', ?)`,
        [imei, tenantId || 'c-romel', message]
    );
    return { success: true, imei, status: 'Bloqueado' };
}

// Lock Message: solo actualiza el mensaje de un equipo YA bloqueado (re-envía /device/lock con el nuevo texto).
// Si el equipo está activo se rechaza para no bloquearlo por accidente.
export async function lockMessageDevice(pool, tenantId, imei, message) {
    const remote = await getRemoteInfo(imei);
    const local = await getDeviceServiceType(pool, tenantId, imei);
    const state = String(remote?.transitionState || remote?.stateInfo || local?.status || '');
    if (!/lock|bloq/i.test(state) || /unlock|desbloq/i.test(state)) {
        throw new Error(`El equipo no está bloqueado (estado: ${state || 'desconocido'}). Usa "Lock (Bloquear)" si deseas bloquearlo.`);
    }
    assertApiOk(await (await clientForTenant(pool, tenantId)).device.lock([imei], message, 'Pago pendiente'), imei);
    await pool.query(
        `INSERT INTO trustonic_logs (imei1, tenant_id, operation_date, operation_type, status, comment) VALUES (?, ?, NOW(), 'Mensaje de bloqueo', 'Bloqueado', ?)`,
        [imei, tenantId || 'c-romel', message]
    );
    return { success: true, imei, status: 'Bloqueado' };
}

export async function unlockDevice(pool, tenantId, imei) {
    console.log(`[Trustonic API] Desbloqueo IMEI: ${imei}`);
    const local = await getDeviceServiceType(pool, tenantId, imei);
    const prepaid = /pre/i.test(String(local?.service || ''));
    // POST /device/unlock (PDF 4.3): en prepago nextDue/validityDays es obligatorio
    assertApiOk(await (await clientForTenant(pool, tenantId)).device.unlock([imei], prepaid ? { validityDays: 15 } : {}), imei);
    await pool.query(`UPDATE trustonic_devices SET status = 'Listo para su uso', last_change = NOW() WHERE imei1 = ? OR imei2 = ?`, [imei, imei]);
    await pool.query(
        `INSERT INTO trustonic_logs (imei1, tenant_id, operation_date, operation_type, status, comment) VALUES (?, ?, NOW(), 'Desbloqueo', 'Listo para su uso', 'Desbloqueado tras pago')`,
        [imei, tenantId || 'c-romel']
    );
    return { success: true, imei, status: 'Listo para su uso' };
}

export async function deactivateDevice(pool, tenantId, imei, reason = 'other') {
    // DELETE /service (PDF 3.2)
    assertApiOk(await (await clientForTenant(pool, tenantId)).service.deactivate([imei], { deactivateReason: reason }), imei);
    await pool.query(`UPDATE trustonic_devices SET status = 'Inactivo', last_change = NOW() WHERE imei1 = ? OR imei2 = ?`, [imei, imei]);
    return { success: true, imei, status: 'Inactivo' };
}

export async function archiveDevice(pool, tenantId, imei) {
    // POST /device/archive (PDF 4.6)
    assertApiOk(await (await clientForTenant(pool, tenantId)).device.archive([imei]), imei);
    await pool.query(`UPDATE trustonic_devices SET status = 'Inactivo', last_change = NOW() WHERE imei1 = ? OR imei2 = ?`, [imei, imei]);
    return { success: true, imei, status: 'Inactivo' };
}

export async function releaseDevice(pool, tenantId, imei, reason = 'Liberación por fin de contrato') {
    // PUT /device/release (PDF 4.5). Irreversible: el dispositivo no puede volver a enrolarse.
    assertApiOk(await (await clientForTenant(pool, tenantId)).device.release([imei], reason), imei);
    await pool.query(`UPDATE trustonic_devices SET status = 'Liberado', last_change = NOW() WHERE imei1 = ? OR imei2 = ?`, [imei, imei]);
    return { success: true, imei, status: 'Liberado' };
}

export async function notifyDevice(pool, tenantId, imei, title, message, type = 'HEADSUP') {
    // POST /device/notify (PDF 4.1). notificationType: headsup | fullscreen
    const resp = assertApiOk(await (await clientForTenant(pool, tenantId)).device.message([imei], title, message, /full/i.test(type) ? 'fullscreen' : 'headsup'), imei);
    return { success: true, imei, message: 'Notificación enviada', response: resp };
}

export async function pinUnlockDevice(pool, tenantId, imei) {
    // POST /device/pinunlock (PDF 4.4)
    const resp = assertApiOk(await (await clientForTenant(pool, tenantId)).device.pinUnlock([imei]), imei);
    return { success: true, imei, message: 'PIN Unlock solicitado', pin: resp?.pinUnlockResponseList?.[0]?.challengePin || null };
}

export async function reportStolenDevice(pool, tenantId, imei, status = 'REPORT') {
    await pool.query(`UPDATE trustonic_devices SET status = 'Robado', last_change = NOW() WHERE imei1 = ? OR imei2 = ?`, [imei, imei]);
    return { success: true, imei, status: 'Robado' };
}

export async function transferDevice(pool, tenantId, imei, targetTenantId) {
    await pool.query(`UPDATE trustonic_devices SET tenant_id = ?, last_change = NOW() WHERE imei1 = ? OR imei2 = ?`, [targetTenantId, imei, imei]);
    return { success: true, imei, targetTenantId };
}
