import { describe, it, expect } from 'vitest';
import { fullName, visibilityFor, toNumericId } from '../../src/modules/clients/domain/client.js';
import { createClientService } from '../../src/modules/clients/application/clientService.js';

describe('dominio clientes', () => {
  it('arma el nombre completo', () => {
    expect(fullName({ name: 'Ana Ruiz' }, 'x')).toBe('Ana Ruiz');
    expect(fullName({ first_name: 'Ana', last_name: 'Ruiz' }, 'x')).toBe('Ana Ruiz');
    expect(fullName({}, 'Sin Nombre')).toBe('Sin Nombre');
  });
  it('visibilidad por rol', () => {
    expect(visibilityFor({ role: 'agent', storeId: 3, username: 'a' }).kind).toBe('own');
    expect(visibilityFor({ role: 'manager', storeId: 3 }).kind).toBe('store');
    expect(visibilityFor({ role: 'admin' }).kind).toBe('all');
    expect(toNumericId('abc')).toBe(0);
  });
  it('no elimina clientes con contratos ni con pagos (sin BD)', async () => {
    const base = { findForDelete: async () => ({ id: 1, upya_id: 'c' }), countContracts: async () => 0, countPayments: async () => 0, remove: async () => {} };
    await expect(createClientService({ ...base, countContracts: async () => 2 }, {}).remove('t', 'c')).rejects.toMatchObject({ status: 400 });
    await expect(createClientService({ ...base, countPayments: async () => 1 }, {}).remove('t', 'c')).rejects.toMatchObject({ status: 400 });
    expect((await createClientService(base, {}).remove('t', 'c')).success).toBe(true);
    await expect(createClientService({ ...base, findForDelete: async () => null }, {}).remove('t', 'c')).rejects.toMatchObject({ status: 404 });
  });
  it('la billetera se pide por el puerto inyectado', async () => {
    let asked;
    const svc = createClientService({ walletInfo: async () => ({ clabe: 'X', wallet_account_id: 'a', wallet_client_id: 'c' }) }, { ensure: async (...a) => { asked = a; } });
    expect(await svc.ensureWallet('t', 'cli')).toMatchObject({ clabe: 'X', dcClientId: 'c' });
    expect(asked).toEqual(['cli', 't']);
  });
});
