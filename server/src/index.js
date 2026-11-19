import nodemailer from 'nodemailer';
import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import axios from 'axios';
import UpyaManageClient from '../modules/upya-api-client/src/index.js';
import pool from './config/db.js';
import { buildOrgModule } from './modules/org/index.js';
import { buildClientsModule } from './modules/clients/index.js';
import { buildContractsModule } from './modules/contracts/index.js';
import { buildPaymentsModule } from './modules/payments/index.js';
import { buildTrustonicModule } from './modules/trustonic/index.js';
import { buildSettlementsModule } from './modules/settlements/index.js';
import { buildCatalogImportModule } from './modules/catalogImport/index.js';
import { buildSuperadminUsersModule } from './modules/superadminUsers/index.js';
import { buildAuthModule } from './modules/auth/index.js';
import { buildSupportModule } from './modules/support/index.js';
import { buildSyncModule } from './modules/sync/index.js';
import { buildDocumentsModule } from './modules/documents/index.js';
import { buildWebviewModule } from './modules/webview/index.js';
import { buildWebhooksModule } from './modules/webhooks/index.js';
import { getScopeFilter } from './shared/auth/scopeFilter.js';
import { buildOperationsModule } from './modules/operations/index.js';
import { buildLicensesModule } from './modules/licenses/index.js';
import { buildInsightModule } from './modules/insight/index.js';
import { buildPaymentPlansModule } from './modules/paymentPlans/index.js';
import { buildProductsModule } from './modules/products/index.js';
import { buildInventoryModule } from './modules/inventory/index.js';
import { buildTenantsModule } from './modules/tenants/index.js';
import { buildUsersModule } from './modules/users/index.js';
import { buildDataCollectionsModule } from './modules/dataCollections/index.js';
import { buildTenantSettingsModule } from './modules/tenantSettings/index.js';
import { buildMessageTemplatesModule } from './modules/messageTemplates/index.js';
import { scrapeTrustonic } from './services/trustonic.js';
import * as trustonicApi from './services/trustonicApi.js';
import { getTenantTrustonicKey, verifyTrustonicKey, saveTenantTrustonicKey, deleteTenantTrustonicKey } from './services/trustonicKeys.js';
import { validateContractImei } from './services/contractImei.js';
import { PAID_STATUS_SQL, PAID_STATUSES, recalcContractPaidValue } from './services/paymentStatus.js';
import { computeNextPayment, applyPlanToContract, refreshContractNextPayment, toDateOnly, normalizePlanName } from './services/nextPayment.js';
import dynamicore from './services/dynamicore.js';
import { getResponseCodeName } from './utils/responseCodes.js';
import { createRequire } from 'module';
import path from 'path';
import fs from 'fs';
import bcrypt from 'bcryptjs';
import puppeteer from 'puppeteer';
import { generateContractHTML, generateVoucherHTML } from './pdf-template.js';
import { paymentNumberLabel } from './services/paymentNumber.js';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import jwt from 'jsonwebtoken';
import swaggerUi from 'swagger-ui-express';
import swaggerJsdoc from 'swagger-jsdoc';
import crypto from 'crypto';
import apiV1Router from './routes/apiV1.js';
import { issueTokens, verifyToken } from './auth/tokens.js';
import { authenticate } from './auth/middleware.js';

const require = createRequire(import.meta.url);
const PizZip = require('pizzip');
const Docxtemplater = require('docxtemplater');
const ImageModule = require('docxtemplater-image-module-free');
const sizeOf = require('image-size');

