import { describe, it, expect, vi } from 'vitest';
import { paymentNumbers, isLocked, installmentsTotal } from '../../src/modules/payments/domain/payment.js';
import { createPaymentService } from '../../src/modules/payments/application/paymentService.js';

const PAID = ['COMPLETED', 'PAID', 'ACCEPTED'];
const mkRepo = (over = {}) => ({
  statusByUpyaId: vi.fn(async () => null), updateByUpyaId: vi.fn(), updateByTransaction: vi.fn(async () => 0),
  insert: vi.fn(async () => 7), log: vi.fn(async () => {}), contractIdOfPayment: vi.fn(async () => ({ contract_id: 'C1' })), ...over
});
// Simulador de Trustonic: registra las recargas sin tocar ningún servicio real.
const mkRules = (over = {}) => ({
  paidStatuses: PAID, recalcPaid: vi.fn(), refreshNextPayment: vi.fn(),
  reloadDevice: vi.fn(async () => ({ ok: true })), pushToUpya: vi.fn(), ensureWallet: vi.fn(), ...over
});
const flush = () => new Promise(r => setTimeout(r, 10));

describe('payment domain', () => {
  it('numera pagos según enganche y cuota', () => {
    const cons = new Map([['C1', { repayment_amount: 100, upfront_payment: 200 }]]);
    const pays = [{ id: 1, contract_id: 'C1', amount: 200, status: 'PAID' }, { id: 2, contract_id: 'C1', amount: 100, status: 'PAID' }, { id: 3, contract_id: 'C1', amount: 50, status: 'PENDING' }];
    const n = paymentNumbers(pays, cons, PAID);
    expect(n.get(1)).toBe(0); expect(n.get(2)).toBe(1); expect(n.has(3)).toBe(false);
  });
  it('estados bloqueados', () => { expect(isLocked('paid')).toBe(true); expect(isLocked('Pending')).toBe(false); });
  it('cuotas por plan o deducidas', () => {
    expect(installmentsTotal({}, { installments_count: 10 })).toBe(10);
    expect(installmentsTotal({ total_value: 500, upfront_payment: 100, repayment_amount: 100 }, null)).toBe(4);
  });
});

describe('payment service', () => {
  it('rechaza editar un pago aceptado (403)', async () => {
    const s = createPaymentService(mkRepo({ statusByUpyaId: vi.fn(async () => 'ACCEPTED') }), mkRules());
    await expect(s.update('t', 'P1', { status: 'PAID' })).rejects.toMatchObject({ status: 403 });
  });
  it('pago pagado dispara recarga Trustonic y push a Upya', async () => {
    const rules = mkRules();
    const s = createPaymentService(mkRepo(), rules);
    const r = await s.create('t', { contract_id: 'C1', amount: 100, status: 'PAID', imei: '111' });
    await flush();
    expect(r.success).toBe(true);
    expect(rules.reloadDevice).toHaveBeenCalledWith({ tenantId: 't', contract_id: 'C1', imei: '111' });
    expect(rules.pushToUpya).toHaveBeenCalled();
  });
  it('pago pendiente no recarga', async () => {
    const rules = mkRules();
    await createPaymentService(mkRepo(), rules).create('t', { contract_id: 'C1', status: 'Pending' });
    await flush();
    expect(rules.reloadDevice).not.toHaveBeenCalled();
  });
  it('si Trustonic falla, el pago se registra igual y el error queda en log', async () => {
    const repo = mkRepo(); const rules = mkRules({ reloadDevice: vi.fn(async () => { throw new Error('boom'); }) });
    const r = await createPaymentService(repo, rules).create('t', { contract_id: 'C1', status: 'PAID' });
    await flush();
    expect(r.success).toBe(true);
    expect(repo.log).toHaveBeenCalledWith(undefined, 't', 'TRUSTONIC_RELOAD', expect.anything(), expect.objectContaining({ error: 'boom' }), 'ERROR');
  });
  it('status inexistente devuelve 404', async () => {
    await expect(createPaymentService(mkRepo(), mkRules()).status('t', 'x')).rejects.toMatchObject({ status: 404 });
  });
  it('venta con tarjeta: al finalizar liga el cobro existente al contrato nuevo y recalcula el anterior', async () => {
    const repo = mkRepo({ updateByTransaction: vi.fn(async () => 1), contractIdOfPayment: vi.fn(async () => ({ contract_id: 'OLD' })) });
    const rules = mkRules();
    const r = await createPaymentService(repo, rules).create('t', { transaction_id: 'TX-abc', contract_id: 'NEW', status: 'Pending' });
    expect(r.id).toBe('abc');
    expect(repo.insert).not.toHaveBeenCalled();
    expect(rules.recalcPaid).toHaveBeenCalledWith('t', 'NEW');
    expect(rules.recalcPaid).toHaveBeenCalledWith('t', 'OLD');
  });
  it('venta con tarjeta sin contrato previo: solo recalcula el contrato nuevo', async () => {
    const repo = mkRepo({ updateByTransaction: vi.fn(async () => 1), contractIdOfPayment: vi.fn(async () => ({ contract_id: null })) });
    const rules = mkRules();
    await createPaymentService(repo, rules).create('t', { transaction_id: 'TX-abc', contract_id: 'NEW', status: 'Pending' });
    expect(rules.recalcPaid).toHaveBeenCalledTimes(1);
    expect(rules.recalcPaid).toHaveBeenCalledWith('t', 'NEW');
  });
});
