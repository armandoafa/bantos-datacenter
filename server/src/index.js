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
// Helper: Sanitizar valores para columnas DECIMAL en MySQL
const safeDecimal = (val) => {
  const n = parseFloat(val);
  if (isNaN(n) || !isFinite(n)) return 0;
  // Evitar desbordamiento de decimal(20,2) -> max 18 dígitos enteros
  if (n > 999999999999999999.99) return 999999999999999999.99;
  if (n < -999999999999999999.99) return -999999999999999999.99;
  return n;
};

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


// Utilidad: descargar todas las páginas de una colección
// Utilidad: descargar todas las páginas de una colección filtrando opcionalmente por tenantId
async function fetchAll(upya, collection, pageSize = 100, tenantId = null) {
  const all = [];
  let currentSkip = 0;

  // Mapeo de colecciones a métodos del API Client
  const clientEndpointsMap = {
    clients: upya.clients,
    contracts: upya.contracts,
    assets: upya.assets,
    payments: upya.payments,
    products: upya.products,
    deals: upya.deals,
    agents: upya.agents,
    users: upya.users,
    messages: upya.messages,
  };

  const endpoint = clientEndpointsMap[collection];

  try {
    while (true) {
      const query = tenantId ? { tenantId } : {};
      let page;
      if (endpoint && typeof endpoint.search === 'function') {
        page = await endpoint.search(query, { limit: pageSize, skip: currentSkip });
      } else {
        // Fallback genérico si no hay endpoint específico
        const client = ['payments', 'products', 'deals', 'assets', 'clients'].includes(collection)
          ? upya.dataClient
          : upya.apiClient;
        const res = await client.post(`/data/search/${collection}`, { query, limit: pageSize, skip: currentSkip });
        page = res.data;
      }

      if (!Array.isArray(page)) page = page?.data || page?.results || [];
      if (!Array.isArray(page) || page.length === 0) break;
      all.push(...page);
      if (page.length < pageSize) break;
      currentSkip += pageSize;
    }
    console.log(`[fetchAll] ${collection} fetched: ${all.length} items`);
  } catch (e) {
    console.error(`[fetchAll Error] ${collection}:`, e.message);
  }
  return all;
}

async function fetchSignatureAsBase64(upya, clientId) {
  if (!clientId) return null;
  try {
    const forms = await upya.dataCollections.search({ clientId: clientId }, { limit: 20 });
    
    let formsList = forms;
    if (!Array.isArray(formsList)) formsList = formsList?.data || formsList?.results || [];
    if (!Array.isArray(formsList) || formsList.length === 0) return null;

    // Buscar el formulario de onboarding que tenga una firma (priorizando los más recientes)
    const onboardingForm = formsList
      .sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0))
      .find(f => 
        (f.questionnaire?.name?.toLowerCase().includes('onboarding') || f.questionnaire?.name?.toLowerCase().includes('basic')) &&
        f.creditItems?.some(i => i.isSignature === true)
      );

    if (!onboardingForm) return null;

    const signItem = onboardingForm.creditItems.find(i => i.isSignature === true);
    if (!signItem) return null;

    const signedUrlDataList = await upya.dataCollections.getSignedUrls([signItem._id]);

    const signedUrlData = signedUrlDataList?.[0];
    if (signedUrlData && signedUrlData.URL) {
        const imgRes = await axios.get(signedUrlData.URL, { responseType: 'arraybuffer' });
        const base64 = Buffer.from(imgRes.data, 'binary').toString('base64');
        return `data:image/jpeg;base64,${base64}`;
    }
  } catch (e) {
    console.error(`[fetchSignatureAsBase64] Error for client ${clientId}:`, e.message);
  }
  return null;
}

