import { AppError } from '../../../shared/http/asyncHandler.js';
import { installmentsTotal, isLocked, paymentNumbers } from '../domain/payment.js';

// `rules`: { scopeFilter, normalizePlanName, paidStatuses, recalcPaid, refreshNextPayment,
//            reloadDevice, pushToUpya, ensureWallet }
export const createPaymentService = (repo, rules) => {
  const isPaid = (status) => rules.paidStatuses.includes(String(status || '').toUpperCase());

  // Recarga en Trustonic tras un pago aceptado; el resultado (éxito o error) queda en operation_logs.
  const reloadAfterPayment = async ({ tenantId, contract_id, imei, userId, payId }) => {
    try {
      const r = await rules.reloadDevice({ tenantId, contract_id, imei });
      repo.log(userId, tenantId, 'TRUSTONIC_RELOAD', payId, { contract_id, result: r }).catch(() => {});
    } catch (e) {
      console.error('Error recargando dispositivo en Trustonic durante el pago:', e.message);
      repo.log(userId, tenantId, 'TRUSTONIC_RELOAD', payId, { contract_id, error: e.message }, 'ERROR').catch(() => {});
    }
  };
  const recalc = async (tenantId, contractId) => {
    try { await rules.recalcPaid(tenantId, contractId); await rules.refreshNextPayment(tenantId, contractId); }
    catch (e) { console.error('Error recalculando paid_value/próximo pago:', e.message); }
  };

  return {
    async list(tenantId, q) {
      const scope = await rules.scopeFilter(tenantId, q.userId, q.role, q.orgId, q.scopeRole, 'p', q.storeId, q.username);
      const rows = await repo.list(tenantId, scope);
      try {
        const [all, cons, plans] = await Promise.all([repo.chronological(tenantId), repo.contractsForNumbering(tenantId), repo.plans(tenantId)]);
        const planById = new Map(plans.map(p => [String(p.upya_id), p]));
        const planByName = new Map(plans.map(p => [rules.normalizePlanName(p.name), p]));
        const conBy = new Map(cons.map(c => [String(c.contract_number), c]));
        const numById = paymentNumbers(all, conBy, rules.paidStatuses);
        const totalFor = (k) => {
          const c = conBy.get(String(k)); if (!c) return null;
          return installmentsTotal(c, planById.get(String(c.plan_id)) || planByName.get(rules.normalizePlanName(c.deal_name)));
        };
        rows.forEach(r => { r.payment_number = numById.has(r.id) ? numById.get(r.id) : null; r.payment_total = totalFor(r.contract_id); });
      } catch (e) { console.error('payment numbers:', e.message); }
      return rows;
    },

    async status(tenantId, id) {
      const st = await repo.statusByUpyaId(tenantId, id);
      if (st === null) throw new AppError('Pago no encontrado', 404);
      return { success: true, status: st };
    },

    async retryReload(tenantId, id, imei) {
      const p = await repo.contractIdOfPayment(tenantId, id);
      if (!p) throw new AppError('Pago no encontrado', 404);
      const result = await rules.reloadDevice({ tenantId, contract_id: p.contract_id, imei });
      return { success: true, ...result };
    },

    async create(tenantId, b) {
      let payId = b.upya_id || `PAY-${Date.now()}`;
      let insertId = null;
      let previousContract = null;
      if (b.transaction_id) {
        // El cobro con tarjeta ya existe (webview/webhook); puede estar ligado provisionalmente a otro contrato.
        const prev = await repo.contractIdOfPayment(tenantId, b.transaction_id);
        const n = await repo.updateByTransaction(tenantId, b.transaction_id, b);
        if (n > 0) {
          payId = b.transaction_id.replace('TX-', '');
          if (prev?.contract_id && String(prev.contract_id) !== String(b.contract_id || '')) previousContract = prev.contract_id;
        }
      }
      if (!b.transaction_id || !payId.includes(b.transaction_id.replace('TX-', ''))) {
        insertId = await repo.insert(tenantId, payId, b);
      }
      await recalc(tenantId, b.contract_id);
      if (previousContract) await recalc(tenantId, previousContract);
      const result = { success: true, id: insertId || payId };
      // Efectos posteriores a la respuesta: no bloquean ni rompen el registro del pago.
      (async () => {
        try { await repo.log(b.userId, tenantId, 'PAYMENT_REGISTER', payId, { amount: b.amount, method: b.method, status: b.status, contract_id: b.contract_id }); }
        catch (e) { console.error('Error logging payment registration:', e.message); }
        if (b.is_recurring && b.client_id) rules.ensureWallet(b.client_id, tenantId, b.amount);
        if (isPaid(b.status)) {
          rules.pushToUpya(b, tenantId);
          await reloadAfterPayment({ tenantId, contract_id: b.contract_id, imei: b.imei || b.serialNumber, userId: b.userId, payId });
        }
      })();
      return result;
    },

    async update(tenantId, id, b) {
      const current = await repo.statusByUpyaId(tenantId, id);
      if (current !== null && isLocked(current)) throw new AppError('No se puede editar un pago que ya ha sido aceptado o pagado.', 403);
      await repo.updateByUpyaId(tenantId, id, b);
      await recalc(tenantId, b.contract_id);
      if (isPaid(b.status)) {
        rules.pushToUpya(b, tenantId);
        await reloadAfterPayment({ tenantId, contract_id: b.contract_id, imei: b.imei, payId: id });
      }
      return { success: true };
    }
  };
};
