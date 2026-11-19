import { describe, it, expect } from 'vitest';
import express from 'express';
import { createSupportRouter } from '../../src/modules/support/interfaces/http/supportRoutes.js';

const call = async (pool, body) => {
  const app = express(); app.use(express.json());
  app.use('/api/support', createSupportRouter({ pool }));
  const server = await new Promise((r) => { const sv = app.listen(0, () => r(sv)); });
  try {
    const res = await fetch(`http://127.0.0.1:${server.address().port}/api/support/chat`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    return { status: res.status, body: await res.json() };
  } finally { server.close(); }
};

describe('support module', () => {
  it('rechaza mensajes inválidos', async () => {
    const r = await call({ query: async () => [[{ t: 0 }]] }, { messages: 'x' });
    expect(r.status).toBe(400);
  });
  it('responde el saludo', async () => {
    const r = await call({ query: async () => [[{ t: 0 }]] }, { messages: [{ content: 'hola' }], tenantId: 't-a' });
    expect(r.body.content).toContain('Agente de Soporte');
  });
  it('cuenta contratos del mes del tenant', async () => {
    const r = await call({ query: async () => [[{ t: 7 }]] }, { messages: [{ content: 'cuántos contrato este mes' }], tenantId: 't-a' });
    expect(r.body.content).toContain('**7**');
  });
});
