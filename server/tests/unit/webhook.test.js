import { describe, it, expect, vi } from 'vitest';
import { mapStatus, parseTransaction, parseTransactions, isTokenValid } from '../../src/modules/webhooks/domain/dynamicore.js';
import { createWebhookService } from '../../src/modules/webhooks/application/webhookService.js';

describe('dynamicore domain', () => {
  it('mapea estados', () => { expect(mapStatus(1)).toBe('PAID'); expect(mapStatus(2)).toBe('FAILED'); expect(mapStatus(9)).toBe('PENDING'); });
  it('extrae lista de transacciones de ambas formas', () => {
    expect(parseTransactions({ data: [1] })).toEqual([1]);
    expect(parseTransactions({ message: { data: [2] } })).toEqual([2]);
    expect(parseTransactions({})).toBeNull();
    expect(parseTransactions({ data: 'x' })).toBeNull();
  });
  it('parsea datos de tarjeta con respaldo', () => {
    const t = parseTransaction({ id: 'trs_1', client: 'c1', amount: 100, status: { code: 1, extras: { first6: '411111123456', customer_name: 'Ana', original_service: { binInformation: { type: 'CREDIT', bank: 'BBVA' } } } } });
    expect(t).toMatchObject({ txId: 'trs_1', status: 'PAID', card: { name: 'Ana', last4: '3456', type: 'CREDIT', bank: 'BBVA' } });
  });
  it('token: sin configurar acepta; configurado exige coincidencia', () => {
    expect(isTokenValid(undefined, 'x')).toBe(true);
    expect(isTokenValid('s', 's')).toBe(true);
    expect(isTokenValid('s', 'z')).toBe(false);
  });
});

describe('webhook service', () => {
  const mkRepo = (over = {}) => ({
    customerTenant: vi.fn(async () => ({ tenant_id: 't1' })), clientIdByCustomer: vi.fn(async () => 'CL1'),
    activeContract: vi.fn(async () => ({ upya_id: 'U1', contract_number: 'N1' })), paymentExists: vi.fn(async () => false),
    updatePayment: vi.fn(), insertPayment: vi.fn(), totalPaid: vi.fn(async () => 300),
    settlementInfo: vi.fn(async () => ({ isSettlement: 0, discount: 0 })), settleContract: vi.fn(), setPaidValue: vi.fn(), ...over
  });
  const mk = (repo, token) => { const notify = vi.fn(); const trustonic = { processWebhook: vi.fn(), registerWebhooks: vi.fn(), listWebhooks: vi.fn() };
    return { s: createWebhookService(repo, { trustonic, notify, webhookToken: token }), notify, trustonic }; };
  const body = (code = 1) => ({ data: [{ id: 'trs_1', client: 'c1', amount: 100, status: { code } }] });

  it('pago aprobado nuevo: inserta, recalcula paid_value y notifica', async () => {
    const repo = mkRepo(); const { s, notify } = mk(repo);
    await s.processDynamicore(body(1));
    expect(repo.insertPayment).toHaveBeenCalledWith('t1', expect.objectContaining({ status: 'PAID', contractId: 'N1', clientId: 'CL1' }));
    expect(repo.setPaidValue).toHaveBeenCalledWith('N1', 't1', 300);
    expect(notify).toHaveBeenCalledWith(expect.objectContaining({ type: 'PAYMENT_UPDATED', status: 'PAID', tenantId: 't1' }));
  });
  it('pago existente se actualiza en lugar de duplicarse', async () => {
    const repo = mkRepo({ paymentExists: vi.fn(async () => true) });
    await mk(repo).s.processDynamicore(body(1));
    expect(repo.updatePayment).toHaveBeenCalled(); expect(repo.insertPayment).not.toHaveBeenCalled();
  });
  it('finiquito: marca SETTLED sumando el descuento', async () => {
    const repo = mkRepo({ settlementInfo: vi.fn(async () => ({ isSettlement: 1, discount: 50 })) });
    await mk(repo).s.processDynamicore(body(1));
    expect(repo.settleContract).toHaveBeenCalledWith('N1', 't1', 350); expect(repo.setPaidValue).not.toHaveBeenCalled();
  });
  it('pago rechazado no toca el contrato', async () => {
    const repo = mkRepo(); await mk(repo).s.processDynamicore(body(2));
    expect(repo.insertPayment).toHaveBeenCalledWith('t1', expect.objectContaining({ status: 'FAILED' }));
    expect(repo.setPaidValue).not.toHaveBeenCalled();
  });
  it('un error en una transacción no detiene las siguientes', async () => {
    const repo = mkRepo({ insertPayment: vi.fn().mockRejectedValueOnce(new Error('x')).mockResolvedValue() });
    const b = { data: [{ id: 'a', client: 'c', status: { code: 2 } }, { id: 'b', client: 'c', status: { code: 2 } }] };
    await mk(repo).s.processDynamicore(b);
    expect(repo.insertPayment).toHaveBeenCalledTimes(2);
  });
  it('payload sin transacciones no hace nada', async () => {
    const repo = mkRepo(); await mk(repo).s.processDynamicore({});
    expect(repo.paymentExists).not.toHaveBeenCalled();
  });
  it('trustonic: valida token y delega sin lanzar', async () => {
    const { s, trustonic } = mk(mkRepo(), 'sec');
    expect(s.tokenOk('bad')).toBe(false); expect(s.tokenOk('sec')).toBe(true);
    trustonic.processWebhook.mockRejectedValueOnce(new Error('boom'));
    await expect(s.processTrustonic({})).resolves.toBeUndefined();
  });
});