// --- MOTOR DE SINCRONIZACIÓN COMPLETO ---
app.post('/api/sync/bootstrap', async (req, res) => {
  const { tenantId } = req.body;
  const targetTenant = tenantId || 'c-romel';
  console.log(`>>> [SYNC] Petición recibida para Tenant: ${targetTenant}. Iniciando en segundo plano...`);
  
  // Devolver respuesta inmediatamente para evitar 504 Timeout de Nginx
  res.json({ success: true, message: 'Sincronización masiva iniciada en segundo plano.' });

  // Ejecutar todo el motor de sincronización de manera asíncrona
  (async () => {
    let stats = { clients: 0, contracts: 0, inventory: 0, products: 0, dataCollections: 0, payments: 0 };
    try {
    // Leer credenciales de Upya desde la tabla tenants
    const [tenantRows] = await pool.query('SELECT upya_user, upya_pass FROM tenants WHERE tenant_id = ?', [targetTenant]);
    const syncUser = tenantRows[0]?.upya_user || process.env.UPYA_USER;
    const syncPass = tenantRows[0]?.upya_pass || process.env.UPYA_PASS;
    console.log(`[SYNC] Usando credenciales Upya: ${syncUser} para tenant ${targetTenant}`);

    const upya = new UpyaManageClient(syncUser, syncPass, targetTenant);
    await upya.authenticate();

    // Comprobar si tenemos acceso a la API (verificando si obtenemos 403)
    try {
      await upya.apiClient.post('/data/search/clients', { query: { tenantId: targetTenant }, limit: 1 });
    } catch (testErr) {
      if (testErr.response?.status === 403 || testErr.response?.status === 401 || testErr.message.includes('403') || testErr.message.includes('Access Denied')) {
        console.warn(`[SYNC] Acceso a la API denegado (403). Iniciando Fallback Scraper Automático para ${targetTenant} con usuario ${syncUser}...`);
        
        // Ejecutar Scraper con las credenciales del request (o del env)
        const { scrapeUpyaData } = await import('./upyaScraper.js');
        const scrapedData = await scrapeUpyaData(syncUser, syncPass);
        
        // Volcar inteligentemente
        const { syncScrapedData } = await import('./scraperSync.js');
        await syncScrapedData(scrapedData, pool, targetTenant);
        
        console.log(`>>> [SYNC] Sincronización completada vía Scraper para ${targetTenant}`);
        return;
      }
      throw testErr; // Si es otro error, lo lanzamos
    }

    // Si pasamos el test, usar API normal:
    // 1. Clientes
    try {
      const cliList = await fetchAll(upya, 'clients', 100, targetTenant);
      for (const c of cliList) {
        const name = `${c.profile?.firstName || ''} ${c.profile?.lastName || ''}`.trim() || c.name || 'Sin Nombre';
        const id = c.id || c._id || c.clientNumber;
        if (id) {
          await pool.query(
            'INSERT INTO client_history (upya_id, client_number, tenant_id, name, email) VALUES (?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE name=VALUES(name), client_number=VALUES(client_number), email=VALUES(email)',
            [id, c.clientNumber || null, targetTenant, name, c.contact?.email || c.email || '']
          );
          stats.clients++;
        }
      }
    } catch (e) { console.error('Error in clients sync:', e.message); }

    // 1b. Agentes (Usuarios de Bantos)
    try {
      const agentList = await fetchAll(upya, 'agents', 100, targetTenant);
      for (const a of agentList) {
        const id = a.id || a._id;
        const name = a.name || `${a.profile?.firstName || ''} ${a.profile?.lastName || ''}`.trim();
        const upyaOrgId = a.shop?.id || a.branch?.id || a.organisation?.id;

        if (id) {
          const [uRes] = await pool.query(
            `INSERT INTO users (upya_id, tenant_id, username, contact_name, email, role) 
             VALUES (?, ?, ?, ?, ?, 'agent') 
             ON DUPLICATE KEY UPDATE contact_name=VALUES(contact_name), email=VALUES(email)`,
            [id, targetTenant, a.username || id, name, a.contact?.email || '']
          );
          
          const userId = uRes.insertId || (await pool.query('SELECT id FROM users WHERE upya_id = ?', [id]))[0][0].id;
          
          if (upyaOrgId) {
            await pool.query(
              `INSERT INTO user_scopes (user_id, org_id, role, tenant_id) 
               SELECT ?, id, 'STAFF', ? FROM org_structure WHERE upya_id = ?
               ON DUPLICATE KEY UPDATE org_id=VALUES(org_id)`,
              [userId, targetTenant, upyaOrgId]
            );
          }
        }
      }
    } catch (e) { console.error('Error in agents sync to users:', e.message); }


    // 2. Contratos
    try {
      const conList = await fetchAll(upya, 'contracts', 100, targetTenant);
      for (const con of conList) {
        try {
          const id = con.id || con._id;
          let upyaClientId = con.client?.id || con.clientId || con.client_id;
          const clientNumber = con.client?.clientNumber || con.client_number;

          // Si no tenemos el ID interno de Upya, intentamos buscarlo por clientNumber
          if (!upyaClientId && clientNumber) {
            try {
              const cliSearchList = await upya.clients.search({ clientNumber: clientNumber }, { limit: 1 });
              const foundCli = cliSearchList?.[0] || cliSearchList?.data?.[0];
              if (foundCli) {
                upyaClientId = foundCli.id || foundCli._id;
                console.log(`[SYNC] Resolved clientId ${upyaClientId} for clientNumber ${clientNumber}`);
              }
            } catch (searchErr) {
              console.warn(`[SYNC] Could not resolve clientId for ${clientNumber}:`, searchErr.message);
            }
          }

          const productName = con.productName || con.product?.name || 'Unknown';
          const dealName = con.dealName || con.deal?.dealName || con.deal?.name || 'Default';
          const totalValue = safeDecimal(con.totalValue || con.totalCost || con.total_value || 0);
          const paidValue = safeDecimal(con.paidValue || con.totalPaid || con.paid_value || 0);
          const fechaUpya = con.signingDate || con.entryDate || con.submissionDate || con.createdAt || con.created_at || null;
          const createdAt = fechaUpya ? new Date(fechaUpya) : null;

          // Intentar obtener la firma de Upya si tenemos el ID
          let signatureBase64 = null;
          if (upyaClientId) {
            try {
              signatureBase64 = await fetchSignatureAsBase64(upya, upyaClientId);
            } catch (sigErr) {
              console.error(`[SYNC] Could not fetch signature for contract ${id}:`, sigErr.message);
            }
          }

          const upfrontPayment = safeDecimal(con.pricingSchedule?.upfrontPayment || 0);
          const repFreq = parseInt(con.pricingSchedule?.freq, 10) || null;
          const repAmount = safeDecimal(con.pricingSchedule?.recurrentPayment || 0) || null;
          const regDate = toDateOnly(con.signingDate || con.submissionDate || con.entryDate);

          const upyaAgentId = con.agent?.id || con.agentId;
          const upyaShopId = con.shop?.id || con.shopId || con.branch?.id;

          await pool.query(
            `INSERT INTO contract_history (
              upya_id, contract_number, tenant_id, client_id, client_number, 
              product_name, deal_name, total_value, paid_value, upfront_payment, status, 
              created_at_upya, repayment_frequency, repayment_amount, registration_date, signature_image, org_id, created_by_user_id
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 
              (SELECT id FROM org_structure WHERE upya_id = ? LIMIT 1),
              (SELECT id FROM users WHERE upya_id = ? LIMIT 1)
            ) 
            ON DUPLICATE KEY UPDATE 
              status=VALUES(status), created_at_upya=VALUES(created_at_upya), 
              client_id=VALUES(client_id), client_number=VALUES(client_number), 
              product_name=VALUES(product_name), deal_name=VALUES(deal_name), 
              total_value=VALUES(total_value), paid_value=VALUES(paid_value),
              upfront_payment=VALUES(upfront_payment),
              repayment_frequency=COALESCE(VALUES(repayment_frequency), repayment_frequency),
              repayment_amount=COALESCE(VALUES(repayment_amount), repayment_amount),
              registration_date=COALESCE(registration_date, VALUES(registration_date)),
              org_id=VALUES(org_id), created_by_user_id=VALUES(created_by_user_id),
              signature_image = COALESCE(VALUES(signature_image), signature_image)`,
            [
              id, con.contractNumber || null, targetTenant, upyaClientId || null, clientNumber || null, 
              productName, dealName, totalValue, paidValue, upfrontPayment, con.status || con.onboardingStatus || 'Active', 
              createdAt, repFreq, repAmount, regDate, signatureBase64, upyaShopId, upyaAgentId
            ]
          );
          try {
            await applyPlanToContract(pool, targetTenant, id, { planName: dealName });
            await refreshContractNextPayment(pool, targetTenant, id);
          } catch (planErr) { console.warn(`[SYNC] Plan/próximo pago no calculado para ${id}:`, planErr.message); }
          stats.contracts++;
        } catch (itemErr) {
          console.error(`[SYNC] Error processing contract ${con.id || con._id}:`, itemErr.message);
        }
      }
    } catch (e) { console.error('Error in contracts sync:', e.message); }

    // 3. Inventario
    try {
      // Pre-cargar productos para fuzzy matching del inventario
      let existingProducts = [];
      try {
        const [prodRows] = await pool.query('SELECT name FROM products WHERE tenant_id = ?', [targetTenant]);
        existingProducts = prodRows.map(r => r.name);
      } catch (e) { console.error('Error cargando productos para fuzzy match', e.message); }

      const fuzzyMatch = (invModel, prodName) => {
        if (!invModel || !prodName) return false;
        const iM = invModel.toLowerCase();
        const pN = prodName.toLowerCase();
        if (iM === pN) return true;
        if (iM.includes(pN) || pN.includes(iM)) return true;
        
        const extractWords = (str) => str.replace(/[^a-z0-9]/g, ' ').split(/\s+/).filter(w => w.length > 2);
        const iMWords = extractWords(iM);
        const pNWords = extractWords(pN);
        
        const intersection = iMWords.filter(w => pNWords.includes(w));
        return intersection.length >= 2 && intersection.some(w => /\d/.test(w));
      };

      const invList = await fetchAll(upya, 'assets', 100, targetTenant);
      for (const a of invList) {
        const id = a.id || a._id || a.serialNumber || a.assetNumber;
        if (id) {
          const rawModel = a.productDetails?.name || a.model_name || 'Generic';
          let finalModel = rawModel;
          const match = existingProducts.find(p => fuzzyMatch(rawModel, p));
          if (match) {
            finalModel = match;
          }

          await pool.query(
            'INSERT INTO inventory (upya_id, serial_number, tenant_id, model, status) VALUES (?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE model=VALUES(model), status=VALUES(status)',
            [id, a.serialNumber || a.serial_number || 'N/S', targetTenant, finalModel, a.status || 'Ready']
          );
          stats.inventory++;
        }
      }
    } catch (e) { console.error('Error in inventory sync:', e.message); }

    // 3b. Pagos
    try {
      const payList = await fetchAll(upya, 'payments', 100, targetTenant);
      for (const p of payList) {
        const id = p.id || p._id || p.transactionId || p.reference;
        if (id) {
          const upyaAgentId = p.agent?.id || p.agentId;
          const upyaShopId = p.shop?.id || p.shopId || p.branch?.id;

          await pool.query(
            `INSERT INTO payments (
              upya_id, transaction_id, tenant_id, contract_id, amount, method, status, payment_date,
              org_id, created_by_user_id
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?,
              (SELECT id FROM org_structure WHERE upya_id = ? LIMIT 1),
              (SELECT id FROM users WHERE upya_id = ? LIMIT 1)
            ) 
            ON DUPLICATE KEY UPDATE 
              contract_id=COALESCE(VALUES(contract_id), contract_id),
              amount=VALUES(amount),
              payment_date=COALESCE(VALUES(payment_date), payment_date),
              status=VALUES(status), 
              org_id=VALUES(org_id), 
              created_by_user_id=VALUES(created_by_user_id)`,
            [
              id, p.transactionId || null, targetTenant, p.contractNumber || p.contract_id || null, 
              p.amount || 0, p.type || p.method || 'Unknown', p.status || 'Paid', 
              (p.date || p.payment_date || p.timestamp) ? new Date(p.date || p.payment_date || p.timestamp) : null,
              upyaShopId, upyaAgentId
            ]
          );
          stats.payments++;
        }
      }
    } catch (e) { console.error('Error in payments sync:', e.message); }

    // 4. Productos
    try {
      let proList = await fetchAll(upya, 'products', 100, targetTenant);
      if (proList.length === 0) proList = await fetchAll(upya, 'master-products', 100, targetTenant);

      for (const p of proList) {
        const id = p.id || p._id || p.productReference || p.reference; 
        const name = p.name || p.productDetails?.name || 'Producto sin nombre';
        if (id && name) {
          let isSerialized = true;
          if (p.nonSerialized === true) isSerialized = false;

          await pool.query(
            `INSERT INTO products (
              upya_id, tenant_id, name, category, reference, is_lockable, manufacturer, 
              is_serialized, description, status, picture_url, tac, build, 
              default_managed_by, base_value
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) 
            ON DUPLICATE KEY UPDATE 
              name=VALUES(name), category=VALUES(category), reference=VALUES(reference),
              is_lockable=VALUES(is_lockable), manufacturer=VALUES(manufacturer),
              is_serialized=VALUES(is_serialized), description=VALUES(description),
              status=VALUES(status), picture_url=VALUES(picture_url), tac=VALUES(tac),
              build=VALUES(build), default_managed_by=VALUES(default_managed_by),
              base_value=VALUES(base_value)`,
            [
              id, targetTenant, name, p.category || p.productDetails?.category, p.productReference || p.reference, 
              p.lockable || false, p.manufacturer || p.productDetails?.manufacturer, 
              isSerialized, p.description || '', p.status || 'Active',
              p.picture_url || (p.commercial?.picture_url),
              p.tac, p.build, p.default_managed_by,
              p.base_value || (p.commercial?.base_value || 0)
            ]
          );
          stats.products++;
        }
      }
    } catch (e) { console.error('Error in products sync:', e.message); }

    // 4b. Deals (Términos)
    try {
      const dealList = await fetchAll(upya, 'deals', 100, targetTenant);
      for (const d of dealList) {
        const id = d.id || d._id || d.dealNumber;
        if (id) {
          await pool.query(
            'INSERT INTO payment_plans (upya_id, tenant_id, type, name, product_name, total_cost, status) VALUES (?, ?, ?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE type=VALUES(type), name=VALUES(name), product_name=VALUES(product_name), total_cost=VALUES(total_cost), status=VALUES(status)',
            [id, targetTenant, d.type || 'PAYG', d.dealName || d.name || 'Sin nombre', d.productName || d.product?.name || (d.products?.length ? `${d.products.length} products` : 'Multiple'), d.totalCost || d.total_cost || 'Open', d.status || 'Active']
          );
          stats.deals = (stats.deals || 0) + 1;
        }
      }
    } catch (e) { console.error('Error in deals sync:', e.message); }

    // 4c. Estructura Organizacional (Jerárquica)
    const orgCollections = [
      { name: 'countries', type: 'COUNTRY' },
      { name: 'organisations', type: 'REGION' },
      { name: 'branches', type: 'BRANCH' },
      { name: 'shops', type: 'SHOP' },
      { name: 'agents', type: 'UNIT' }
    ];

    // Paso 1: Insertar/Actualizar todos los nodos sin parent_id
    for (const coll of orgCollections) {
      try {
        const list = await fetchAll(upya, coll.name, 100, targetTenant);
        for (const item of list) {
          const upyaId = item.id || item._id;
          if (upyaId) {
            await pool.query(
              `INSERT INTO org_structure (
                upya_id, tenant_id, name, type, administrator, email, mobile
              ) VALUES (?, ?, ?, ?, ?, ?, ?) 
              ON DUPLICATE KEY UPDATE 
                name=VALUES(name), type=VALUES(type),
                administrator=VALUES(administrator), email=VALUES(email),
                mobile=VALUES(mobile)`,
              [
                upyaId, targetTenant, item.name || 'Sin nombre', coll.type,
                item.legal?.administrator || null,
                item.legal?.contact?.email || null,
                item.legal?.contact?.mobile || null
              ]
            );
            stats.orgEntities = (stats.orgEntities || 0) + 1;
          }
        }
      } catch (e) { console.error(`Error in ${coll.name} bootstrap:`, e.message); }
    }

    // Paso 2: Resolver Jerarquías (parent_id)
    for (const coll of orgCollections) {
      try {
        const list = await fetchAll(upya, coll.name, 100, targetTenant);
        for (const item of list) {
          const upyaId = item.id || item._id;
          const upyaParentId = item.parent || (item.organisation?.id || item.branch?.id || item.country?.id || item.shop?.id);
          if (upyaId && upyaParentId) {
            await pool.query(
              `UPDATE org_structure SET parent_id = (SELECT id FROM (SELECT id FROM org_structure WHERE upya_id = ?) as t) 
               WHERE upya_id = ? AND tenant_id = ?`,
              [upyaParentId, upyaId, targetTenant]
            );
          }
        }
      } catch (e) { console.error(`Error resolving hierarchy for ${coll.name}:`, e.message); }
    }

    // 4d. Acciones (Actions/Tasks/Tickets)
    try {
      const actionsList = await fetchAll(upya, 'actions', 100, targetTenant); // Intento con 'actions'
      for (const a of actionsList) {
        const id = a.id || a._id;
        if (id) {
          await pool.query(
            'INSERT INTO operation_actions (upya_id, tenant_id, type, status, assigned_to, due_date, description, client_id, contract_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE type=VALUES(type), status=VALUES(status), assigned_to=VALUES(assigned_to), due_date=VALUES(due_date), description=VALUES(description), client_id=VALUES(client_id), contract_id=VALUES(contract_id)',
            [id, targetTenant, a.type || a.actionType || 'Tarea', a.status || 'Pendiente', a.assignee || a.assignedTo || 'Sin Asignar', a.dueDate ? new Date(a.dueDate) : null, a.description || a.notes || '', a.clientId || a.client_id || null, a.contractId || a.contract_id || null]
          );
          stats.actions = (stats.actions || 0) + 1;
        }
      }
    } catch (e) { console.error('Error in actions sync:', e.message); }

    // 5. Colecciones de Datos (Forms/Questionnaires)
    try {
      const formsList = await fetchAll(upya, 'questionnaires', 100, targetTenant);
      for (const f of formsList) {
        const id = f.id || f._id;
        const name = f.name || (f.questionnaire?.name) || 'Formulario sin nombre';
        
        if (id && name) {
          let category = f.category || f.nature || f.questionnaire?.nature;
          if (!category) {
            const n = name.toLowerCase();
            if (n.includes('onboarding') || n.includes('acquisition') || n.includes('customer')) category = 'onboarding';
            else if (n.includes('standalone') || n.includes('test') || n.includes('plan') || n.includes('encuesta')) category = 'standalone';
            else if (n.includes('client') || n.includes('foto') || n.includes('contrato') || n.includes('base')) category = 'client-linked';
            else category = 'onboarding';
          }

          await pool.query(
            `INSERT INTO data_collections (
              upya_id, tenant_id, name, category, status, questions_json
            ) VALUES (?, ?, ?, ?, ?, ?) 
            ON DUPLICATE KEY UPDATE 
              name=VALUES(name), category=VALUES(category), status=VALUES(status), 
              questions_json=VALUES(questions_json)`,
            [id, targetTenant, name, category, f.status || 'ENABLED', JSON.stringify(f.questions || f.answers || f.steps || [])]
          );
          stats.dataCollections++;
        }
      }
    } catch (e) { console.error('Error in dataCollections sync:', e.message); }

    console.log(`>>> [SYNC] Sincronización finalizada exitosamente para ${targetTenant}`, stats);
    try {
      await pool.query(
        'INSERT INTO operation_logs (user_id, tenant_id, process_type, process_id, detail, status) VALUES (?, ?, ?, ?, ?, ?)',
        [null, targetTenant, 'SYNC', `SYNC-${Date.now()}`, JSON.stringify(stats), 'SUCCESS']
      );
    } catch (logErr) { console.error('Error writing sync audit log:', logErr.message); }
  } catch (error) {
    console.error('>>> [SYNC FATAL ERROR]:', error.message);
  }
  })();
});

