import { isTokenValid, parseTransaction, parseTransactions } from '../domain/dynamicore.js';

export const createWebhookService = (repo, { trustonic, notify, webhookToken }) => {
  // Procesa una transacción: resuelve tenant/cliente/contrato, guarda el pago y recalcula el contrato.
  const processTx = async (tx) => {
    const t = parseTransaction(tx);
    let tenantId = t.tenantHint;
    let clientId = null;
    const owner = await repo.customerTenant(t.customerId);
    if (owner) {
      if (!tenantId) tenantId = owner.tenant_id;
      clientId = await repo.clientIdByCustomer(t.customerId);
    }
    let contractId = null;
    if (clientId) {
      const c = await repo.activeContract(clientId, tenantId);
      if (c) contractId = c.contract_number || c.upya_id;
    }
    console.log(`  ➡️ TX ${t.txId} | Status: ${t.status} | Tenant: ${tenantId} | Client: ${clientId} | Contract: ${contractId}`);
    const p = { ...t, clientId, contractId };

    if (await repo.paymentExists(t.txId)) await repo.updatePayment(t.txId, p);
    else await repo.insertPayment(tenantId, p);

    if (contractId && t.status === 'PAID') {
      const totalPaid = await repo.totalPaid(contractId, tenantId);
      const { isSettlement, discount } = await repo.settlementInfo(t.txId, tenantId);
      if (isSettlement) await repo.settleContract(contractId, tenantId, totalPaid + discount);
      else await repo.setPaidValue(contractId, tenantId, totalPaid);
    }
    notify({ type: 'PAYMENT_UPDATED', txId: t.txId, status: t.status, tenantId, amount: t.amount });
  };

  return {
    // Dynamicore pide responder 200 de inmediato; el procesamiento ocurre después y un error no afecta a las demás.
    async processDynamicore(body) {
      const list = parseTransactions(body);
      if (!list) return console.log('  ⚠️ Webhook payload sin transacciones.');
      for (const tx of list) {
        try { await processTx(tx); }
        catch (err) { console.error('  ❌ Error procesando webhook tx:', err); }
      }
    },
    tokenOk: (received) => isTokenValid(webhookToken, received),
    async processTrustonic(body) {
      try { await trustonic.processWebhook(body); }
      catch (e) { console.error('Error procesando webhook de Trustonic:', e); }
    },
    registerTrustonicWebhooks: () => trustonic.registerWebhooks(),
    listTrustonicWebhooks: () => trustonic.listWebhooks()
  };
};
