// Garantiza que un cliente tenga Wallet/CLABE (y opcionalmente una solicitud SPEI) en la pasarela.
// Puertos: `pool`, `gateway` (Dynamicore: createClient, createAccount, getAccount, createConektaSpeiPayment).
export const createClientWallet = ({ pool, gateway }) => {
  const dynamicore = gateway;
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

  return { ensure: ensureClientWallet };
};