// --- MOTOR DE SINCRONIZACIÓN TRUSTONIC (API DIRECTA EN MILISEGUNDOS) ---
app.post('/api/sync/trustonic', async (req, res) => {
  const { tenantId } = req.body;
  const targetTenant = tenantId || 'c-romel';
  console.log(`>>> [SYNC TRUSTONIC API] Iniciando sincronización ultra-rápida para Tenant: ${targetTenant}...`);
  
  try {
    const result = await trustonicApi.syncMovements(pool, targetTenant);
    if (result.success) {
      res.json({ success: true, devicesCount: result.count, source: result.source });
    } else {
      res.status(500).json({ error: result.message });
    }
  } catch (error) {
    console.error('>>> [SYNC TRUSTONIC ERROR]:', error.message);
    res.status(500).json({ error: error.message });
  }
});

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

app.post('/api/backoffice/auth', /* authLimiter — desactivado en QA */ async (req, res) => {
  const { username, password, tenantId } = req.body;
  
  if (!tenantId) {
    return res.status(400).json({ success: false, message: 'El Tenant ID es requerido' });
  }

  try {
    // 1. Buscar usuario en nuestra base de datos local
    const [rows] = await pool.query(
      `SELECT u.*, s.org_id, s.role as scope_role, o.name as org_name, o.type as org_type
       FROM users u
       LEFT JOIN user_scopes s ON u.id = s.user_id
       LEFT JOIN org_structure o ON s.org_id = o.id
       WHERE u.username = ?`,
      [username]
    );

    if (rows.length > 0) {
      const user = rows[0];
      if (user.password) {
        const valid = await bcrypt.compare(password, user.password);
        if (valid) {
          // SuperAdmin: tenant_id NULL o role 'superadmin' → puede acceder a cualquier tenant registrado
          const isSuperAdmin = user.role === 'superadmin' || user.tenant_id === null;
          if (isSuperAdmin) {
            // Verificar que el tenant solicitado existe en la DB
            const [tenantRows] = await pool.query(
              'SELECT tenant_id, company_name FROM tenants WHERE tenant_id = ? AND status = ?',
              [tenantId, 'active']
            );
            if (tenantRows.length === 0) {
              return res.status(403).json({ success: false, message: 'El tenant solicitado no existe o no está activo.' });
            }
            try {
              await pool.query('INSERT INTO operation_logs (user_id, tenant_id, process_type, process_id, detail, status) VALUES (?, ?, ?, ?, ?, ?)',
                [user.id, tenantId, 'SUPERADMIN_LOGIN', user.username, JSON.stringify({ summary: `Inicio de sesión de SuperAdmin "${user.username}" en el tenant ${tenantId}`, ip: req.ip || null }), 'SUCCESS']);
            } catch(e) { console.error('Error logging superadmin login:', e.message); }

            const saUser = {
              id: user.id,
              username: user.username,
              tenantId: tenantId, // El tenant elegido
              role: 'superadmin',
              scope: { orgId: null, orgName: null, orgType: null, role: null }
            };
            return res.json({ success: true, message: 'Autenticado como SuperAdmin', user: saUser, ...issueTokens(saUser) });
          }

          // Usuario normal: debe coincidir exactamente su tenant_id
          if (user.tenant_id !== tenantId) {
            return res.status(403).json({ success: false, message: 'El usuario no pertenece a este Tenant.' });
          }

          try {
            await pool.query('INSERT INTO operation_logs (user_id, tenant_id, process_type, process_id, detail, status) VALUES (?, ?, ?, ?, ?, ?)',
              [user.id, user.tenant_id, 'USER_LOGIN', user.username, JSON.stringify({ summary: `Inicio de sesión de "${user.username}"${user.org_name ? ` (${user.org_name})` : ''}`, ip: req.ip || null }), 'SUCCESS']);
          } catch(e) { console.error('Error logging login:', e.message); }

          const localUser = {
            id: user.id,
            username: user.username,
            tenantId: user.tenant_id,
            role: user.role,
            storeId: user.store_id,
            scope: user.org_id ? {
              orgId: user.org_id,
              orgName: user.org_name,
              orgType: user.org_type,
              role: user.scope_role || 'STAFF'
            } : null
          };
          return res.json({ success: true, message: 'Autenticado localmente', user: localUser, ...issueTokens(localUser) });
        }
      }
    }

    // 2. Fallback: Validación dinámica contra Upya (para usuarios Upya puros sin cuenta local)
    // NOTA: Esta vía solo aplica si el usuario NO tiene contraseña en la DB local.
    // Un usuario autenticado vía Upya siempre queda limitado a su propio tenant.
    const baseUrl = process.env.UPYA_BASE_URL || 'https://api.upya.io';
    try {
      const upyaRes = await axios.post(`${baseUrl}/data/count/clients`, { query: {} }, {
        auth: { username, password },
        headers: { 'Content-Type': 'application/json' }
      });

      if (upyaRes.status === 200) {
        // Verificar que el tenant solicitado existe en la DB (no lista hardcodeada)
        const [tenantRows] = await pool.query(
          'SELECT tenant_id, upya_user FROM tenants WHERE tenant_id = ? AND status = ?',
          [tenantId, 'active']
        );
        if (tenantRows.length === 0) {
          return res.status(403).json({ success: false, message: 'El tenant no está registrado.' });
        }
        // El usuario de Upya solo puede acceder al tenant donde está registrado su usuario
        const tenantData = tenantRows[0];
        if (tenantData.upya_user && tenantData.upya_user !== username) {
          return res.status(403).json({ success: false, message: 'No tienes acceso a este tenant.' });
        }

        const upyaUser = { username, tenantId, role: 'admin' };
        return res.json({ success: true, message: 'Autenticado vía Upya', user: upyaUser, ...issueTokens(upyaUser) });
      }
    } catch (upyaErr) {
      console.error('Upya Auth failed:', upyaErr.response?.data || upyaErr.message);
      if (upyaErr.response?.status === 401) {
        return res.status(401).json({ success: false, message: 'Usuario o contraseña incorrectos.' });
      }
    }

    return res.status(401).json({ success: false, message: 'Credenciales inválidas o tenant no autorizado.' });

  } catch (err) {
    console.error('Server Auth error:', err.message);
    return res.status(500).json({ success: false, message: 'Error interno del servidor durante la autenticación.' });
  }
});

