import express from 'express';
import { asyncHandler } from '../../../../shared/http/asyncHandler.js';

// El tenant de un usuario no superadmin sale del token; sin token (transición) se usa lo que envía el cliente.
const scopeOf = (req) => (req.auth && String(req.auth.role).toLowerCase() !== 'superadmin' ? req.auth.tenantId : null);
const tq = (req) => scopeOf(req) || req.query.tenantId;
const tb = (req) => scopeOf(req) || req.body?.tenantId;

export const createInventoryRouter = (s) => {
  const r = express.Router();
  r.get('/', asyncHandler(async (req, res) => res.json(await s.list(tq(req), req.query))));
  r.post('/', asyncHandler(async (req, res) => res.json(await s.create(tb(req), req.body))));
  r.post('/transfer', asyncHandler(async (req, res) => res.json(await s.transfer(tb(req), req.body))));
  r.get('/transfers', asyncHandler(async (req, res) => res.json(await s.listTransfers(tq(req), req.query))));
  r.post('/transfers/:id/revert', asyncHandler(async (req, res) => res.json(await s.revertTransfer(tb(req), req.params.id, req.body.userId))));
  r.post('/assign', asyncHandler(async (req, res) => res.json(await s.assign(tb(req), req.body))));
  r.post('/unassign', asyncHandler(async (req, res) => res.json(await s.unassign(tb(req), req.body))));
  r.put('/:id', asyncHandler(async (req, res) => res.json(await s.update(tb(req), req.params.id, req.body))));
  return r;
};
