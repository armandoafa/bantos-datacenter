import express from 'express';
import { asyncHandler } from '../../../../shared/http/asyncHandler.js';

export const createLicenseRouters = (s) => {
  const licenses = express.Router();
  licenses.get('/', asyncHandler(async (req, res) => res.json(await s.list(req.query.tenant_id))));
  licenses.post('/generate', asyncHandler(async (req, res) => res.json(await s.generate(req.body))));
  licenses.put('/:id', asyncHandler(async (req, res) => res.json(await s.update(req.params.id, req.body))));
  licenses.delete('/:id', asyncHandler(async (req, res) => res.json(await s.remove(req.params.id))));

  const trustonicInventory = express.Router();
  trustonicInventory.get('/', asyncHandler(async (req, res) => res.json(await s.trustonicInventory())));
  trustonicInventory.get('/sync-status', (req, res) => res.json(s.syncStatus()));
  trustonicInventory.post('/sync', asyncHandler(async (req, res) => res.json(s.sync())));
  return { licenses, trustonicInventory };
};
