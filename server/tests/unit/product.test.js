import { describe, it, expect } from 'vitest';
import { matchesProduct, attachStock, inStock, isSellerView, buildProduct, isCentralStoreName } from '../../src/modules/products/domain/product.js';
import { createProductService } from '../../src/modules/products/application/productService.js';
import { buildPlan } from '../../src/modules/paymentPlans/domain/plan.js';

describe('dominio productos', () => {
  it('coincide modelo con nombre', () => {
    expect(matchesProduct('Galaxy S23', 'galaxy s23')).toBe(true);
    expect(matchesProduct('Samsung Galaxy S23 Ultra', 'Galaxy S23')).toBe(true);
    expect(matchesProduct('Samsung A54 5G Negro', 'Galaxy A54 Samsung')).toBe(true);
    expect(matchesProduct('iPhone', 'Galaxy')).toBe(false);
    expect(matchesProduct(null, 'x')).toBe(false);
  });
  it('suma stock por modelo y variante, y filtra sin stock', () => {
    const prods = [{ name: 'Galaxy S23', variant: '128' }, { name: 'Galaxy S23', variant: '256' }];
    const r = attachStock(prods, [{ model: 'Galaxy S23', variant: '128', count: 3 }, { model: 'Galaxy S23', variant: '128 ', count: 2 }]);
    expect(r.map((p) => p.stock_available)).toEqual([5, 0]);
    expect(inStock(r)).toHaveLength(1);
  });
  it('vista de vendedor y tienda central', () => {
    expect(isSellerView({ role: 'agent' }) && isSellerView({ scopeRole: 'STAFF' }) && !isSellerView({ role: 'admin' })).toBe(true);
    expect(isCentralStoreName('Tienda Central')).toBe(true);
  });
  it('normaliza producto y plan', () => {
    expect(buildProduct({ name: 'P', nonSerialized: true })).toMatchObject({ isSerialized: false, status: 'Active', baseValue: 0 });
    expect(buildPlan({ name: 'X' })).toMatchObject({ type: 'PAYG', creditPeriodMonths: 12 });
  });
  it('tienda no central solo ve productos con stock; central ve todos (sin BD)', async () => {
    const repo = {
      list: async () => [{ name: 'A', variant: null }, { name: 'B', variant: null }],
      scopedInventoryCounts: async () => [{ model: 'A', variant: null, count: 1 }],
      orgName: async (id) => (id === '1' ? 'Tienda Central' : 'Sucursal'),
    };
    const svc = createProductService(repo, async () => ({ filter: '1=1', params: [] }));
    expect(await svc.list('t', { role: 'admin', orgId: '2' })).toHaveLength(1);
    expect(await svc.list('t', { role: 'admin', orgId: '1' })).toHaveLength(2);
  });
});
