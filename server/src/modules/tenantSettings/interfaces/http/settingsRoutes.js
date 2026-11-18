import express from 'express';
import { asyncHandler } from '../../../../shared/http/asyncHandler.js';

// El tenant de un usuario no superadmin sale del token; sin token (transición) se usa lo que envía el cliente.
const scopeOf = (req) => (req.auth && String(req.auth.role).toLowerCase() !== 'superadmin' ? req.auth.tenantId : null);

export const createSettingsRouter = (service) => {
  const r = express.Router();
  r.get('/', asyncHandler(async (req, res) => res.json(await service.get(scopeOf(req) || req.query.tenantId))));
  r.post('/', asyncHandler(async (req, res) => res.json(await service.save(scopeOf(req) || req.body?.tenantId, req.body || {}))));
  return r;
};
