import { describe, it, expect } from 'vitest';
import { isCentralFlag, buildOrgUnit } from '../../src/modules/org/domain/orgUnit.js';
import { createOrgService } from '../../src/modules/org/application/orgService.js';

describe('dominio org', () => {
  it('interpreta el flag de tienda central', () => {
    expect([true, 1, 'true'].every(isCentralFlag)).toBe(true);
    expect([false, 0, 'false', undefined, null].some(isCentralFlag)).toBe(false);
  });
  it('normaliza la unidad', () => {
    expect(buildOrgUnit({ name: 'T', type: 'Tienda', is_central_store: 'true' })).toMatchObject({ parentId: null, userId: null, isCentral: true });
  });
  it('el servicio usa el repositorio inyectado (sin BD)', async () => {
    const calls = [];
    const svc = createOrgService({ create: async (...a) => { calls.push(a); return 7; } });
    const r = await svc.create('t-a', { name: 'X', type: 'Tienda', upya_id: 'u1' });
    expect(r).toEqual({ id: 7, upya_id: 'u1' });
    expect(calls[0][0]).toBe('t-a');
  });
});