const multer = require('multer');
const { parse: csvParse } = require('csv-parse/sync');
const pdfParse = require('pdf-parse');
// Helper: Garantizar que un cliente tenga Wallet/CLABE e iniciar pago recurrente
async function ensureClientWallet(clientId, tenantId, amount = null) {
  if (!clientId || !tenantId) return;
  try {
    const [clients] = await pool.query('SELECT * FROM client_history WHERE upya_id = ? AND tenant_id = ?', [clientId, tenantId]);
    if (clients.length === 0) return;
    const clientData = clients[0];

    let clabe = clientData.clabe;
    let dcClientId = clientData.wallet_client_id;
    let dcAccountId = clientData.wallet_account_id;

    // 1. Generar Wallet si no existe
    if (!clabe) {
      console.log(`>>> [AUTO-STP] Iniciando generación de Wallet para: ${clientData.name} (${clientId})`);

      // Paso 1: Crear Cliente en DynamiCore
      if (!dcClientId) {
        const dcClient = await dynamicore.createClient({ 
          name: clientData.name, 
          email: clientData.email, 
          rfc: null // Se genera uno genérico en el servicio
        });
        // Capturar ID del objeto directo o del array de respuesta
        dcClientId = dcClient.id || dcClient.message?.data?.[0]?.id;
      }

      // Paso 2: Crear Cuenta/Wallet
      if (dcClientId && !dcAccountId) {
        const dcAccount = await dynamicore.createAccount(dcClientId);
        // Capturar ID del objeto directo o del array de respuesta
        dcAccountId = dcAccount.id || dcAccount.message?.data?.[0]?.id;
      }

      // Paso 3: Consultar CLABE
      if (dcAccountId) {
        await new Promise(r => setTimeout(r, 2000));
        const resAccount = await dynamicore.getAccount(dcAccountId);
        // Extraer cuenta del mensaje o del objeto raíz
        const accountData = resAccount.message?.data?.[0] || resAccount;
        clabe = accountData.properties?.clabe;

        // Guardar en DB
        await pool.query(
          'UPDATE client_history SET wallet_client_id = ?, wallet_account_id = ?, clabe = ? WHERE upya_id = ? AND tenant_id = ?',
          [dcClientId, dcAccountId, clabe || null, clientId, tenantId]
        );
        
        console.log(`>>> [AUTO-STP] Wallet finalizada para ${clientId}. CLABE: ${clabe || 'PENDIENTE'}`);
      }
    }

    // 2. Si ya tenemos CLABE y se especificó un monto, crear solicitud de pago en Conekta
    if (clabe && amount) {
      console.log(`>>> [CONEKTA] Creando solicitud SPEI para ${clientData.name} por $${amount}`);
      const speiRes = await dynamicore.createConektaSpeiPayment({
        amount: amount,
        description: `Pago Recurrente Bantos - ${clientData.name}`,
        customerName: clientData.name,
        customerEmail: clientData.email,
        customerPhone: null // El servicio pondrá uno genérico
      });
      console.log(`>>> [CONEKTA] Solicitud SPEI creada exitosamente:`, speiRes.id || speiRes.message);
    }

  } catch (e) {
    console.error(`[AUTO-GATEWAY Error] para cliente ${clientId}:`, e.response?.data || e.message);
  }
}

dotenv.config();


const app = express();
const PORT = Number(process.env.PORT) || 4000;

// ── Seguridad: Helmet ─────────────────────────────────────────────────────────
// Agrega cabeceras HTTP de seguridad al API (segunda línea de defensa tras Nginx)
app.use(helmet({
  // CSP desactivado aquí — lo gestiona Nginx para el frontend
  // El API solo sirve JSON, no HTML, por lo que no necesita CSP complejo
  contentSecurityPolicy: false,
  // HSTS también lo gestiona Nginx, evitamos duplicarlo
  hsts: false,
}));

// ── Seguridad: Rate Limiting ──────────────────────────────────────────────────
// Límite general: 200 peticiones cada 15 minutos por IP
const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 200,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { success: false, message: 'Demasiadas peticiones. Intenta de nuevo en 15 minutos.' },
});
// ⚠️  Rate limiting desactivado temporalmente durante QA — re-habilitar en producción
// app.use(generalLimiter);

// Límite estricto para el endpoint de autenticación: 10 intentos cada 15 minutos por IP
// Mitiga ataques de fuerza bruta sobre el login
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { success: false, message: 'Demasiados intentos de acceso. Espera 15 minutos antes de intentarlo de nuevo.' },
  skipSuccessfulRequests: true, // No penaliza logins exitosos
});
// ─────────────────────────────────────────────────────────────────────────────

