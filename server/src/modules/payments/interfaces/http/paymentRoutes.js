import express from 'express';
import { asyncHandler } from '../../../../shared/http/asyncHandler.js';

const scopeOf = (req) => (req.auth && String(req.auth.role).toLowerCase() !== 'superadmin' ? req.auth.tenantId : null);
const tq = (req) => scopeOf(req) || req.query.tenantId;
const tb = (req) => scopeOf(req) || req.body?.tenantId;

export const createPaymentRouter = (s) => {
  const r = express.Router();
  r.get('/', asyncHandler(async (req, res) => res.json(await s.list(tq(req), req.query))));
  r.get('/:id/status', asyncHandler(async (req, res) => res.json(await s.status(tq(req), req.params.id))));
  r.post('/:id/trustonic-reload', asyncHandler(async (req, res) => res.json(await s.retryReload(tb(req), req.params.id, req.body.imei))));
  r.post('/', asyncHandler(async (req, res) => res.json(await s.create(tb(req), req.body))));
  r.put('/:id', asyncHandler(async (req, res) => res.json(await s.update(tb(req), req.params.id, req.body))));
  return r;
};
