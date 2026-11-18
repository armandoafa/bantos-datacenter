import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import mysql from 'mysql2/promise';
import { inject } from 'vitest';
import { get, post, put, del } from '../helpers/api.js';

const T = 't-a';
const db = () => mysql.createConnection({ host: '127.0.0.1', port: inject('dbPort'), user: inject('dbUser'), database: 'bantos_test' });

describe('Transferencias de inventario', () => {
  let storeA, storeB, userId, invIds = [];

  beforeAll(async () => {
    const c = await db();
    userId = (await c.query("SELECT id FROM users WHERE username='admin.a'"))[0][0].id;
    storeA = (await post('/api/backoffice/org-structure', { tenantId: T, name: 'Tienda TA', type: 'Tienda', administrator: 'x' })).data.id;
    storeB = (await post('/api/backoffice/org-structure', { tenantId: T, name: 'Tienda TB', type: 'Tienda', administrator: 'x' })).data.id;
    for (const n of [1, 2]) {
      const [r] = await c.query("INSERT INTO inventory (tenant_id, upya_id, serial_number, model, status, store_id) VALUES (?,?,?,?,?,?)", [T, `inv-tr-${n}`, `35${n}000000000000`, 'M', 'Available', storeA]);
      invIds.push(r.insertId);
    }
    await c.end();
  });

  afterAll(async () => {
    const c = await db();
    await c.query('DELETE FROM inventory_transfer_items WHERE inventory_id IN (?)', [invIds]);
    await c.query('DELETE FROM inventory_transfers WHERE tenant_id = ? AND user_id = ?', [T, userId]);
    await c.query('DELETE FROM inventory WHERE id IN (?)', [invIds]);
    await c.query('DELETE FROM org_structure WHERE id IN (?, ?)', [storeA, storeB]);
    await c.end();
  });

  const store = async (id) => { const c = await db(); const [[r]] = await c.query('SELECT store_id FROM inventory WHERE id = ?', [id]); await c.end(); return r.store_id; };

  it('valida datos obligatorios', async () => {
    expect((await post('/api/backoffice/inventory/transfer', { tenantId: T, originStoreId: storeA, inventoryIds: [] })).status).toBe(400);
    expect((await post('/api/backoffice/inventory/transfer', { tenantId: T, originStoreId: storeA, destStoreId: storeB, inventoryIds: invIds })).status).toBe(400);
  });

  let transferId;
  it('transfiere equipos y registra el movimiento', async () => {
    const r = await post('/api/backoffice/inventory/transfer', { tenantId: T, originStoreId: storeA, destStoreId: storeB, inventoryIds: invIds, userId });
    expect(r.status).toBe(200);
    transferId = r.data.transferId;
    expect(await store(invIds[0])).toBe(storeB);
    const list = await get('/api/backoffice/inventory/transfers', { query: { tenantId: T, role: 'admin' } });
    expect(list.status).toBe(200);
  });

  it('revierte la transferencia y no permite revertirla dos veces', async () => {
    const r = await post(`/api/backoffice/inventory/transfers/${transferId}/revert`, { tenantId: T, userId });
    expect(r.status).toBe(200);
    expect(await store(invIds[0])).toBe(storeA);
    const again = await post(`/api/backoffice/inventory/transfers/${transferId}/revert`, { tenantId: T, userId });
    expect(again.status).toBe(500);
    expect(again.data.error).toMatch(/ya ha sido revertida/);
  });

  it('con tienda central solo ella puede originar transferencias', async () => {
    await put(`/api/backoffice/org-structure/${storeA}`, { tenantId: T, name: 'Tienda TA', type: 'Tienda', administrator: 'x', is_central_store: true });
    const bad = await post('/api/backoffice/inventory/transfer', { tenantId: T, originStoreId: storeB, destStoreId: storeA, inventoryIds: invIds, userId });
    expect(bad.status).toBe(403);
    const ok = await post('/api/backoffice/inventory/transfer', { tenantId: T, originStoreId: storeA, destStoreId: storeB, inventoryIds: invIds, userId });
    expect(ok.status).toBe(200);
    await put(`/api/backoffice/org-structure/${storeA}`, { tenantId: T, name: 'Tienda TA', type: 'Tienda', administrator: 'x', is_central_store: false });
  });

  it('no revierte transferencias de otro tenant', async () => {
    const r = await post(`/api/backoffice/inventory/transfers/${transferId}/revert`, { tenantId: 't-b', userId });
    expect(r.status).toBe(500);
    expect(r.data.error).toMatch(/no encontrada/);
  });
});