// Orígenes permitidos - se acepta tanto admin.bantos.cloud como bantos.cloud
const allowedOrigins = [
  'https://bantos.cloud',
  'https://lms.bantos.cloud',
  'https://admin.bantos.cloud',
  'https://insight.bantos.cloud',
  'https://payment.bantos.cloud',
  'http://localhost:5173',
  'http://localhost:5174',
  'http://localhost:3000',
];

app.use(cors({
  origin: (origin, callback) => {
    // Permitir requests sin origin (ej. curl, Postman, mobile apps)
    if (!origin) return callback(null, true);
    if (allowedOrigins.includes(origin)) return callback(null, true);
    callback(new Error(`CORS bloqueado para el origen: ${origin}`));
  },
  credentials: true,
}));

app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

// --- AUDITORÍA AUTOMÁTICA DE OPERACIONES ---
// Registra en operation_logs toda operación de escritura exitosa del backoffice,
// con un detalle legible de la operación realizada.
const AUDIT_SKIP = [/\/auth$/, /\/login/, /\/sync/, /\/audit/, /\/support/, /\/ai\b/, /\/chat/, /\/batch-import/];
const AUDIT_SENSITIVE = ['password', 'pass', 'api_secret', 'secret', 'token', 'signature', 'pdf', 'file', 'image', 'logo', 'photo', 'base64', 'apikey', 'api_key'];
const AUDIT_META = ['storeId', 'role', 'actorUsername', 'tenantId', 'tenant_id'];
const AUDIT_ENTITIES = {
  users: 'usuario', clients: 'cliente', contracts: 'contrato', payments: 'pago', products: 'producto',
  'payment-plans': 'plan de pago', 'org-structure': 'nodo organizacional', inventory: 'inventario',
  transfers: 'transferencia', sales: 'venta', 'api-keys': 'API key', settings: 'configuración',
  'trustonic-devices': 'dispositivo Trustonic', trustonic: 'dispositivo Trustonic', terms: 'términos y condiciones',
  'data-collections': 'formulario', actions: 'acción'
};
const AUDIT_VERB = { POST: ['CREATE', 'Creó'], PUT: ['UPDATE', 'Actualizó'], PATCH: ['UPDATE', 'Actualizó'], DELETE: ['DELETE', 'Eliminó'] };

function sanitizeAuditBody(body) {
  if (!body || typeof body !== 'object') return {};
  const out = {};
  for (const [k, v] of Object.entries(body)) {
    if (AUDIT_META.includes(k)) continue;
    if (AUDIT_SENSITIVE.some(s => k.toLowerCase().includes(s))) continue;
    if (v === undefined || v === null || v === '') continue;
    if (typeof v === 'string' && v.length > 200) continue;
    if (typeof v === 'object') { try { const s = JSON.stringify(v); if (s.length <= 300) out[k] = v; } catch (_) {} continue; }
    out[k] = v;
  }
  return out;
}

app.use('/api', authenticate);

