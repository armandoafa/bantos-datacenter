// Efectos secundarios de un pago: empujarlo a Upya y recargar el equipo en Trustonic.
// Puertos: `pool`, `trustonicApi`, `UpyaManageClient`, `refreshContractNextPayment`.
export const createPaymentEffects = ({ pool, trustonicApi, UpyaManageClient, refreshContractNextPayment }) => {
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

  return { pushPaymentToUpya, applyTrustonicReloadForPayment };
};
