import express from 'express';
import dotenv from 'dotenv';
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
import * as trustonicApi from './services/trustonicApi.js';
import { runAutoLock, scheduleAutoLock } from './services/autoLock.js';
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
import crypto from 'crypto';
import apiV1Router from './routes/apiV1.js';
import { issueTokens, verifyToken } from './auth/tokens.js';
import { authenticate } from './auth/middleware.js';

import { createClientWallet } from './services/clientWallet.js';
import { createPaymentEffects } from './services/paymentEffects.js';
import { createAuditMiddleware } from './shared/http/auditMiddleware.js';
import { applyHttpBasics } from './config/http.js';
import { ensureBootstrapTables } from './config/bootstrapSchema.js';

const require = createRequire(import.meta.url);
const multer = require('multer');
const { parse: csvParse } = require('csv-parse/sync');
const pdfParse = require('pdf-parse');

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT) || 4000;

applyHttpBasics(app);

// Servicios compartidos (puertos hacia pasarela de pagos, Upya y Trustonic).
const clientWallet = createClientWallet({ pool, gateway: dynamicore });
const ensureClientWallet = (...a) => clientWallet.ensure(...a);
const { pushPaymentToUpya, applyTrustonicReloadForPayment } = createPaymentEffects({ pool, trustonicApi, UpyaManageClient, refreshContractNextPayment });

// Autenticación y auditoría automática de operaciones.
app.use('/api', authenticate);
app.use('/api', createAuditMiddleware({ pool }));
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

// Bloqueo automático por mora (Lock en Trustonic si no se registró el pago de la cuota vigente + días de gracia).
// POST /api/backoffice/auto-lock/run?dryRun=1 previsualiza; el job diario (09:00 MX) bloquea de verdad solo si AUTO_LOCK_ACTIVE=1.
const runAutoLockNow = (opts) => runAutoLock(pool, { lockFn: (t, imei, msg) => trustonicApi.lockDevice(pool, t, imei, msg), ...opts });
app.post('/api/backoffice/auto-lock/run', async (req, res) => {
  try {
    const scoped = req.auth && String(req.auth.role).toLowerCase() !== 'superadmin' ? req.auth.tenantId : null;
    const dryRun = String(req.query.dryRun ?? req.body?.dryRun ?? '1') !== '0';
    res.json(await runAutoLockNow({ dryRun, tenantId: scoped || req.query.tenantId || req.body?.tenantId || null }));
  } catch (e) { res.status(500).json({ error: e.message }); }
});
if (process.env.NODE_ENV !== 'test') scheduleAutoLock(() => runAutoLockNow({ dryRun: process.env.AUTO_LOCK_ACTIVE !== '1' }));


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
  await ensureBootstrapTables(pool);
});