describe('Finiquito (settlement)', () => {
  let clientId, contractId;

  it('prepara cliente y contrato', async () => {
    await post('/api/backoffice/clients', { tenantId: T, first_name: 'Fin', last_name: 'Iquito', email: 'fin@test.local', phone: '5500000001', role: 'admin' });
    const list = await get('/api/backoffice/clients', { query: { tenantId: T, role: 'admin' } });
    clientId = list.data.find(c => c.first_name === 'Fin').upya_id;
    const r = await post('/api/backoffice/contracts', { tenantId: T, client_id: clientId, product_name: 'P', deal_name: 'D', total_value: 1000, paid_value: 0, status: 'Signed', contract_number: 'CN-FIN', imei: '333333333333333' });
    expect(r.status).toBe(200);
    const cs = await get('/api/backoffice/contracts', { query: { tenantId: T, role: 'admin' } });
    contractId = cs.data.find(x => x.contract_number === 'CN-FIN').upya_id;
  });

  it('la cotización calcula saldo con los pagos validados', async () => {
    let q = await get(`/api/backoffice/contracts/${contractId}/settlement-quote`, { query: { tenantId: T } });
    expect(q.status).toBe(200);
    expect(q.data).toMatchObject({ total_value: 1000, paid_amount: 0, remaining_balance: 1000 });
    await post('/api/backoffice/payments', { tenantId: T, contract_id: contractId, client_id: clientId, amount: 300, method: 'Cash', status: 'COMPLETED' });
    q = await get(`/api/backoffice/contracts/${contractId}/settlement-quote`, { query: { tenantId: T } });
    expect(q.data.remaining_balance).toBeLessThanOrEqual(1000);
  });

  it('cotización de contrato inexistente o de otro tenant da 404', async () => {
    expect((await get(`/api/backoffice/contracts/${contractId}/settlement-quote`, { query: { tenantId: 't-b' } })).status).toBe(404);
    expect((await get('/api/backoffice/contracts/NOPE/settlement-quote', { query: { tenantId: T } })).status).toBe(404);
  });

  it('el finiquito registra el pago, marca SETTLED y deja log (sin tocar Trustonic)', async () => {
    const r = await post(`/api/backoffice/contracts/${contractId}/settle`, { tenantId: T, amount: 700, discount_amount: 0, method: 'Efectivo' });
    expect(r.status).toBe(200);
    expect(r.data.payment_id).toMatch(/^SETTLE-/);
    const c = await db();
    const [[ct]] = await c.query('SELECT status FROM contract_history WHERE upya_id = ? AND tenant_id = ?', [contractId, T]);
    expect(ct.status).toBe('SETTLED');
    const [[p]] = await c.query('SELECT is_settlement, amount FROM payments WHERE upya_id = ?', [r.data.payment_id]);
    expect(p.is_settlement).toBe(1);
    const [[{ n }]] = await c.query("SELECT COUNT(*) n FROM operation_logs WHERE process_type='CONTRACT_SETTLEMENT' AND tenant_id = ?", [T]);
    expect(n).toBeGreaterThan(0);
    await c.end();
  });

  it('no finiquita contratos de otro tenant', async () => {
    expect((await post(`/api/backoffice/contracts/${contractId}/settle`, { tenantId: 't-b', amount: 1 })).status).toBe(404);
  });
});