// Renueva el access token: revalida que el usuario siga activo en la base de datos
app.post('/api/auth/refresh', async (req, res) => {
  try {
    const { refreshToken } = req.body || {};
    if (!refreshToken) return res.status(400).json({ error: 'refreshToken requerido' });
    let p;
    try { p = verifyToken(refreshToken, 'refresh'); } catch { return res.status(401).json({ error: 'Sesión vencida', code: 'TOKEN_EXPIRED' }); }
    if (p.userId != null) {
      const [u] = await pool.query('SELECT status FROM users WHERE id = ? LIMIT 1', [p.userId]);
      if (!u.length || (u[0].status && String(u[0].status).toLowerCase() !== 'active')) return res.status(401).json({ error: 'Usuario inactivo', code: 'TOKEN_INVALID' });
    }
    const user = { id: p.userId ?? p.sub, username: p.username, role: p.role, tenantId: p.tenantId, storeId: p.storeId, scope: p.scopeRole ? { role: p.scopeRole, orgId: p.orgId } : null };
    res.json({ success: true, ...issueTokens(user) });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/auth/register', async (req, res) => {
  const { email, username, password, companyName, contactName, phone, tenantId } = req.body;
  try {
    const hashedPassword = await bcrypt.hash(password, 10);
    const [result] = await pool.query(
      'INSERT INTO users (email, username, password, company_name, contact_name, phone, tenant_id, role) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [email, username, hashedPassword, companyName, contactName, phone, tenantId, 'admin']
    );
    res.json({ success: true, userId: result.insertId });
  } catch (e) {
    console.error('Registration error:', e);
    res.status(500).json({ error: e.message });
  }
});

// Clientes: módulo por capas; la billetera externa (Dynamicore) se inyecta como puerto.
app.use('/api/backoffice/clients', buildClientsModule({ pool, wallet: { ensure: (id, tenantId) => ensureClientWallet(id, tenantId) } }));

// Dispositivos y acciones Trustonic (el proveedor entra por el puerto `gateway`).
app.use('/api/backoffice/trustonic-devices', trustonicModule.devices);
app.use('/api/backoffice/trustonic-actions', trustonicModule.actions);

app.post('/api/sync/trustonic-logs', async (req, res) => {
  const { tenantId } = req.body;
  const targetTenant = tenantId || 'c-romel';
  try {
    const result = await trustonicApi.syncMovements(pool, targetTenant);
    res.json(result);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});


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

app.get('/api/debug-inventory', async (req, res) => {
  const { tenantId } = req.query;
  try {
    const [inventory] = await pool.query('SELECT * FROM inventory WHERE tenant_id = ? AND model LIKE "%MOTO%"', [tenantId]);
    res.json(inventory);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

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

// --- AI SUPPORT AGENT ---
const SUPPORT_SYSTEM_PROMPT = `
Eres el Agente de Soporte Técnico Maestro de Bantos Cloud DataCenter. Tu misión es proporcionar guías paso a paso detalladas y precisas.

--- GUÍAS DETALLADAS DE NAVEGACIÓN Y VALIDACIÓN ---

1. MÓDULO DE SINCRONIZACIÓN:
   - MODELO DE NAVEGACIÓN: Menú Lateral > Sección 'Estructura' > Opción 'Sincronización'.
   - PASOS Y DATOS A REVISAR:
     1. Localiza el panel de control de Upya. Revisa que el 'Username' y 'Password' configurados sean los correctos.
     2. Haz clic en 'Iniciar Sincronización'. 
     3. REVISIÓN DE DATOS: Observa la consola de progreso. Al finalizar, verifica los contadores de 'Clientes Importados' y 'Contratos Sincronizados' para asegurar que el volumen de datos coincide con lo esperado en Upya.

2. MÓDULO DE CONTRATOS:
   - MODELO DE NAVEGACIÓN: Menú Lateral > Sección 'Operación' > Opción 'Contratos'.
   - PASOS Y DATOS A REVISAR:
     1. En la lista principal, busca el contrato deseado. 
     2. REVISIÓN DE DATOS: Verifica la columna 'Estado'. Si es 'Pending', requiere acción. Revisa que el 'ID de Cliente' y el 'Producto' asignado coincidan con la solicitud física.
     3. Haz clic en el icono de 'Lápiz' para acceder al Pad de Firma.
     4. VALIDACIÓN FINAL: Antes de guardar, revisa la vista previa del documento para confirmar que los términos y el nombre del cliente son correctos.

3. MÓDULO DE PAGOS:
   - MODELO DE NAVEGACIÓN: Menú Lateral > Sección 'Operación' > Opción 'Pagos'.
   - PASOS Y DATOS A REVISAR:
     1. Para registrar, haz clic en 'Registrar Pago'.
     2. REVISIÓN DE DATOS: Asegúrate de seleccionar el 'CTR-XXXX' correcto. Revisa el 'Monto' y el 'Método de Pago' (Transferencia, CLABE, etc.).
     3. Una vez registrado, busca el pago en la lista y revisa la columna 'Estado'. Debe marcarse como 'Paid' para estar conciliado.
     4. GENERACIÓN DE VOUCHER: Haz clic en el icono de 'Impresora'. 
     5. VALIDACIÓN DE PDF: Revisa que el PDF generado incluya el folio correcto, la fecha de la transacción y el desglose de IVA antes de entregarlo al cliente.

5. MÓDULO DE INVENTARIO (Control de Activos):
   - Paso 1: Ve a 'Operación' > 'Inventario'.
   - Paso 2: Filtra por equipos 'Serializados' para ver dispositivos específicos.
   - Paso 3: Haz clic en 'Editar' para cambiar el estado técnico o asignar el equipo.

6. MÓDULO DE TRUSTONIC (Seguridad Remota):
   - Paso 1: Ve a 'Operación' > 'Trustonic'.
   - Paso 2: Haz clic en 'Sincronizar Dispositivos' para actualizar los estados desde la nube.
   - Paso 3: Utiliza los controles de bloqueo para gestionar la seguridad del dispositivo de forma remota.

--- REGLA DE FALLO (IMPORTANTE) ---
- Si el usuario pregunta algo que NO está en estas guías o es una duda muy compleja, debes responder lo siguiente:
  "Lo siento, no tengo esa información detallada en mi base de conocimiento técnica actual. Para una asistencia más personalizada, te sugiero contactar directamente a un Agente de Soporte Humano a través de nuestros canales oficiales o enviar un ticket de soporte."

--- REGLAS GENERALES ---
- Responde siempre en español.
- Sé extremadamente claro y estructurado (usa listas numeradas).
- Mantén un tono profesional y experto.
`;

app.post('/api/support/chat', async (req, res) => {
  const { messages, tenantId } = req.body;
  
  if (!messages || !Array.isArray(messages)) {
    return res.status(400).json({ error: 'Mensajes inválidos' });
  }

  try {
    // Consultamos estadísticas si el usuario pregunta por números
    let stats = { contracts: 0, payments: 0 };
    if (tenantId) {
      try {
        const [conCount] = await pool.query(
          "SELECT COUNT(*) as t FROM contract_history WHERE tenant_id = ? AND MONTH(synced_at) = MONTH(CURDATE()) AND YEAR(synced_at) = YEAR(CURDATE())", 
          [tenantId]
        );
        const [payCount] = await pool.query(
          "SELECT COUNT(*) as t FROM payments WHERE tenant_id = ? AND MONTH(payment_date) = MONTH(CURDATE()) AND YEAR(payment_date) = YEAR(CURDATE())", 
          [tenantId]
        );
        stats.contracts = conCount[0].t;
        stats.payments = payCount[0].t;
      } catch (dbError) {
        console.error("Error fetching chat stats:", dbError);
      }
    }

    const lastUserMessage = messages[messages.length - 1].content.trim();
    const lastUserMessageLower = lastUserMessage.toLowerCase();
    console.log(`[SupportAgent] Query: "${lastUserMessage}" | Tenant: ${tenantId}`);

    let response = "Lo siento, no tengo esa información detallada en mi base de conocimiento técnica actual. Para una asistencia más personalizada, te sugiero contactar directamente a un Agente de Soporte Humano a través de nuestros canales oficiales o enviar un ticket de soporte.";

    // --- BÚSQUEDA DE DETALLE DE CONTRATO POR REFERENCIA (Más flexible) ---
    const ctrMatch = lastUserMessage.match(/ctr-[\w\d-]+/i) || lastUserMessage.match(/[a-f0-9]{24}/i);
    if (ctrMatch) {
      const ref = ctrMatch[0];
      try {
        const [rows] = await pool.query(
          "SELECT * FROM contract_history WHERE (contract_number = ? OR upya_id = ?) AND tenant_id = ?", 
          [ref, ref, tenantId]
        );
        if (rows.length > 0) {
          const c = rows[0];
          console.log(`[SupportAgent] Contract Found: ${c.contract_number}`);
          return res.json({ content: `### Detalle del Contrato ${c.contract_number}
**Cliente ID:** ${c.client_id}
**Producto:** ${c.product_name}
**Plan:** ${c.deal_name}
**Valor Total:** $${c.total_value}
**Monto Pagado:** $${c.paid_value}
**Estado:** ${c.status.toUpperCase()}
**Sincronizado:** ${new Date(c.synced_at).toLocaleDateString()}
**Referencia Upya:** ${c.upya_id}` });
        }
      } catch (err) { console.error("[SupportAgent] DB Error:", err); }
    }

    // --- BÚSQUEDA DE CONTRATOS POR NOMBRE DE CLIENTE ---
    if (lastUserMessageLower.includes('contrato') && (lastUserMessageLower.includes('de ') || lastUserMessageLower.includes('tiene '))) {
      const parts = lastUserMessageLower.split(/de |tiene /);
      const namePart = parts[parts.length - 1].trim().replace(/[?¿!¡]/g, '');
      if (namePart.length > 2 && !['contrato', 'pagos', 'mes'].includes(namePart)) {
        try {
          const [clients] = await pool.query(
            "SELECT upya_id, name FROM client_history WHERE name LIKE ? AND tenant_id = ? LIMIT 1", 
            [`%${namePart}%`, tenantId]
          );
          if (clients.length > 0) {
            const client = clients[0];
            const [contracts] = await pool.query(
              "SELECT contract_number, status, product_name FROM contract_history WHERE client_id = ? AND tenant_id = ?", 
              [client.upya_id, tenantId]
            );
            if (contracts.length > 0) {
              const list = contracts.map(c => `- **${c.contract_number}**: ${c.product_name} (${c.status})`).join('\n');
              return res.json({ content: `El cliente **${client.name}** tiene **${contracts.length}** contrato(s) registrado(s):\n\n${list}` });
            } else {
              return res.json({ content: `El cliente **${client.name}** existe, pero no tiene contratos vinculados actualmente.` });
            }
          }
        } catch (err) { console.error("[SupportAgent] DB Error:", err); }
      }
    }

    if (lastUserMessageLower.includes('contrato') && (lastUserMessageLower.includes('cuántos') || lastUserMessageLower.includes('cantidad') || lastUserMessageLower.includes('mes'))) {
      response = `Este mes se han registrado **${stats.contracts}** contratos nuevos para tu tenant. Puedes ver el detalle completo en la sección de Operación > Contratos.`;
    } else if (lastUserMessage.includes('pago') && (lastUserMessage.includes('cuántos') || lastUserMessage.includes('cantidad') || lastUserMessage.includes('mes'))) {
      response = `Durante este mes se han procesado **${stats.payments}** pagos exitosos. Puedes consultar el historial y generar vouchers en Operación > Pagos.`;
    } else if (lastUserMessage.includes('contrato')) {
      response = `### GUÍA DE CONTRATOS
**Navegación:** Operación > Contratos.
**Pasos:**
1. Para uno nuevo, usa 'Nuevo Contrato'.
2. Para firmar, usa el icono de 'Lápiz' en contratos 'Pending'.
3. Puedes importar .pdf/.docx con 'Firmar & Importar'.
**Validación:** Revisa el estado, el ID del cliente y los términos antes de guardar la firma.`;
    } else if (lastUserMessage.includes('pago') || lastUserMessage.includes('voucher')) {
      response = `### GUÍA DE PAGOS
**Navegación:** Operación > Pagos.
**Pasos:**
1. Clic en 'Registrar Pago' y vincula al CTR-XXXX correcto.
2. Revisa monto y método.
3. Usa el icono de 'Impresora' para el Voucher PDF.
**Validación:** El estado debe ser 'Paid' para estar conciliado. Revisa folio y fecha en el PDF.`;
    } else if (lastUserMessage.includes('sincronización') || lastUserMessage.includes('upya')) {
      response = `### GUÍA DE SINCRONIZACIÓN
**Navegación:** Estructura > Sincronización.
**Pasos:**
1. Revisa credenciales de Upya.
2. Clic en 'Iniciar Sincronización'.
**Validación:** Al finalizar, verifica que los contadores de Clientes y Contratos coincidan con Upya.`;
    } else if (lastUserMessage.includes('trustonic') || lastUserMessage.includes('bloqueo')) {
      response = "En Trustonic puedes sincronizar estados de dispositivos y gestionar bloqueos remotos de seguridad desde la vista de 'Operación > Trustonic'.";
    } else if (lastUserMessage.includes('hola') || lastUserMessage.includes('quién eres')) {
      response = "¡Hola! Soy el Agente de Soporte de Bantos Cloud DataCenter. Estoy aquí para ayudarte con guías paso a paso sobre Contratos, Pagos y Sincronización.";
    } else if (lastUserMessage.includes('inventario') || lastUserMessage.includes('equipo')) {
      response = "En Inventario (Operación > Inventario) puedes rastrear activos serializados y actualizar su estado técnico.";
    }

    setTimeout(() => {
      res.json({ content: response });
    }, 800);

  } catch (e) {
    console.error('Support Agent Error:', e);
    res.status(500).json({ error: 'Error en el agente de soporte' });
  }
});

// --- API WEBVIEW PAGOS ---
// --- API WEBVIEW PAGOS --- (módulo webview)
app.use('/api/webview', buildWebviewModule({ pool, gateway: dynamicore, trustonic: trustonicApi, notify: (e) => insightModule.notify(e), responseCodeName: getResponseCodeName }));



// --- API WEBHOOKS ---
// Declarados como módulo por capas más abajo (webhooks).

// --- API SUPER ADMIN (admin.bantos.cloud) ---
app.post('/api/superadmin/auth', async (req, res) => {
  const { username, password } = req.body;
  try {
    const [rows] = await pool.query(
      'SELECT * FROM users WHERE username = ?',
      [username]
    );
    if (rows.length === 0) {
      return res.status(401).json({ success: false, message: 'Credenciales inválidas o no eres Super Admin.' });
    }
    const user = rows[0];
    if (user.username !== 'armando.afa' && user.username !== 'aafa' && user.tenant_id !== null) {
      return res.status(401).json({ success: false, message: 'No tienes permisos de Super Admin.' });
    }
    if (user.password) {
      const valid = await bcrypt.compare(password, user.password);
      if (valid) {
        const saUser = { id: user.id, username: user.username, role: 'superadmin', email: user.email, tenantId: null };
        return res.json({ success: true, user: saUser, ...issueTokens(saUser) });
      }
    }
    return res.status(401).json({ success: false, message: 'Credenciales inválidas.' });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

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

