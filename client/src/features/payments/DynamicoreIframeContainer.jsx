import { useState, useEffect } from 'react';
import { Lock, ArrowRight } from 'lucide-react';
import axios from 'axios';
import { API } from '../../api/config';
import { t } from '../../shared/t';

export const DynamicoreIframeContainer = ({ amount, clientId, isRecurring, recurringDates, recurringFrequency, onSuccess, onError, onLoading, iframeId = 'dynamicore-iframe', initialClientData = null, onBeforeTransaction, isSettlement = false, discountAmount = 0, tenantId = 'c-romel', imei = null }) => {
  const dynamicorePublicKey = import.meta.env.VITE_DYNAMICORE_PUBLIC_KEY || 'REEMPLAZAR_PUBLIC_KEY';
  const dynamicoreKeyId = import.meta.env.VITE_DYNAMICORE_KEY_ID || 'REEMPLAZAR_KEY_ID';

  const [customerCreated, setCustomerCreated] = useState(false);
  const [dynamicoreCustomerId, setDynamicoreCustomerId] = useState(null);
  const [customerForm, setCustomerForm] = useState({
    first_name: '', last_name: '', email: '', phone: '',
    address_one: '', city: '', state: '', zipcode: '',
    country: 'México', date_of_birth: '', last4ssn: '', username: ''
  });

  useEffect(() => {
    if (initialClientData && !customerCreated) {
      const parts = (initialClientData.name || '').trim().split(' ');
      setCustomerForm(prev => ({
        ...prev,
        first_name: initialClientData.first_name || parts[0] || '',
        last_name: initialClientData.last_name || (parts.length > 1 ? parts.slice(1).join(' ') : ''),
        email: initialClientData.email || '',
        phone: initialClientData.phone || '',
        address_one: initialClientData.address || '',
        username: initialClientData.username || initialClientData.email || initialClientData.client_id || clientId || '',
      }));
    }
  }, [initialClientData, customerCreated, clientId]);

  const handleCreateCustomer = async (e) => {
    e.preventDefault();
    onLoading(true);
    onError(null);
    try {
      const payload = {
        ...customerForm,
        is_recurrent: isRecurring,
        source: 'datacenter'
      };
      
      console.info(`[DYNAMICORE - Paso 1] Creando cliente (recurrent: ${isRecurring})...`, payload);
      
      const res = await axios.post(`${API}/webview/card-payments/create-customer`, payload);
      
      console.info(`[DYNAMICORE - Paso 1] Respuesta cliente creado:`, res.data);

      if (res.data.success && res.data.customer_id) {
        setDynamicoreCustomerId(res.data.customer_id);
        setCustomerCreated(true);
      } else {
        onError(res.data.message || 'Error al registrar cliente');
      }
    } catch (err) {
      console.error(err);
      onError(err.response?.data?.message || err.response?.data?.error || 'Error al registrar cliente en Dynamicore');
    } finally {
      onLoading(false);
    }
  };

  useEffect(() => {
    const handleMessage = async (event) => {
      if (!event.data) return;
      let tokenId = null;
      if (typeof event.data === 'object' && event.data.type === 'DYNAMICORE_TOKEN') {
        tokenId = event.data.token_id || event.data.token;
      } else if (typeof event.data === 'string' && event.data.includes('TOKEN:')) {
        const match = event.data.match(/TOKEN:\s*([a-zA-Z0-9-]+)/);
        if (match) tokenId = match[1];
      }
      if (tokenId) {
        console.info(`[DYNAMICORE - Paso 2] Token recibido desde Iframe: ${tokenId}`);
        processPayment(tokenId);
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [amount, clientId, isRecurring, recurringDates, recurringFrequency, onSuccess, onError, onLoading, dynamicoreCustomerId, customerCreated, onBeforeTransaction, isSettlement, discountAmount, tenantId]);

  const pollPaymentStatus = (transactionId, paymentMethodId) => {
    let attempts = 0;
    const maxAttempts = 23; // ~46 segundos (23 * 2s)
    onLoading(true);
    
    const interval = setInterval(async () => {
      attempts++;
      try {
        console.log(`[Webhook Polling] Consultando estatus de transacción: ${transactionId} (Intento ${attempts})`);
        const resStatus = await axios.get(`${API}/backoffice/payments/${transactionId}/status?tenantId=${tenantId}`);
        const currentStatus = resStatus.data.status?.toUpperCase();
        console.log(`[Webhook Polling] Estatus obtenido: ${currentStatus}`);
        
        if (currentStatus === 'PAID') {
          clearInterval(interval);
          onLoading(false);
          onSuccess(paymentMethodId, transactionId);
        } else if (currentStatus === 'FAILED') {
          clearInterval(interval);
          onLoading(false);
          onError('El pago fue declinado por el emisor o fondos insuficientes.');
        }
      } catch (e) {
        console.error('[Webhook Polling] Error consultando estatus:', e.message);
      }
      
      if (attempts >= maxAttempts) {
        clearInterval(interval);
        onLoading(false);
        onError('Excedido el tiempo de espera para confirmar el pago. Por favor verifica si el cargo se aplicó en tus logs.');
      }
    }, 2000);
  };

  const processPayment = async (tokenId) => {
    if (!customerCreated) return;
    const activeCustomerId = dynamicoreCustomerId || clientId;
    onLoading(true);
    try {
      // Paso 3: Asignar tarjeta al cliente → obtener payment_method_id real (message.id)
      const assignPayload = {
        customer_id: activeCustomerId,
        token_id: tokenId,
        is_recurrent: isRecurring,
        source: 'datacenter'
      };
      console.info(`[DYNAMICORE - Paso 3] Asignando token al cliente (is_recurrent: ${isRecurring})...`, assignPayload);
      
      const res1 = await axios.post(`${API}/webview/card-payments/assign-card`, assignPayload);
      const paymentMethodId = res1.data.payment_method_id || tokenId;
      
      console.info(`[DYNAMICORE - Paso 3] Asignación completada. Payment Method ID: ${paymentMethodId}`);

      // Paso 3.5: Generar contrato antes de enviar la tx (si aplica)
      let finalContractId = null;
      if (onBeforeTransaction) {
        try {
          finalContractId = await onBeforeTransaction(paymentMethodId);
        } catch (err) {
          console.error("Error en onBeforeTransaction:", err);
          throw new Error("No se pudo generar el contrato previo a la transacción.");
        }
      }

      // Extraer metadatos de tarjeta de la respuesta de asignación si están disponibles
      const cardInfo = res1.data?.data || {};
      const fullName = `${customerForm.first_name || ''} ${customerForm.last_name || ''}`.trim() || initialClientData?.name || initialClientData?.client_name || null;

      // Paso 4: Ejecutar cargo directo con el payment_method correcto y extras poblados
      const txPayload = {
        customer_id: activeCustomerId,
        payment_method: paymentMethodId,
        amount: parseFloat(amount),
        is_recurrent: isRecurring,
        recurring_frequency: recurringFrequency,
        contract_id: finalContractId,
        is_settlement: isSettlement,
        discount_amount: parseFloat(discountAmount || 0),
        tenant_id: tenantId,
        customer_name: fullName,
        card_last4: cardInfo.last4 || cardInfo.last_four || cardInfo.card?.last4 || null,
        card_exp_date: cardInfo.exp_date || (cardInfo.exp_month && cardInfo.exp_year ? `${cardInfo.exp_month}/${cardInfo.exp_year}` : null),
        card_type: cardInfo.type || cardInfo.card_type || cardInfo.brand || null,
        issuing_bank: cardInfo.bank || cardInfo.issuing_bank || null,
        source: 'datacenter',
        imei: imei
      };
      console.info(`[DYNAMICORE - Paso 4] Ejecutando transacción (is_recurrent: ${isRecurring})...`, txPayload);
      
      const res2 = await axios.post(`${API}/webview/card-payments/transactions`, txPayload);
      
      console.info(`[DYNAMICORE - Paso 4] Respuesta de transacción:`, res2.data);

      // 3-D Secure: redirigir al challenge del banco emisor si existe redirection_url
      if (res2.data.redirection_url) {
        const width = 600;
        const height = 700;
        const left = (window.innerWidth / 2) - (width / 2);
        const top = (window.innerHeight / 2) - (height / 2);
        const popup = window.open(res2.data.redirection_url, '3DS', `width=${width},height=${height},top=${top},left=${left}`);
        
        const handle3DSMessage = (e) => {
          if (e.data === 'DYNAMICORE_3DS_DONE') {
            window.removeEventListener('message', handle3DSMessage);
            pollPaymentStatus(res2.data.external_id, paymentMethodId);
          } else if (e.data === 'DYNAMICORE_3DS_CANCEL') {
            window.removeEventListener('message', handle3DSMessage);
            onLoading(false);
            onError('El proceso de autenticación 3D Secure fue cancelado.');
          }
        };
        window.addEventListener('message', handle3DSMessage);
        
        // Fallback: revisar si cerraron el popup sin terminar
        const checkClosed = setInterval(() => {
          if (popup && popup.closed) {
            clearInterval(checkClosed);
            window.removeEventListener('message', handle3DSMessage);
            pollPaymentStatus(res2.data.external_id, paymentMethodId);
          }
        }, 1000);
        return;
      }

      pollPaymentStatus(res2.data.external_id, paymentMethodId);
    } catch (err) {
      console.error('Error procesando pago:', err);
      const specificErr = err.response?.data?.error || err.response?.data?.message || err.message || 'Hubo un error al procesar tu pago. Verifica los fondos o intenta con otra tarjeta.';
      onError(typeof specificErr === 'string' ? specificErr : JSON.stringify(specificErr));
      onLoading(false);
    }
  };

  return (
    <div className={`${!customerCreated ? 'border border-slate-200 rounded-2xl bg-white shadow-sm' : ''} relative w-full flex flex-col`} style={{ minHeight: '430px' }}>
      {!customerCreated ? (
        <form onSubmit={handleCreateCustomer} className="p-6 space-y-4 bg-slate-50 flex-1">
          <div className="flex items-center gap-2 mb-4">
            <Lock className="text-emerald-600" size={20} />
            <h4 className="text-sm font-black text-slate-800 uppercase tracking-wider">{t('Datos del Titular de la Tarjeta')}</h4>
          </div>
          <p className="text-xs text-slate-500 font-medium mb-4 leading-relaxed">
            {t('Por favor confirma o actualiza los datos de la persona a la que pertenece la tarjeta. Esta información es requerida por Dynamicore para procesar el pago de forma segura.')}
          </p>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-[10px] font-black uppercase text-slate-500">{t('Nombre')}</label>
              <input required type="text" value={customerForm.first_name} onChange={e => setCustomerForm({...customerForm, first_name: e.target.value})} className="w-full text-xs p-2.5 border rounded-lg" />
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-black uppercase text-slate-500">{t('Apellidos')}</label>
              <input required type="text" value={customerForm.last_name} onChange={e => setCustomerForm({...customerForm, last_name: e.target.value})} className="w-full text-xs p-2.5 border rounded-lg" />
            </div>
            <div className="space-y-1 col-span-2 md:col-span-1">
              <label className="text-[10px] font-black uppercase text-slate-500">{t('Correo Electrónico')}</label>
              <input required disabled={!!initialClientData?.email} type="email" value={customerForm.email} onChange={e => setCustomerForm({...customerForm, email: e.target.value})} className="w-full text-xs p-2.5 border rounded-lg disabled:bg-slate-100 disabled:text-slate-400" />
            </div>
            <div className="space-y-1 col-span-2 md:col-span-1">
              <label className="text-[10px] font-black uppercase text-slate-500">{t('Teléfono (10 dígitos)')}</label>
              <input required type="tel" pattern="\d{10}" value={customerForm.phone} onChange={e => setCustomerForm({...customerForm, phone: e.target.value})} className="w-full text-xs p-2.5 border rounded-lg" placeholder="1234567890" />
            </div>
            <div className="space-y-1 col-span-2">
              <label className="text-[10px] font-black uppercase text-slate-500">{t('Dirección')}</label>
              <input type="text" value={customerForm.address_one} onChange={e => setCustomerForm({...customerForm, address_one: e.target.value})} className="w-full text-xs p-2.5 border rounded-lg" />
            </div>
          </div>
          <div className="pt-4 mt-4 border-t flex justify-end">
            <button type="submit" className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-2">
              {t('Continuar a Pago Seguro')}
              <ArrowRight size={14} />
            </button>
          </div>
        </form>
      ) : (
        <>
          <div className="flex-1 w-full" style={{ minHeight: '550px', paddingTop: '1rem' }}>
            <iframe 
              id={iframeId} 
              src={`${import.meta.env.BASE_URL}dynamicore-v2.html?keyId=${encodeURIComponent(dynamicoreKeyId)}&publicKey=${encodeURIComponent(dynamicorePublicKey)}`}
              title={t('Pago Seguro Dynamicore')}
              style={{ width: '100%', height: '550px', border: 'none' }}
            ></iframe>
          </div>
          <div className="flex justify-center items-center space-x-2 text-xs text-slate-400 p-3">
            <Lock size={12} />
            <span>{t('Tus datos están encriptados y protegidos por Dynamicore')}</span>
          </div>
        </>
      )}
    </div>
  );
};
