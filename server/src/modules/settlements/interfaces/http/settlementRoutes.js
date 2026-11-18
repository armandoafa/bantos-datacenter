import express from 'express';
import { asyncHandler } from '../../../../shared/http/asyncHandler.js';

const scopeOf = (req) => (req.auth && String(req.auth.role).toLowerCase() !== 'superadmin' ? req.auth.tenantId : null);

export const createSettlementRouter = (s) => {
  const r = express.Router();
  r.get('/:id/settlement-quote', asyncHandler(async (req, res) => res.json(await s.quote(scopeOf(req) || req.query.tenantId, req.params.id))));
  r.post('/:id/settle', asyncHandler(async (req, res) => res.json(await s.settle(scopeOf(req) || req.body?.tenantId, req.params.id, req.body))));
  return r;
};