app.use('/api', (req, res, next) => {
  if (!AUDIT_VERB[req.method]) return next();
  if (req.path.startsWith('/v1/')) return next(); // API pública tiene su propio registro
  if (AUDIT_SKIP.some(r => r.test(req.path))) return next();

  let responseBody;
  const originalJson = res.json.bind(res);
  res.json = (b) => { responseBody = b; return originalJson(b); };

  res.on('finish', async () => {
    try {
      if (res.statusCode >= 400) return;
      if (responseBody && responseBody.success === false) return;
      const body = req.body || {};
      const tenantId = body.tenantId || body.tenant_id || req.query.tenantId || null;
      if (!tenantId) return;

      const segments = req.path.split('/').filter(Boolean).filter(s => s !== 'backoffice');
      const resourceKey = segments[0] || 'recurso';
      const action = segments.length > 2 ? segments[segments.length - 1] : null; // ej. /devices/:id/lock
      const entity = AUDIT_ENTITIES[resourceKey] || resourceKey.replace(/-/g, ' ');
      const [verbCode, verbText] = AUDIT_VERB[req.method];
      const pathId = segments.length > 1 ? segments[1] : null;
      const resourceId = responseBody?.id || responseBody?.insertId || pathId || body.id || body.upya_id || null;

      const processType = `${resourceKey.replace(/-/g, '_').toUpperCase()}_${action && !/^\d+$/.test(action) ? action.replace(/-/g, '_').toUpperCase() : verbCode}`;

      const clean = sanitizeAuditBody(body);
      const label = clean.contact_name || clean.name || clean.username || clean.full_name || clean.imei || clean.email || null;
      let summary = action && !/^\d+$/.test(action)
        ? `Ejecutó "${action}" sobre ${entity}${resourceId ? ` #${resourceId}` : ''}`
        : `${verbText} ${entity}${label ? ` "${label}"` : ''}${resourceId ? ` (ID ${resourceId})` : ''}`;
      const fields = {};
      Object.entries(clean).filter(([k]) => k !== 'id').slice(0, 10).forEach(([k, v]) => { fields[k] = v; });
      const detail = JSON.stringify({ summary, method: req.method, endpoint: req.originalUrl.split('?')[0], fields });

      const actor = req.get('X-Actor-Username') || body.actorUsername || null;
      let userId = null;
      if (actor) {
        const [u] = await pool.query('SELECT id FROM users WHERE username = ? LIMIT 1', [actor]);
        if (u.length) userId = u[0].id;
      }
      await pool.query(
        'INSERT INTO operation_logs (user_id, tenant_id, process_type, process_id, detail, status) VALUES (?, ?, ?, ?, ?, ?)',
        [userId, tenantId, processType, String(resourceId || label || '-').slice(0, 100), detail, 'SUCCESS']
      );
    } catch (e) { console.error('Audit middleware error:', e.message); }
  });
  next();
});

app.use('/api', apiV1Router);





// Servir archivos firmados estáticamente e inicializar directorios
const SIGNED_DIR = path.join(process.cwd(), 'signed');
const UPLOADS_DIR = path.join(process.cwd(), 'uploads');
if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR);
if (!fs.existsSync(SIGNED_DIR)) fs.mkdirSync(SIGNED_DIR);
app.use('/signed-contracts', express.static(SIGNED_DIR));


const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOADS_DIR),
  filename: (req, file, cb) => cb(null, `${Date.now()}-${file.originalname}`)
});
const upload = multer({ storage });

app.use('/api/uploads', express.static(UPLOADS_DIR));
app.use('/api/backoffice', buildDocumentsModule({ pool, upload, signedDir: SIGNED_DIR }));
app.use('/api/sync', buildSyncModule({ pool }));


// --- HELPERS DE SCOPING ---
// --- ENDPOINTS DE CONSULTA ---

const operationsModule = buildOperationsModule({ pool, scopeFilter: (...a) => getScopeFilter(...a), wallet: { ensure: (id, tenantId) => ensureClientWallet(id, tenantId) } });

// Trustonic: claves por tenant (Sistema > Integración), enrolamiento (solo admin), dispositivos y acciones.
// Las rutas de claves deben ir antes del router genérico de settings.
const trustonicModule = buildTrustonicModule({ pool, api: trustonicApi,
  keys: { get: getTenantTrustonicKey, verify: verifyTrustonicKey, save: saveTenantTrustonicKey, delete: deleteTenantTrustonicKey } });
app.use('/api/backoffice/settings/trustonic', trustonicModule.keys);
app.use('/api/backoffice/trustonic', trustonicModule.enroll);

app.use('/api/backoffice/settings', buildTenantSettingsModule({ pool }));

app.use('/api/backoffice/payment-plans', buildPaymentPlansModule({ pool }));

// Módulo con arquitectura por capas (ver src/modules/org)
app.use('/api/backoffice/org-structure', buildOrgModule({ pool }));


// --- USER MANAGEMENT (CRUD) ---
// ── MESSAGE TEMPLATES ───────────────────────────────────────────────────────
app.use('/api/backoffice/message-templates', buildMessageTemplatesModule({ pool }));

