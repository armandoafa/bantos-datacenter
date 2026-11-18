import { describe, it, expect } from 'vitest';
import { cleanUsername, isRestrictedRole, normalizeScopeRole } from '../../src/modules/users/domain/user.js';
import { createUserService } from '../../src/modules/users/application/userService.js';

describe('dominio usuarios', () => {
  it('valida y limpia el nombre', () => {
    expect(cleanUsername('  ana ')).toBe('ana');
    expect(() => cleanUsername('  ')).toThrow(/requerido/);
  });
  it('roles restringidos y alcance por defecto', () => {
    expect(isRestrictedRole('agent') && isRestrictedRole('seller') && !isRestrictedRole('admin')).toBe(true);
    expect(normalizeScopeRole()).toBe('staff');
  });
  it('el servicio hashea con el puerto y rechaza duplicados (sin BD)', async () => {
    const repo = { existsByUsername: async (u) => u === 'dup', create: async (u) => u.passwordHash };
    const svc = createUserService(repo, { hash: async (p) => `h:${p}` });
    await expect(svc.create('t', { username: 'dup' })).rejects.toMatchObject({ status: 400 });
    expect((await svc.create('t', { username: 'nuevo', password: 'x' })).id).toBe('h:x');
  });
  it('no elimina si el usuario tiene transferencias', async () => {
    const svc = createUserService({ ownedBy: async () => true, countTransfers: async () => 2 }, {});
    await expect(svc.remove('t', 1)).rejects.toMatchObject({ status: 409 });
  });
});
