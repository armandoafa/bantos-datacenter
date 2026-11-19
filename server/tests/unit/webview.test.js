import { describe, it, expect } from 'vitest';
import express from 'express';
import { createWebviewRouter } from '../../src/modules/webview/interfaces/http/webviewRoutes.js';

const mk = (over = {}) => {
  const calls = [];
  const pool = { query: async (sql) => { calls.push(sql); return [[]]; } };
  const gateway = { createCardPayCustomer: async () => ({ message: { id: 'C1' } }), assignCardToCustomer: async () => ({ message: { id: 'PM1' } }), directCharge: async () => ({ message: { external_id: 'E1', redirection_url: 'u' } }), recurringCharge: async () => ({ message: { external_id: 'E2', result_code: '00' } }) };
  const events = [];
  const app = express(); app.use(express.json());
  app.use('/api/webview', createWebviewRouter({ pool, gateway: { ...gateway, ...over }, trustonic: { validateDevice: async () => ({ success: true, device: { imei: '1' } }) }, notify: (e) => events.push(e), responseCodeName: () => 'ERR' }));
  return { app, events };
};

const send = async (app, url, body) => {
  const server = await new Promise((r) => { const sv = app.listen(0, () => r(sv)); });
  try {
    const res = await fetch(`http://127.0.0.1:${server.address().port}${url}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    return { status: res.status, body: await res.json() };
  } finally { server.close(); }
};
const request = (app) => ({ post: (url) => ({ send: (b) => send(app, url, b) }) });

describe('webview module', () => {
  it('rechaza sin source=datacenter', async () => {
    const { app } = mk();
    const r = await request(app).post('/api/webview/card-payments/create-customer').send({});
    expect(r.status).toBe(400);
  });
  it('validate-device exige contraseña', async () => {
    const { app } = mk();
    expect((await request(app).post('/api/webview/validate-device').send({ imei: '1' })).status).toBe(401);
  });
  it('create-customer crea y devuelve id', async () => {
    const { app } = mk();
    const r = await request(app).post('/api/webview/card-payments/create-customer').send({ source: 'datacenter', first_name: 'a', last_name: 'b', email: 'e', phone: 'p', username: 'u' });
    expect(r.body).toEqual({ success: true, customer_id: 'C1', from_cache: false });
  });
  it('transactions directo devuelve PENDING_3DS y notifica', async () => {
    const { app, events } = mk();
    const r = await request(app).post('/api/webview/card-payments/transactions').send({ source: 'datacenter', customer_id: 'C1', payment_method: 'pm', amount: '10' });
    expect(r.body.status).toBe('PENDING_3DS');
    expect(events[0].txId).toBe('E1');
  });
});
