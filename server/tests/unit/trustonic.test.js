import { describe, it, expect, vi } from 'vitest';
import { canManageKey, ACTIONS, envKeyName } from '../../src/modules/trustonic/domain/trustonic.js';
import { createTrustonicService } from '../../src/modules/trustonic/application/trustonicService.js';
import { createTrustonicSimulator } from '../helpers/trustonicSimulator.js';

const mkRepo = (user, over = {}) => ({
  userByUsername: vi.fn(async () => user), keyInfo: vi.fn(async () => null), devices: vi.fn(async () => []), summary: vi.fn(async () => []),
  insertDevice: vi.fn(), updateDevice: vi.fn(), setStatus: vi.fn(), logAction: vi.fn(), ...over
});
const admin = { username: 'a', role: 'admin', tenant_id: 't1' };

describe('trustonic domain', () => {
  it('quién gestiona claves', () => {
    expect(canManageKey({ role: 'superadmin' }, 't1')).toBe(true);
    expect(canManageKey({ role: 'admin', tenant_id: null }, 't1')).toBe(true);
    expect(canManageKey(admin, 't1')).toBe(true);
    expect(canManageKey(admin, 't2')).toBe(false);
    expect(canManageKey({ role: 'manager', tenant_id: 't1' }, 't1')).toBe(false);
    expect(canManageKey(null, 't1')).toBe(false);
  });
  it('acciones esperadas y estado resultante', () => {
    expect(ACTIONS.lock.status).toBe('Bloqueado'); expect(ACTIONS.unlock.status).toBe('Activo'); expect(ACTIONS.notificar.status).toBeNull();
  });
  it('nombre de variable de entorno', () => expect(envKeyName('c-romel')).toBe('TRUSTONIC_API_KEY_C_ROMEL'));
});

describe('trustonic service (con simulador)', () => {
  it('solo admin puede enrolar', async () => {
    const gw = createTrustonicSimulator();
    await expect(createTrustonicService(mkRepo({ role: 'agent', tenant_id: 't1' }), gw, {}).enroll('x', 't1', [])).rejects.toMatchObject({ status: 403 });
    expect(gw.enroll).not.toHaveBeenCalled();
    await createTrustonicService(mkRepo(admin), gw, {}).enroll('a', 't1', [{ imei: '1' }]);
    expect(gw.enroll).toHaveBeenCalledWith('t1', [{ imei: '1' }], 'a');
  });
  it('exige actor y tenantId', async () => {
    const s = createTrustonicService(mkRepo(admin), createTrustonicSimulator(), {});
    await expect(s.keyInfo(undefined, 't1')).rejects.toMatchObject({ status: 403 });
    await expect(s.keyInfo('a', undefined)).rejects.toMatchObject({ status: 400 });
  });
  it('keyInfo nunca expone la clave, solo últimos 4', async () => {
    const repo = mkRepo(admin, { keyInfo: vi.fn(async () => ({ configured: 1, trustonic_key_last4: 'abcd' })) });
    const r = await createTrustonicService(repo, createTrustonicSimulator(), {}).keyInfo('a', 't1');
    expect(r).toMatchObject({ configured: true, source: 'database', last4: 'abcd' });
    expect(JSON.stringify(r)).not.toMatch(/api_key/);
  });
  it('rechaza una clave que no pertenece al tenant', async () => {
    const gw = createTrustonicSimulator({ verifyKey: vi.fn(async () => ({ tenants: ['otro'] })) });
    await expect(createTrustonicService(mkRepo(admin), gw, {}).saveKey('a', 't1', 'x'.repeat(20))).rejects.toMatchObject({ status: 400 });
    expect(gw.saveKey).not.toHaveBeenCalled();
  });
  it('guarda la clave válida y devuelve last4', async () => {
    const gw = createTrustonicSimulator();
    const r = await createTrustonicService(mkRepo(admin), gw, {}).saveKey('a', 't1', `${'x'.repeat(16)}WXYZ`);
    expect(r).toEqual({ success: true, last4: 'WXYZ' });
  });
  it('acción lock: llama al proveedor, actualiza estado y registra', async () => {
    const gw = createTrustonicSimulator(); const repo = mkRepo(admin);
    const r = await createTrustonicService(repo, gw, {}).act('t1', { action: 'lock', imei: '123' });
    expect(gw.lock).toHaveBeenCalledWith('t1', '123', 'Dispositivo bloqueado por falta de pago');
    expect(repo.setStatus).toHaveBeenCalledWith('123', 'Bloqueado');
    expect(repo.logAction).toHaveBeenCalled();
    expect(r.status).toBe('Bloqueado');
  });
  it('si el proveedor no confirma: 502 y no toca estado local', async () => {
    const gw = createTrustonicSimulator({ unlock: vi.fn(async () => ({ success: false, message: 'nope' })) }); const repo = mkRepo(admin);
    await expect(createTrustonicService(repo, gw, {}).act('t1', { action: 'unlock', imei: '1' })).rejects.toMatchObject({ status: 502, body: { success: false } });
    expect(repo.setStatus).not.toHaveBeenCalled(); expect(repo.logAction).not.toHaveBeenCalled();
  });
  it('si el proveedor lanza, también 502', async () => {
    const gw = createTrustonicSimulator({ activate: vi.fn(async () => { throw new Error('red'); }) });
    await expect(createTrustonicService(mkRepo(admin), gw, {}).act('t1', { action: 'activate', imei: '1' })).rejects.toMatchObject({ status: 502 });
  });
  it('validaciones: imei requerido y acción inválida', async () => {
    const s = createTrustonicService(mkRepo(admin), createTrustonicSimulator(), {});
    await expect(s.act('t1', { action: 'lock' })).rejects.toMatchObject({ status: 400 });
    await expect(s.act('t1', { action: 'explotar', imei: '1' })).rejects.toMatchObject({ status: 400 });
  });
});
