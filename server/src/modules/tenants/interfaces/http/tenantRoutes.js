import express from 'express';
import { asyncHandler } from '../../../../shared/http/asyncHandler.js';

// Listado público (selector de login): solo nombres de tenants activos.
export const createPublicTenantRouter = (service) => {
  const r = express.Router();
  r.get('/', asyncHandler(async (_req, res) => res.json(await service.listPublic())));
  return r;
};

// Administración de tenants: protegida por la política de rol /superadmin/* del middleware de autenticación.
export const createSuperadminTenantRouter = (service) => {
  const r = express.Router();
  r.get('/', asyncHandler(async (_req, res) => res.json(await service.list())));
  r.get('/stats', asyncHandler(async (_req, res) => res.json(await service.stats())));
  r.post('/', asyncHandler(async (req, res) => res.json(await service.create(req.body))));
  r.put('/:tenantId', asyncHandler(async (req, res) => res.json(await service.update(req.params.tenantId, req.body))));
  r.delete('/:tenantId', asyncHandler(async (req, res) => res.json(await service.remove(req.params.tenantId))));
  return r;
};
