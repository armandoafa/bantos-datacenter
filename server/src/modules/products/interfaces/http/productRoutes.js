import express from 'express';
import { asyncHandler } from '../../../../shared/http/asyncHandler.js';

const scopeOf = (req) => (req.auth && String(req.auth.role).toLowerCase() !== 'superadmin' ? req.auth.tenantId : null);

export const createProductRouter = (s) => {
  const r = express.Router();
  r.get('/', asyncHandler(async (req, res) => res.json(await s.list(scopeOf(req) || req.query.tenantId, req.query))));
  r.post('/', asyncHandler(async (req, res) => res.json(await s.create(scopeOf(req) || req.body.tenantId, req.body.username, req.body.productData || {}))));
  r.put('/:id', asyncHandler(async (req, res) => res.json(await s.update(scopeOf(req) || req.body.tenantId, req.body.username, req.params.id, req.body.productData || {}))));
  r.delete('/:id', asyncHandler(async (req, res) => res.json(await s.remove(scopeOf(req) || req.query.tenantId, req.params.id))));
  return r;
};
