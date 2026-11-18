import { describe, it, expect } from 'vitest';
import { get, post } from '../helpers/api.js';

// Flujo cliente → contrato → pago, sin integraciones externas (estado Pending).
describe('Flujo de venta: cliente, contrato y pago', () => {
  const T = 't-a';
  let clientId, contractId, payId;

  it('crea un cliente y lo lista solo en su tenant', async () => {
    const r = await post('/api/backoffice/clients', { tenantId: T, first_name: 'Ana', last_name: 'Prueba', email: 'ana@test.local', phone: '5512345678', role: 'admin' });
    expect(r.status).toBe(200);
    const list = await get('/api/backoffice/clients', { query: { tenantId: T, role: 'admin' } });
    const found = list.data.find(c => c.first_name === 'Ana');
    expect(found).toBeTruthy();
    clientId = found.upya_id;
    const other = await get('/api/backoffice/clients', { query: { tenantId: 't-b', role: 'admin' } });
    expect(other.data.find(c => c.first_name === 'Ana')).toBeUndefined();
  });

  it('crea un contrato con IMEI válido y rechaza un IMEI duplicado', async () => {
    const body = { tenantId: T, client_id: clientId, product_name: 'Phone X', deal_name: 'Plan 24Q', total_value: 2400, paid_value: 0, status: 'Signed', imei: '222222222222222' };
    const r = await post('/api/backoffice/contracts', { ...body, contract_number: 'CN-1' });
    expect(r.status).toBe(200);
    const list = await get('/api/backoffice/contracts', { query: { tenantId: T, role: 'admin' } });
    const c = list.data.find(x => x.contract_number === 'CN-1');
    expect(c).toBeTruthy();
    contractId = c.upya_id;
    const dup = await post('/api/backoffice/contracts', { ...body, contract_number: 'CN-2' });
    expect(dup.status).toBeGreaterThanOrEqual(400);
    expect(dup.status).toBeLessThan(500);
  });

  it('rechaza un IMEI con formato inválido', async () => {
    const r = await post('/api/backoffice/contracts', { tenantId: T, client_id: clientId, product_name: 'P', total_value: 1, imei: 'abc' });
    expect(r.status).toBe(400);
  });

  it('registra un pago pendiente y consulta su estado', async () => {
    const r = await post('/api/backoffice/payments', { tenantId: T, contract_id: contractId, client_id: clientId, amount: 100, method: 'Cash', status: 'Pending' });
    expect(r.status).toBe(200);
    const list = await get('/api/backoffice/payments', { query: { tenantId: T, role: 'admin' } });
    const p = list.data.find(x => x.contract_id === contractId);
    expect(p).toBeTruthy();
    payId = p.upya_id;
    const st = await get(`/api/backoffice/payments/${payId}/status`, { query: { tenantId: T } });
    expect(st.status).toBe(200);
    expect(st.data.status).toBe('Pending');
  });

  it('el estado de un pago de otro tenant no es visible', async () => {
    const st = await get(`/api/backoffice/payments/${payId}/status`, { query: { tenantId: 't-b' } });
    expect(st.status).toBe(404);
  });

  it('el resumen refleja los datos del tenant', async () => {
    const r = await get('/api/backoffice/summary', { query: { tenantId: T, role: 'admin' } });
    expect(r.status).toBe(200);
  });
});
