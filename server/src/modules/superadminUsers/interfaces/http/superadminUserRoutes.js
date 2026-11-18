import express from 'express';
import { asyncHandler } from '../../../../shared/http/asyncHandler.js';

export const createSuperadminUserRouter = (s) => {
  const r = express.Router();
  r.get('/', asyncHandler(async (req, res) => res.json(await s.list())));
  r.post('/', asyncHandler(async (req, res) => res.json(await s.create(req.body))));
  r.put('/:id', asyncHandler(async (req, res) => res.json(await s.update(req.params.id, req.body))));
  r.delete('/:id', asyncHandler(async (req, res) => res.json(await s.remove(req.params.id))));
  r.put('/:id/scopes', asyncHandler(async (req, res) => res.json(await s.setScopes(req.params.id, req.body))));
  return r;
};
