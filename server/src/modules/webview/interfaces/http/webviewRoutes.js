// Rutas públicas del WebView de pagos con tarjeta (DynamiCardPay).
// Puertos: `gateway` {createCardPayCustomer, assignCardToCustomer, directCharge, recurringCharge},
// `trustonic` {validateDevice}, `notify` (tiempo real a Insight), `responseCodeName`.
import express from 'express';

export const createWebviewRouter = ({ pool, gateway, trustonic, notify, responseCodeName }) => {
  const router = express.Router();
  const getResponseCodeName = responseCodeName;
router.post('/validate-device', async (req, res) => {
  const { imei, curp, password } = req.body;
  if (!imei) {
    return res.status(400).json({ success: false, message: 'El IMEI o Celular es requerido.' });
  }

  if (!password || password.trim() !== 'pruebaiframe2507#') {
    return res.status(401).json({ success: false, message: 'Contraseña de acceso al entorno de prueba incorrecta.' });
  }

  try {
    const result = await trustonic.validateDevice(imei.trim());
    if (!result.success) {
      return res.json({ success: false, message: result.message });
    }

    // Si el dispositivo existe en Trustonic, simulamos la respuesta de la deuda de ese cliente.
    // (Por ahora no validamos CURP contra la BD local, devolvemos un mock de deuda para que fluya)
    return res.json({
      success: true,
      data: {
        device: result.device,
        contract_id: 'CTR-WEBVIEW-01',
        amount: 0.00,
        client_id: 'CLI-001'
      }
    });

  } catch (e) {
    console.error('Webview Validation Error:', e);
    return res.status(500).json({ success: false, message: 'Error interno de validación' });
  }
});

// --- PASO 1 DE 4: Registrar cliente en DynamiCardPay ---
// Crea el cliente en Dynamicore y guarda el customer_id (message.id) localmente.
// Con idempotencia: si el mismo username o email ya fue registrado, devuelve el ID existente.
router.post('/card-payments/create-customer', async (req, res) => {
  if (req.body.source !== 'datacenter') {
    return res.status(400).json({ 
      success: false, 
      message: 'El proceso de pago se encuentra en construcción. Por favor, intenta más tarde.' 
    });
  }
  const {
    first_name, last_name, address_one, city, state,
    zipcode, email, country, date_of_birth, last4ssn, phone, username, is_recurrent
  } = req.body;

  console.log('\n═══════════════════════════════════════════════════');
  console.log('🟦 [WEBVIEW PASO 1] POST /card-payments/create-customer');
  console.log('  ➡️  REQ body:', JSON.stringify({
    first_name, last_name, email, phone, username,
    address_one, city, state, zipcode, country, date_of_birth,
    last4ssn: last4ssn ? '****' : undefined, is_recurrent
  }, null, 2));

  if (!first_name || !last_name || !email || !phone || !username) {
    const errBody = { success: false, message: 'Campos requeridos: first_name, last_name, email, phone, username' };
    console.log('  ❌ ERR validación:', JSON.stringify(errBody));
    return res.status(400).json(errBody);
  }

  try {
    // Idempotencia: verificar si el cliente ya existe localmente
    const [existing] = await pool.query(
      'SELECT customer_id FROM webview_customers WHERE username = ? OR email = ? LIMIT 1',
      [username, email]
    );

    if (existing.length > 0) {
      const customerId = existing[0].customer_id;
      const cached = { success: true, customer_id: customerId, from_cache: true };
      console.log('  💾 CACHE HIT — cliente ya registrado');
      console.log('  ⬅️  RES:', JSON.stringify(cached));
      console.log('═══════════════════════════════════════════════════\n');
      return res.json(cached);
    }

    // Llamar al Paso 1 de la guía: POST /customer/create
    console.log(`  🌐 Llamando Dynamicore POST /customer/create para: ${email}`);
    const result = await gateway.createCardPayCustomer({
      first_name, last_name, address_one, city, state,
      zipcode, email, country, date_of_birth, last4ssn, phone, username
    }, is_recurrent);
    console.log('  ⬅️  Dynamicore RAW response:', JSON.stringify(result, null, 2));

    const customerId = result?.message?.id;
    if (!customerId) {
      throw new Error('Dynamicore no devolvió un customer_id válido en message.id');
    }

    // Persistir localmente para idempotencia futura
    try {
      await pool.query(
        `INSERT INTO webview_customers
           (customer_id, username, email, first_name, last_name, phone)
         VALUES (?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE customer_id = VALUES(customer_id)`,
        [customerId, username, email, first_name, last_name, phone]
      );
      console.log('  💾 Cliente persistido en BD local.');
    } catch (dbErr) {
      console.warn('  ⚠️  No se pudo persistir en BD local:', dbErr.message);
    }

    const resBody = { success: true, customer_id: customerId, from_cache: false };
    console.log('  ⬅️  RES:', JSON.stringify(resBody));
    console.log('═══════════════════════════════════════════════════\n');
    return res.json(resBody);

  } catch (error) {
    const errDetail = error.response?.data || error.message;
    console.error('  ❌ ERR Dynamicore:', JSON.stringify(errDetail, null, 2));
    console.log('═══════════════════════════════════════════════════\n');
    return res.status(400).json({
      success: false,
      error: error.response?.data?.message || 'Error al registrar el cliente en Dynamicore'
    });
  }
});

router.post('/card-payments/assign-card', async (req, res) => {
  if (req.body.source !== 'datacenter') {
    return res.status(400).json({ 
      success: false, 
      error: 'El proceso de pago se encuentra en construcción. Por favor, intenta más tarde.' 
    });
  }
  const { customer_id, token_id, is_recurrent } = req.body;

  console.log('\n═══════════════════════════════════════════════════');
  console.log('🟩 [WEBVIEW PASO 3] POST /card-payments/assign-card');
  console.log('  ➡️  REQ body:', JSON.stringify({ customer_id, token_id, is_recurrent }, null, 2));

  try {
    let result;
    try {
      result = await gateway.assignCardToCustomer(customer_id, token_id, is_recurrent);
    } catch (assignErr) {
      const assignErrStr = JSON.stringify(assignErr.response?.data || assignErr.message);
      // Si el cliente no existe en Dynamicore (p. ej. "Customer Not Found" debido a caché local desactualizado o entorno de sandbox limpiado)
      if (assignErrStr.includes('Customer Not Found')) {
        console.log(`  ⚠️ Customer Not Found en Dynamicore para ID ${customer_id}. Buscando datos locales para re-crear cliente...`);
        const [custRows] = await pool.query(
          'SELECT username, email, first_name, last_name, phone FROM webview_customers WHERE customer_id = ? LIMIT 1',
          [customer_id]
        );
        if (custRows.length > 0) {
          const cust = custRows[0];
          console.log(`  🌐 Re-creando cliente en Dynamicore para email: ${cust.email}...`);
          const newCustRes = await gateway.createCardPayCustomer({
            first_name: cust.first_name,
            last_name: cust.last_name,
            email: cust.email,
            phone: cust.phone,
            username: cust.username,
            country: 'Mexico'
          }, is_recurrent);
          const newCustomerId = newCustRes?.message?.id;
          if (newCustomerId) {
            console.log(`  ✅ Cliente re-creado con nuevo ID: ${newCustomerId}. Actualizando BD local y reintentando assignCard...`);
            await pool.query(
              'UPDATE webview_customers SET customer_id = ? WHERE username = ? OR email = ?',
              [newCustomerId, cust.username, cust.email]
            );
            result = await gateway.assignCardToCustomer(newCustomerId, token_id, is_recurrent);
          } else {
            throw assignErr;
          }
        } else {
          throw assignErr;
        }
      } else {
        throw assignErr;
      }
    }

    console.log('  ⬅️  Dynamicore RAW response:', JSON.stringify(result, null, 2));

    if (result.status === 'error' || result?.data?.status === 'error') {
      const errMsg = result?.message?.display_message || result?.message?.message?.message || result?.message?.message || result?.data?.message?.message || result?.message || 'Error al asignar tarjeta en Dynamicore';
      throw new Error(typeof errMsg === 'string' ? errMsg : JSON.stringify(errMsg));
    }

    const paymentMethodId = result?.message?.id || result?.data?.id || result?.id || token_id;
    const resBody = { success: true, payment_method_id: paymentMethodId, data: result.message || result.data };
    console.log('  ⬅️  RES:', JSON.stringify(resBody));
    console.log('═══════════════════════════════════════════════════\n');
    res.json(resBody);
  } catch (error) {
    const errDetail = error.response?.data || error.message;
    console.error('  ❌ ERR Dynamicore assign-card:', JSON.stringify(errDetail, null, 2));
    console.log('═══════════════════════════════════════════════════\n');

    // Para cobros (recurrentes o no), si la tarjeta ya existe en el cliente ("Payment Method Exists")
    // o falla la asignación pero tenemos token_id válido, usamos el token_id / token como payment_method_id fallback
    const rawErrorStr = JSON.stringify(errDetail);
    if (token_id && (rawErrorStr.includes('Payment Method Exists') || rawErrorStr.includes('Customer Not Found') || !is_recurrent)) {
      console.log(`  ⚠️ Fallback / Tarjeta o Cliente: usando token_id directamente (${token_id})`);
      return res.json({ success: true, payment_method_id: token_id, fallback: true });
    }

    const errorMsg = error.response?.data?.message?.display_message 
      || error.response?.data?.message?.message 
      || error.response?.data?.message 
      || error.response?.data?.error 
      || error.message 
      || 'Error al asignar la tarjeta al cliente';

    res.status(400).json({
      success: false,
      error: typeof errorMsg === 'string' ? errorMsg : JSON.stringify(errorMsg)
    });
  }
});

router.post('/card-payments/transactions', async (req, res) => {
  if (req.body.source !== 'datacenter') {
    return res.status(400).json({ 
      success: false, 
      message: 'El proceso de pago se encuentra en construcción. Por favor, intenta más tarde.' 
    });
  }
  const { customer_id, payment_method, amount, is_recurrent, recurring_frequency, is_settlement, discount_amount, contract_id, customer_name, card_last4, card_exp_date, card_type, issuing_bank } = req.body;

  console.log('\n═══════════════════════════════════════════════════');
  console.log('🟨 [WEBVIEW PASO 4] POST /card-payments/transactions');
  const requestOrigin = req.headers.origin || 'https://lms.bantos.cloud';
  const chargePayload = {
    payment_method,
    customer_id,
    amount: parseFloat(amount),
    sc: 0,
    accept_url: `${requestOrigin}/?3ds=done`,
    cancel_url: `${requestOrigin}/?3ds=cancel`
  };

  if (is_recurrent) {
    let recType = "mensual";
    if (recurring_frequency == 15 || recurring_frequency == '15') {
      recType = "0 6 1,16 * *";
    } else if (recurring_frequency == 30 || recurring_frequency == '30') {
      recType = "mensual";
    } else if (recurring_frequency && typeof recurring_frequency === 'string' && isNaN(recurring_frequency)) {
      recType = recurring_frequency;
    }
    
    chargePayload.recurrent = true;
    chargePayload.recurring = { type: recType };
  }

  try {
    // 1. Intentar obtener tenant_id, tenant_name y nombre completo del cliente desde la tabla local webview_customers / users / tenants / clients
    const [tRows] = await pool.query(
      `SELECT w.customer_id, w.first_name, w.last_name, u.tenant_id, t.company_name
       FROM webview_customers w
       LEFT JOIN users u ON w.username = u.username
       LEFT JOIN tenants t ON u.tenant_id = t.tenant_id
       WHERE w.customer_id = ? LIMIT 1`,
      [customer_id]
    );

    let fetchedTenantId = tRows.length > 0 ? tRows[0].tenant_id : null;
    let fetchedTenantName = tRows.length > 0 ? tRows[0].company_name : null;
    let fetchedCustomerName = customer_name || (tRows.length > 0 ? `${tRows[0].first_name || ''} ${tRows[0].last_name || ''}`.trim() : null);

    // Fallback: si no hay tenant por username, buscar el tenantId pasado en req.body o req.headers o tomar el tenant por defecto
    if (!fetchedTenantId && req.body.tenant_id) {
      fetchedTenantId = req.body.tenant_id;
      const [tenRows] = await pool.query('SELECT company_name FROM tenants WHERE tenant_id = ? LIMIT 1', [fetchedTenantId]);
      if (tenRows.length > 0) fetchedTenantName = tenRows[0].company_name;
    }

    chargePayload.extras = {
      tenant_id: fetchedTenantId || req.body.tenantId || null,
      tenant_name: fetchedTenantName || null,
      customer_id: customer_id || null,
      customer_name: fetchedCustomerName || null,
      last4: card_last4 || req.body.last4 || null,
      exp_date: card_exp_date || req.body.exp_date || null,
      card_type: card_type || req.body.card_type || null,
      bank: issuing_bank || req.body.bank || null
    };
  } catch (err) {
    console.error('Error fetching details for extras:', err);
  }

  console.log('  ➡️  REQ body (hacia Dynamicore):', JSON.stringify(chargePayload, null, 2));

  try {
    const chargeResult = is_recurrent 
      ? await gateway.recurringCharge(chargePayload) 
      : await gateway.directCharge(chargePayload);
      
    console.log('  ⬅️  Dynamicore RAW response:', JSON.stringify(chargeResult, null, 2));

    const externalId     = chargeResult?.message?.external_id;
    const redirectionUrl = chargeResult?.message?.redirection_url;
    const resultCode     = chargeResult?.message?.result_code;

    // Registrar cobro pendiente en la BD local de Bantos
    if (externalId) {
      try {
        let tenant_id = null;
        let client_bantos_id = null;
        const [tenantRows] = await pool.query(
          `SELECT u.tenant_id
           FROM webview_customers w
           JOIN users u ON w.username = u.username
           WHERE w.customer_id = ? LIMIT 1`,
          [customer_id]
        );
        if (tenantRows.length > 0) tenant_id = tenantRows[0].tenant_id;

        const [clientRows] = await pool.query(
          'SELECT upya_id FROM client_history WHERE email = (SELECT email FROM webview_customers WHERE customer_id = ?) OR phone = (SELECT phone FROM webview_customers WHERE customer_id = ?) LIMIT 1',
          [customer_id, customer_id]
        );
        if (clientRows.length > 0) client_bantos_id = clientRows[0].upya_id;

        let finalContractId = contract_id || null;
        if (!finalContractId && client_bantos_id) {
          const [contractRows] = await pool.query(
            `SELECT upya_id, contract_number FROM contract_history 
             WHERE client_id = ? AND tenant_id = ? AND status != 'SETTLED' 
             ORDER BY synced_at DESC LIMIT 1`,
            [client_bantos_id, tenant_id]
          );
          if (contractRows.length > 0) {
            finalContractId = contractRows[0].contract_number || contractRows[0].upya_id;
          }
        }

        await pool.query(
          `INSERT INTO payments (
            upya_id, transaction_id, tenant_id, contract_id, amount, method, status, payment_date,
            is_recurring, client_id, is_settlement, discount_amount, customer_name, card_last4, card_exp_date, card_type, issuing_bank
          ) VALUES (?, ?, ?, ?, ?, ?, 'PENDING', NOW(), ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            externalId, `TX-${externalId}`, tenant_id, finalContractId, parseFloat(amount),
            is_recurrent ? 'Tarjeta Recurrente' : 'Tarjeta de Débito/Crédito',
            is_recurrent ? 1 : 0, client_bantos_id, is_settlement ? 1 : 0, parseFloat(discount_amount || 0),
            customer_name || null, card_last4 || null, card_exp_date || null, card_type || null, issuing_bank || null
          ]
        );
        console.log(`  💾 Pago PENDING insertado en base de datos: ${externalId}`);
        notify({ type: 'PAYMENT_UPDATED', txId: externalId, status: 'PENDING', amount: parseFloat(amount) });
      } catch (insertErr) {
        console.error('  ❌ Error al insertar pago PENDING en base de datos:', insertErr.message);
      }
    }

    if (is_recurrent) {
      if (resultCode === '00') {
        const resBody = { success: true, external_id: externalId, status: 'SUCCESS' };
        console.log('  ⬅️  RES (RECURRENTE EXITOSO):', JSON.stringify(resBody));
        console.log('═══════════════════════════════════════════════════\n');
        return res.json(resBody);
      } else {
        const errorName = getResponseCodeName(resultCode);
        console.error(`  ❌ Error de pago recurrente. result_code: ${resultCode} - ${errorName}`);
        
        // Log in operation_logs (Audit)
        try {
           let tenantId = null;
           const [tenantRows] = await pool.query(
             `SELECT t.tenant_id 
              FROM webview_customers w 
              LEFT JOIN client_history c ON (w.email = c.email OR w.phone = c.phone) 
              LEFT JOIN tenants t ON c.tenant_id = t.id 
              WHERE w.customer_id = ? AND t.tenant_id IS NOT NULL LIMIT 1`,
             [customer_id]
           );
           if (tenantRows.length > 0) tenantId = tenantRows[0].tenant_id;

           await pool.query(
             'INSERT INTO operation_logs (tenant_id, process_type, process_id, detail, status) VALUES (?, ?, ?, ?, ?)',
             [tenantId, 'RECURRING_PAYMENT_ERROR', externalId || `FAILED-${Date.now()}`, JSON.stringify({ customer_id, resultCode, errorName }), 'FAILED']
           );
        } catch (logErr) {
           console.error('Error writing audit log:', logErr.message);
        }
        
        throw new Error(errorName);
      }
    }

    const resBody = { success: true, external_id: externalId, redirection_url: redirectionUrl, status: 'PENDING_3DS' };
    console.log('  ⬅️  RES:', JSON.stringify(resBody));
    console.log('  🔐 3DS redirection_url:', redirectionUrl || '(ninguna — pago directo)');
    console.log('═══════════════════════════════════════════════════\n');
    res.json(resBody);
  } catch (error) {
    const errDetail = error.response?.data || error.message;
    console.error('  ❌ ERR Dynamicore:', JSON.stringify(errDetail, null, 2));
    console.log('═══════════════════════════════════════════════════\n');
    res.status(400).json({
      success: false,
      error: error.response?.data?.message || error.message || 'Error al procesar el cargo de la tarjeta'
    });
  }
});
  return router;
};
