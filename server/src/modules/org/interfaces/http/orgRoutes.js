// Interfaces/HTTP: traduce HTTP <-> casos de uso. Sin SQL ni reglas de negocio.
import express from 'express';
import { asyncHandler } from '../../../../shared/http/asyncHandler.js';

const createOrgRouter = (service) => {
  const router = express.Router();
  router.get('/', asyncHandler(async (req, res) => res.json(await service.list(req.query.tenantId))));
  router.post('/', asyncHandler(async (req, res) => res.json(await service.create(req.body.tenantId, req.body))));
  router.put('/:id', asyncHandler(async (req, res) => res.json(await service.update(req.body.tenantId, req.params.id, req.body))));
  router.delete('/:id', asyncHandler(async (req, res) => res.json(await service.remove(req.query.tenantId, req.params.id))));
  return router;
};

export { createOrgRouter };
