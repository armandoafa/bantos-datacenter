import { describe, it, expect } from 'vitest';
import { get, post, put, del } from '../helpers/api.js';

describe('Planes de pago (módulo por capas)', () => {
  it('CRUD con valores por defecto y aislamiento por tenant', async () => {
    const c = await post('/api/backoffice/payment-plans', { tenantId: 't-a', planData: { name: 'Plan 24Q', product_name: 'X', total_cost: 5000 } });
    expect(c.data.id).toMatch(/^PLAN-/);
    const l = await get('/api/backoffice/payment-plans', { query: { tenantId: 't-a' } });
    expect(l.data.find(p => p.upya_id === c.data.id)).toMatchObject({ type: 'PAYG', status: 'Active', credit_period_months: 12 });
    expect((await get('/api/backoffice/payment-plans', { query: { tenantId: 't-b' } })).data.some(p => p.upya_id === c.data.id)).toBe(false);
    await put(`/api/backoffice/payment-plans/${c.data.id}`, { tenantId: 't-a', planData: { name: 'Editado', product_name: 'X' } });
    expect((await get('/api/backoffice/payment-plans', { query: { tenantId: 't-a' } })).data.find(p => p.upya_id === c.data.id).name).toBe('Editado');
    await del(`/api/backoffice/payment-plans/${c.data.id}`, { query: { tenantId: 't-a' } });
    expect((await get('/api/backoffice/payment-plans', { query: { tenantId: 't-a' } })).data.some(p => p.upya_id === c.data.id)).toBe(false);
  });
});
