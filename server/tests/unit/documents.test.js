import { describe, it, expect } from 'vitest';
import express from 'express';
import { createDocumentsRouter } from '../../src/modules/documents/interfaces/http/documentsRoutes.js';

const withServer = async (fn) => {
  const app = express(); app.use(express.json());
  const pool = { query: async () => [[]] };
  app.use('/api/backoffice', createDocumentsRouter({ pool, upload: { single: () => (q, s, n) => n() }, signedDir: '/tmp' }));
  const server = await new Promise((r) => { const sv = app.listen(0, () => r(sv)); });
  const base = `http://127.0.0.1:${server.address().port}/api/backoffice`;
  try { return await fn(base); } finally { server.close(); }
};
const j = async (res) => ({ status: res.status, body: await res.json() });
const H = { 'Content-Type': 'application/json' };

describe('documents module', () => {
  it('sesión de escaneo: crear, subir imagen y consultar', async () => {
    await withServer(async (b) => {
      const c = await j(await fetch(`${b}/scan-session/create`, { method: 'POST', headers: H, body: JSON.stringify({ clientName: 'Ana', tenantId: 't-a' }) }));
      expect(c.body.success).toBe(true);
      const id = c.body.sessionId;
      await fetch(`${b}/scan-session/${id}/upload`, { method: 'POST', headers: H, body: JSON.stringify({ field: 'selfie', image: 'IMG' }) });
      const g = await j(await fetch(`${b}/scan-session/${id}`));
      expect(g.body.session.selfie).toBe('IMG');
      expect(g.body.session.clientName).toBe('Ana');
    });
  });
  it('sesión inexistente devuelve 404', async () => {
    await withServer(async (b) => {
      expect((await fetch(`${b}/scan-session/NOPE`)).status).toBe(404);
    });
  });
  it('import-and-sign exige archivo y firma', async () => {
    await withServer(async (b) => {
      const r = await j(await fetch(`${b}/contracts/import-and-sign`, { method: 'POST', headers: H, body: '{}' }));
      expect(r.status).toBe(400);
    });
  });
});
