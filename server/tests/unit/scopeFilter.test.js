import { describe, it, expect } from 'vitest';
import { getScopeFilter } from '../../src/shared/auth/scopeFilter.js';

const f = (role, alias = 'ch', extra = {}) => getScopeFilter('t', 7, role, extra.orgId ?? null, extra.scopeRole ?? null, alias, extra.storeId ?? null, 'u');

describe('getScopeFilter (visibilidad por rol)', () => {
  it('admin/superadmin/director sin org ven todo', async () => {
    for (const r of ['admin', 'superadmin', 'director']) expect(await f(r)).toEqual({ filter: '1=1', params: [] });
  });
  it('agente con tienda: contratos y pagos solo los propios', async () => {
    expect(await f('agent', 'ch', { storeId: 3 })).toEqual({ filter: 'ch.created_by_user_id = ?', params: [7] });
    expect(await f('agent', 'p', { storeId: 3 })).toEqual({ filter: 'p.created_by_user_id = ?', params: [7] });
  });
  it('vendedor con tienda ve lo de su tienda', async () => {
    expect(await f('seller', 'ch', { storeId: 3 })).toEqual({ filter: 'ch.store_id = ?', params: [3] });
  });
  it('inventario de agente: lo asignado a él y el stock libre de su tienda', async () => {
    const r = await f('agent', 'i', { storeId: 3 });
    expect(r.params).toEqual([3, 7, 7]); expect(r.filter).toMatch(/assigned_to_user_id IS NULL/);
  });
  it('manager con tienda: su tienda o sin tienda', async () => {
    expect(await f('manager', 'ch', { storeId: 3 })).toEqual({ filter: '(ch.store_id = ? OR ch.store_id IS NULL)', params: [3] });
  });
  it('STAFF solo ve lo que creó; en usuarios/logs se limita a sí mismo', async () => {
    expect(await f('manager', 'ch', { scopeRole: 'STAFF', orgId: 1 })).toEqual({ filter: 'ch.created_by_user_id = ?', params: [7] });
    expect(await f('manager', 'ol', { scopeRole: 'STAFF', orgId: 1 })).toEqual({ filter: 'ol.user_id = ?', params: [7] });
    expect(await f('manager', 'u', { scopeRole: 'STAFF', orgId: 1 })).toEqual({ filter: 'u.id = ?', params: [7] });
  });
  it('MANAGER de org usa árbol recursivo con la org dos veces', async () => {
    const r = await f('manager', 'ch', { scopeRole: 'MANAGER', orgId: 5 });
    expect(r.params).toEqual([5, 5]); expect(r.filter).toMatch(/WITH RECURSIVE/);
  });
  it('fallback seguro: inventario sin rol no ve nada; resto solo lo propio', async () => {
    expect(await f('desconocido', 'i')).toEqual({ filter: '1=0', params: [] });
    expect(await f('desconocido', 'ch')).toEqual({ filter: 'ch.created_by_user_id = ?', params: [7] });
  });
});