// ── USERS ────────────────────────────────────────────────────────────────────
// Usuarios: módulo por capas; el hash de contraseñas se inyecta como puerto.
app.use('/api/backoffice/users', buildUsersModule({ pool, hasher: { hash: (p) => bcrypt.hash(p, 10) } }));

// Operación diaria: resumen, acciones/tickets, borradores de venta y bitácora Trustonic.
app.use('/api/backoffice/summary', operationsModule.summary);
app.use('/api/backoffice/actions', operationsModule.actions);
app.use('/api/backoffice/drafts', operationsModule.drafts);
app.use('/api/backoffice/trustonic-logs', operationsModule.trustonicLogs);

// Endpoint público para que el login muestre el selector de tenants (sin datos sensibles)
const tenantsModule = buildTenantsModule({ pool });
app.use('/api/backoffice/tenant-list', tenantsModule.publicRouter);

// Autenticación: módulo por capas (bcrypt y JWT entran como puertos).
app.use('/api', buildAuthModule({ pool, hasher: { compare: (p, h) => bcrypt.compare(p, h), hash: (p) => bcrypt.hash(p, 10) }, tokens: { issueTokens, verifyToken } }));

// Clientes: módulo por capas; la billetera externa (Dynamicore) se inyecta como puerto.
app.use('/api/backoffice/clients', buildClientsModule({ pool, wallet: { ensure: (id, tenantId) => ensureClientWallet(id, tenantId) } }));

// Dispositivos y acciones Trustonic (el proveedor entra por el puerto `gateway`).
app.use('/api/backoffice/trustonic-devices', trustonicModule.devices);
app.use('/api/backoffice/trustonic-actions', trustonicModule.actions);


app.use('/api/backoffice/contracts', buildContractsModule({ pool, rules: {
  scopeFilter: (...a) => getScopeFilter(...a),
  validateImei: (tenantId, imei, opts) => validateContractImei(pool, tenantId, imei, opts),
  applyPlan: (tenantId, id, opts) => applyPlanToContract(pool, tenantId, id, opts),
  refreshNextPayment: (tenantId, id) => refreshContractNextPayment(pool, tenantId, id),
  computeNextPayment, toDateOnly, normalizePlanName,
  ensureWallet: (clientId, tenantId, total) => ensureClientWallet(clientId, tenantId, total)
} }));

// Inventario y transferencias: módulo por capas; la visibilidad por rol se inyecta como puerto.
app.use('/api/backoffice/inventory', buildInventoryModule({ pool, scopeFilter: (...a) => getScopeFilter(...a) }));

// Pagos: módulo por capas; proveedores (Trustonic, Upya, billetera) entran como puertos.
app.use('/api/backoffice/payments', buildPaymentsModule({ pool, rules: {
  scopeFilter: (...a) => getScopeFilter(...a),
  normalizePlanName, paidStatuses: PAID_STATUSES,
  recalcPaid: (tenantId, contractId) => recalcContractPaidValue(pool, tenantId, contractId),
  refreshNextPayment: (tenantId, contractId) => refreshContractNextPayment(pool, tenantId, contractId),
  reloadDevice: (args) => applyTrustonicReloadForPayment(args),
  pushToUpya: (data, tenantId) => pushPaymentToUpya(data, tenantId),
  ensureWallet: (clientId, tenantId, amount) => ensureClientWallet(clientId, tenantId, amount)
} }));

