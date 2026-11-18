import { addDaysStr, installmentsTotal, parseUpfront } from '../domain/contract.js';

// `rules`: { scopeFilter, validateImei, applyPlan, refreshNextPayment, computeNextPayment,
//            toDateOnly, normalizePlanName, ensureWallet }
export const createContractService = (repo, rules) => ({
  async list(tenantId, q) {
    const scope = await rules.scopeFilter(tenantId, q.userId, q.role, q.orgId, q.scopeRole, 'ch', q.storeId, q.username);
    const rows = await repo.list(tenantId, scope);
    let plans = [], devs = [];
    try {
      plans = await repo.plans(tenantId);
      const imeis = [...new Set(rows.map(r => r.imei).filter(Boolean))];
      if (imeis.length) devs = await repo.devicesByImei(tenantId, imeis);
    } catch (e) { console.error('contracts enrich:', e.message); }
    const planById = new Map(plans.map(p => [String(p.upya_id), p]));
    const planByName = new Map(plans.map(p => [rules.normalizePlanName(p.name), p]));
    const devByImei = new Map();
    devs.forEach(d => { if (d.imei1) devByImei.set(String(d.imei1), d.status); if (d.imei2) devByImei.set(String(d.imei2), d.status); });
    return rows.map(r => {
      const np = rules.computeNextPayment(r);
      const reg = rules.toDateOnly(r.registration_date);
      const plan = planById.get(String(r.plan_id)) || planByName.get(rules.normalizePlanName(r.deal_name));
      const n = installmentsTotal(r, plan);
      const freq = parseInt(r.repayment_frequency, 10) || 15;
      return {
        ...r, registration_date: reg, next_payment_date: np.nextPaymentDate, next_payment_status: np.status,
        days_overdue: np.daysOverdue, days_until_payment: np.daysUntil, installments_covered: np.installmentsCovered,
        installments_total: n,
        next_installment_number: np.status === 'paid' ? null : np.installmentsCovered + 1,
        contract_end_date: reg && n ? addDaysStr(reg, n * freq) : null,
        device_status: r.imei ? (devByImei.get(String(r.imei)) || null) : null
      };
    });
  },

  async create(tenantId, b) {
    const id = b.upya_id || `CTR-${Date.now()}`;
    const imei = await rules.validateImei(tenantId, b.imei, { required: false, excludeIds: [id, b.contract_number] });
    await repo.insert(tenantId, { ...b, id, imei });
    if (b.document_number) {
      const doc = String(b.document_number).trim();
      await repo.setDocumentNumberById(tenantId, id, doc);
      if (b.client_id) await repo.setClientExternalId(tenantId, b.client_id, doc);
    }
    try {
      await repo.setRegistrationDateById(tenantId, id, b.registration_date || new Date());
      await rules.applyPlan(tenantId, id, { planName: b.deal_name });
      if (b.repayment_frequency || b.repayment_amount || b.upfront_payment) {
        await repo.setPaymentTermsById(tenantId, id, {
          rf: parseInt(b.repayment_frequency, 10) || null, ra: Number(b.repayment_amount) || null, up: parseUpfront(b.upfront_payment)
        });
      }
      await rules.refreshNextPayment(tenantId, id);
    } catch (e) { console.error('Error calculando plan/próximo pago del contrato nuevo:', e.message); }
    if (b.client_id) Promise.resolve(rules.ensureWallet(b.client_id, tenantId, b.total_value)).catch(() => {});
    try { await repo.log(b.userId, tenantId, 'CONTRACT_CREATE', id, { contract_number: b.contract_number, product_name: b.product_name, total_value: b.total_value, status: b.status }); }
    catch (e) { console.error('Error logging contract create:', e.message); }
    return { success: true, id };
  },

  async update(tenantId, id, b) {
    const prev = await repo.previousDealName(tenantId, id);
    const planChanged = prev !== undefined && !!b.deal_name && String(prev || '').trim().toUpperCase() !== String(b.deal_name).trim().toUpperCase();
    await repo.update(tenantId, id, b);
    if (b.imei) {
      const imei = await rules.validateImei(tenantId, b.imei, { required: false, excludeIds: [id, b.contract_number] });
      await repo.setImei(tenantId, id, imei);
    }
    if (b.document_number !== undefined) {
      const doc = String(b.document_number || '').trim() || null;
      await repo.setDocumentNumber(tenantId, id, doc);
      if (doc && b.client_id) await repo.setClientExternalId(tenantId, b.client_id, doc);
    }
    try {
      const terms = { rf: parseInt(b.repayment_frequency, 10) || null, ra: Number(b.repayment_amount) || null, up: parseUpfront(b.upfront_payment) };
      if (b.registration_date !== undefined) await repo.setRegistrationDate(tenantId, id, rules.toDateOnly(b.registration_date));
      if (planChanged) await rules.applyPlan(tenantId, id, { planName: b.deal_name, force: true });
      else {
        await rules.applyPlan(tenantId, id, { planName: b.deal_name });
        await repo.setPaymentTerms(tenantId, id, terms);
      }
      await rules.refreshNextPayment(tenantId, id);
    } catch (e) { console.error('Error recalculando plan/próximo pago:', e.message); }
    try { await repo.log(b.userId, tenantId, 'CONTRACT_EDIT', id, { status: b.status, product_name: b.product_name }); }
    catch (e) { console.error('Error logging contract edit:', e.message); }
    return { success: true };
  },

  async sign(tenantId, id, signatureData) {
    await repo.sign(tenantId, id, signatureData);
    return { success: true };
  }
});
