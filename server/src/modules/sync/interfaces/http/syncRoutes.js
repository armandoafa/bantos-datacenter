// Sincronización de datos externos (Upya y Trustonic) hacia la base local.
// Puertos: `pool`. Los proveedores se consumen desde sus clientes de infraestructura.
import express from 'express';
import axios from 'axios';
import UpyaManageClient from '../../../../../modules/upya-api-client/src/index.js';
import * as trustonicApi from '../../../../services/trustonicApi.js';
import { scrapeTrustonic } from '../../../../services/trustonic.js';
import { safeDecimal } from '../../../../shared/db/safeDecimal.js';
import { applyPlanToContract, refreshContractNextPayment, toDateOnly } from '../../../../services/nextPayment.js';

export const createSyncRouter = ({ pool }) => {
  const router = express.Router();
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
  router.post('/bootstrap', async (req, res) => {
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
  router.post('/trustonic', async (req, res) => {
    const { tenantId } = req.body;
    const targetTenant = tenantId || 'c-romel';
    console.log(`>>> [SYNC TRUSTONIC API] Iniciando sincronización ultra-rápida para Tenant: ${targetTenant}...`);
    
    try {
      const result = await trustonicApi.syncMovements(pool, targetTenant);
      if (result.success) {
        res.json({ success: true, devicesCount: result.count, inserted: result.inserted || 0, source: result.source });
      } else {
        res.status(500).json({ error: result.message });
      }
    } catch (error) {
      console.error('>>> [SYNC TRUSTONIC ERROR]:', error.message);
      res.status(500).json({ error: error.message });
    }
  });

  router.post('/trustonic-logs', async (req, res) => {
    const { tenantId } = req.body;
    const targetTenant = tenantId || 'c-romel';
    try {
      const result = await trustonicApi.syncMovements(pool, targetTenant);
      res.json(result);
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  return router;
};