// Helper para pushear pagos en tiempo real a Upya
async function pushPaymentToUpya(paymentData, tenantId) {
  try {
    if (!process.env.UPYA_USER || !process.env.UPYA_PASS) return;
    const upya = new UpyaManageClient(process.env.UPYA_USER, process.env.UPYA_PASS);
    
    // Inyectar header tenantId al cliente de datos y api si es necesario en el entorno Upya
    if (tenantId) {
      upya.dataClient.defaults.headers.common['tenant'] = tenantId;
      upya.apiClient.defaults.headers.common['tenant'] = tenantId;
    }

    const payload = {
      contractReference: paymentData.contract_id,
      clientReference: paymentData.client_id,
      amount: parseFloat(paymentData.amount),
      method: paymentData.method || 'Bantos Data Center',
      date: paymentData.payment_date ? new Date(paymentData.payment_date).toISOString() : new Date().toISOString(),
      agent: paymentData.createdBy || 'Bantos System'
    };

    console.log(`>>> [UPYA PUSH] Enviando pago a Upya para contrato ${payload.contractReference}...`);
    // Se utiliza /data/payments/manual o /data/payments/external dependiendo de Upya
    await upya.payments.manual(payload).catch(e => {
       // Si falla manual, intentamos external como fallback
       return upya.payments.external(payload);
    });
    console.log(`>>> [UPYA PUSH] Pago registrado exitosamente en Upya.`);
  } catch (err) {
    console.error(`[UPYA PUSH ERROR] Fallo al enviar pago a Upya:`, err.response?.data || err.message);
  }
}

// Resuelve IMEI y días de recarga del contrato y aplica Reload en Trustonic. Lanza error si no se puede.
async function applyTrustonicReloadForPayment({ tenantId, contract_id, imei, serialNumber }) {
  let targetImei = imei || serialNumber;
  let freq = null;
  if (contract_id) {
    const [cRows] = await pool.query(
      'SELECT imei, repayment_frequency FROM contract_history WHERE (upya_id = ? OR id = ? OR contract_number = ?) AND tenant_id = ? LIMIT 1',
      [contract_id, contract_id, contract_id, tenantId]
    );
    if (cRows.length > 0) {
      targetImei = targetImei || cRows[0].imei;
      freq = cRows[0].repayment_frequency;
    }
  }
  if (!targetImei) {
    throw new Error(`El contrato ${contract_id} no tiene IMEI registrado (contract_history.imei); no se pudo recargar en Trustonic. Envía el imei en la solicitud o regístralo en el contrato`);
  }
  const days = trustonicApi.frequencyToDays(freq);
  const np = await refreshContractNextPayment(pool, tenantId, contract_id).catch(() => null);
  return trustonicApi.reloadDevice(pool, tenantId, targetImei, days, { targetDate: np?.nextPaymentDate || null });
}

// Finiquito anticipado: módulo por capas; Upya y Trustonic entran como puertos.
app.use('/api/backoffice/contracts', buildSettlementsModule({ pool, rules: {
  paidStatusSql: PAID_STATUS_SQL,
  pushToUpya: (data, tenantId) => pushPaymentToUpya(data, tenantId),
  activateDevice: (tenantId, imei, service) => trustonicApi.activateDevice(pool, tenantId, imei, service)
} }));


// Fabricantes e importación masiva de catálogo: módulo por capas.
const catalogImport = buildCatalogImportModule({ pool });
app.use('/api/backoffice/manufacturers', catalogImport.manufacturers);
app.use('/api/backoffice/models', catalogImport.models);

// Colecciones de datos: módulo por capas. La edición se sincroniza con Upya a través de un puerto.
app.use('/api/backoffice/data-collections', buildDataCollectionsModule({
  pool,
  remote: { update: (tenantId, id, data) => new UpyaManageClient(process.env.UPYA_USER, process.env.UPYA_PASS, tenantId).dataCollections.update(id, data) }
}));

// Importación masiva desde Excel (multi-tenant): debe declararse antes del router de /products.
app.use('/api/backoffice/products/import-batch', catalogImport.importBatch);

// Catálogo de productos: módulo por capas (import-batch se declara arriba y tiene prioridad).
app.use('/api/backoffice/products', buildProductsModule({ pool, scopeFilter: (...a) => getScopeFilter(...a) }));

app.use('/api/backoffice/audit', operationsModule.audit);

// Agente de soporte: módulo por capas.
app.use('/api/support', buildSupportModule({ pool }));

// --- API WEBVIEW PAGOS ---
// --- API WEBVIEW PAGOS --- (módulo webview)
app.use('/api/webview', buildWebviewModule({ pool, gateway: dynamicore, trustonic: trustonicApi, notify: (e) => insightModule.notify(e), responseCodeName: getResponseCodeName }));



