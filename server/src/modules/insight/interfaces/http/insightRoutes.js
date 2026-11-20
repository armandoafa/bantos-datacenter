import express from 'express';
import { asyncHandler } from '../../../../shared/http/asyncHandler.js';

export const createInsightRouter = (s, hub, uploadStatement) => {
  const r = express.Router();

  r.get('/stream', (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();
    hub.add(res);
    const heartbeat = setInterval(() => {
      try { res.write(': heartbeat\n\n'); } catch (e) { clearInterval(heartbeat); }
    }, 15000);
    req.on('close', () => { clearInterval(heartbeat); hub.remove(res); });
  });

  r.get('/tenants', asyncHandler(async (req, res) => res.json(await s.tenants())));
  r.get('/clearing', asyncHandler(async (req, res) => res.json(await s.clearing(req.query.tenantId))));
  r.post('/clearing/reconcile', uploadStatement, asyncHandler(async (req, res) => res.json(await s.reconcile(req.file))));
  r.get('/dashboard', asyncHandler(async (req, res) => res.json(await s.dashboard(req.query.tenantId))));
  r.get('/reports', asyncHandler(async (req, res) => res.json(await s.reports(req.query))));
  r.get('/trustonic-stats', asyncHandler(async (req, res) => res.json(await s.trustonicStats(req.query.tenantId))));
  // El error de sincronización conserva su forma { success:false, message }
  r.post('/trustonic-sync', async (req, res) => {
    try { res.json(await s.syncTrustonic()); }
    catch (e) {
      console.error('Error al iniciar sincronización de Trustonic:', e);
      res.status(e.status || 500).json(e.body || { success: false, message: e.message });
    }
  });
  return r;
};
