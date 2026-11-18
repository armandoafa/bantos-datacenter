import { describe, it, expect } from 'vitest';
import { get, post } from '../helpers/api.js';

describe('Inventario y productos', () => {
  it('agrega un IMEI al inventario y aparece solo en su tenant', async () => {
    const add = await post('/api/backoffice/inventory', { tenantId: 't-a', serialNumber: '111111111111111', model: 'Phone X', variant: '128GB', status: 'UNASSIGNED' });
    expect(add.status).toBe(200);
    const a = await get('/api/backoffice/inventory', { query: { tenantId: 't-a', role: 'admin' } });
    const b = await get('/api/backoffice/inventory', { query: { tenantId: 't-b', role: 'admin' } });
    expect(a.data.map(i => i.serial_number)).toContain('111111111111111');
    expect(b.data.map(i => i.serial_number)).not.toContain('111111111111111');
  });

  it('rechaza inventario sin número de serie', async () => {
    const r = await post('/api/backoffice/inventory', { tenantId: 't-a', model: 'X' });
    expect(r.status).toBe(400);
  });

  it('crea y lista productos por tenant', async () => {
    const r = await post('/api/backoffice/products', { username: 'admin.a', tenantId: 't-a', productData: { name: 'Prod A', model: 'M1', category: 'Handset', manufacturer: 'ACME', productReference: 'REF-A1', lockable: true, base_value: 100 } });
    expect(r.status).toBe(200);
    const list = await get('/api/backoffice/products', { query: { tenantId: 't-a' } });
    expect(list.data.map(p => p.name)).toContain('Prod A');
    const other = await get('/api/backoffice/products', { query: { tenantId: 't-b' } });
    expect(other.data.map(p => p.name)).not.toContain('Prod A');
  });
});

describe('Inventario: alcance por rol (hoy lo decide el navegador vía query; pasa a JWT en la Fase 1)', () => {
  it('sin rol informado no devuelve inventario', async () => {
    const r = await get('/api/backoffice/inventory', { query: { tenantId: 't-a' } });
    expect(r.status).toBe(200);
    expect(r.data).toEqual([]);
  });
});