// --- API WEBHOOKS ---
// Declarados como módulo por capas más abajo (webhooks).

// --- API SUPER ADMIN (admin.bantos.cloud) ---
app.use('/api/superadmin/tenants', tenantsModule.superadminRouter);

// Administración global de usuarios: módulo por capas (hash de contraseñas como puerto).
app.use('/api/superadmin/users', buildSuperadminUsersModule({ pool, hasher: { hash: (p) => bcrypt.hash(p, 10) } }));

// Licencias e inventario Trustonic global (superadmin): módulo por capas.
const licensesModule = buildLicensesModule({ pool, newKey: () => crypto.randomUUID() });
app.use('/api/superadmin/licenses', licensesModule.licenses);
app.use('/api/superadmin/trustonic-inventory', licensesModule.trustonicInventory);

// Webhooks (Dynamicore y Trustonic) y registro de webhooks en Trustonic: módulo por capas.
const webhooksModule = buildWebhooksModule({
  pool, paidStatusSql: PAID_STATUS_SQL, webhookToken: process.env.TRUSTONIC_WEBHOOK_TOKEN,
  notify: (d) => insightModule.notify(d),
  trustonic: {
    processWebhook: (body) => trustonicApi.processTrustonicWebhook(body),
    registerWebhooks: () => trustonicApi.registerTrustonicWebhook(),
    listWebhooks: () => trustonicApi.listTrustonicWebhooks()
  }
});
app.use('/api/webhooks/dynamicore', webhooksModule.dynamicore);
app.use('/api/webhooks/trustonic', webhooksModule.trustonic);
app.use('/api/superadmin/trustonic-inventory', webhooksModule.admin);

// Bantos Insight (tiempo real, conciliación, dashboard, reportes): módulo por capas.
// Los lectores de archivos y el scraper de Trustonic entran como puertos.
const insightModule = buildInsightModule({
  pool,
  uploadStatement: upload.single('statement'),
  statementReader: {
    readPdfText: async (path) => (await pdfParse(fs.readFileSync(path))).text,
    readCsvRecords: async (path) => csvParse(fs.readFileSync(path, 'utf8'), { columns: true, skip_empty_lines: true, trim: true }),
    cleanup: (path) => fs.unlinkSync(path)
  },
  trustonicSync: { run: async () => (await import('./scripts/trustonicScraper.js')).runTrustonicSync() }
});
app.use('/api/insight', insightModule.router);

app.listen(PORT, async () => {
  console.log(`Bantos Data Center API → puerto ${PORT}`);

  // Crear tabla de idempotencia para clientes del webview de pagos
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS webview_customers (
        id            INT AUTO_INCREMENT PRIMARY KEY,
        customer_id   VARCHAR(255) NOT NULL,
        username      VARCHAR(255) NOT NULL,
        email         VARCHAR(255) NOT NULL,
        first_name    VARCHAR(255),
        last_name     VARCHAR(255),
        phone         VARCHAR(50),
        created_at    DATETIME DEFAULT CURRENT_TIMESTAMP,
        UNIQUE KEY uq_username (username),
        UNIQUE KEY uq_email    (email)
      )
    `);
    console.log('>>> [DB] Tabla webview_customers lista.');
  } catch (e) {
    console.warn('>>> [DB] No se pudo crear tabla webview_customers:', e.message);
  }

  // Crear tabla para drafts
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS sales_drafts (
          id VARCHAR(100) PRIMARY KEY,
          tenant_id VARCHAR(100) NOT NULL,
          created_by_user_id INT,
          org_id INT,
          store_id INT,
          client_name VARCHAR(255),
          device_name VARCHAR(255),
          status VARCHAR(100),
          payload LONGTEXT,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
          FOREIGN KEY (created_by_user_id) REFERENCES users(id) ON DELETE SET NULL,
          INDEX idx_tenant (tenant_id)
      );
    `);
    console.log('>>> [DB] Tabla sales_drafts lista.');
  } catch (e) {
    console.warn('>>> [DB] No se pudo crear tabla sales_drafts:', e.message);
  }
});

