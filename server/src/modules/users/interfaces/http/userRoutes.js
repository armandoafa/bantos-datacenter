import express from 'express';
import { asyncHandler } from '../../../../shared/http/asyncHandler.js';

// El tenant de un usuario no superadmin sale del token; sin token (transición) se usa lo que envía el cliente.
const scopeOf = (req) => (req.auth && String(req.auth.role).toLowerCase() !== 'superadmin' ? req.auth.tenantId : null);

export const createUserRouter = (service) => {
  const r = express.Router();
  r.get('/', asyncHandler(async (req, res) =>
    res.json(await service.list(scopeOf(req) || req.query.tenantId, { role: req.query.role, userId: req.query.userId }))));
  r.post('/', asyncHandler(async (req, res) => res.json(await service.create(scopeOf(req) || req.body.tenantId, req.body))));
  r.put('/:id', asyncHandler(async (req, res) => res.json(await service.update(scopeOf(req) || req.body.tenantId, req.params.id, req.body))));
  r.delete('/:id', asyncHandler(async (req, res) => res.json(await service.remove(scopeOf(req) || req.query.tenantId, req.params.id))));
  return r;
};
