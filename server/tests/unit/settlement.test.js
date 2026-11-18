import { describe, it, expect, vi } from 'vitest';
import { remainingBalance, newPaidValue } from '../../src/modules/settlements/domain/settlement.js';
import { createSettlementService } from '../../src/modules/settlements/application/settlementService.js';

const con = { upya_id: 'U1', contract_number: 'N1', client_id: 'CL', total_value: 1000, paid_value: 400, status: 'Signed' };
const mk = (over = {}) => ({
  repo: { findContract: vi.fn(async () => con), totalPaid: vi.fn(async () => 400), insertSettlement: vi.fn(), markSettled: vi.fn(), log: vi.fn(), ...over },
  rules: { pushToUpya: vi.fn(), activateDevice: vi.fn(async () => ({ success: true })) }
});

describe('settlement domain', () => {
  it('saldo nunca negativo', () => { expect(remainingBalance(100, 40)).toBe(60); expect(remainingBalance(100, 150)).toBe(0); });
  it('nuevo paid_value suma pago y descuento', () => expect(newPaidValue('400', 500, 100)).toBe(1000));
});

describe('settlement service', () => {
  it('cotiza el saldo pendiente', async () => {
    const { repo, rules } = mk();
    expect(await createSettlementService(repo, rules).quote('t', 'U1')).toMatchObject({ paid_amount: 400, remaining_balance: 600 });
  });
  it('contrato inexistente: 404', async () => {
    const { repo, rules } = mk({ findContract: vi.fn(async () => null) });
    await expect(createSettlementService(repo, rules).settle('t', 'x', {})).rejects.toMatchObject({ status: 404 });
  });
  it('finiquita: registra pago, marca SETTLED y activa el equipo', async () => {
    const { repo, rules } = mk();
    const r = await createSettlementService(repo, rules).settle('t', 'U1', { amount: 500, discount_amount: 100, imei: '123' });
    expect(repo.markSettled).toHaveBeenCalledWith('t', con, 1000);
    expect(rules.pushToUpya).toHaveBeenCalled();
    expect(rules.activateDevice).toHaveBeenCalledWith('t', '123', 'Prepago');
    expect(r).toMatchObject({ success: true, settled_contract: 'N1' });
  });
  it('si Trustonic falla, el finiquito se completa igual', async () => {
    const { repo, rules } = mk(); rules.activateDevice = vi.fn(async () => { throw new Error('x'); });
    expect((await createSettlementService(repo, rules).settle('t', 'U1', { amount: 1, imei: '1' })).success).toBe(true);
  });
  it('sin IMEI no toca Trustonic', async () => {
    const { repo, rules } = mk();
    await createSettlementService(repo, rules).settle('t', 'U1', { amount: 1 });
    expect(rules.activateDevice).not.toHaveBeenCalled();
  });
});
