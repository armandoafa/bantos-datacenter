import express from 'express';
import { asyncHandler } from '../../../../shared/http/asyncHandler.js';

const scopeOf = (req) => (req.auth && String(req.auth.role).toLowerCase() !== 'superadmin' ? req.auth.tenantId : null);
const tq = (req) => scopeOf(req) || req.query.tenantId;
const tb = (req) => scopeOf(req) || req.body?.tenantId;

export const createOperationsRouters = (s) => {
  const summary = express.Router();
  summary.get('/', asyncHandler(async (req, res) => res.json(await s.summary(tq(req), req.query))));

  const actions = express.Router();
  actions.get('/', asyncHandler(async (req, res) => res.json(await s.listActions(tq(req)))));
  actions.post('/', asyncHandler(async (req, res) => res.json(await s.createAction(tb(req), req.body))));
  actions.put('/:id', asyncHandler(async (req, res) => res.json(await s.updateAction(tb(req), req.params.id, req.body))));

  const drafts = express.Router();
  drafts.get('/', asyncHandler(async (req, res) => res.json(await s.listDrafts(tq(req), req.query))));
  // El borrador viene con `tenant_id` (no `tenantId`) en el cuerpo
  drafts.post('/', asyncHandler(async (req, res) => res.json(await s.saveDraft(scopeOf(req) || req.body?.tenant_id, req.body))));
  drafts.delete('/:id', asyncHandler(async (req, res) => res.json(await s.deleteDraft(tq(req), req.params.id))));

  const trustonicLogs = express.Router();
  trustonicLogs.get('/', asyncHandler(async (req, res) => res.json(await s.trustonicLogs(tq(req)))));
  const audit = express.Router();
  audit.get('/', asyncHandler(async (req, res) => res.json(await s.audit(tq(req), req.query))));
  return { summary, actions, drafts, trustonicLogs, audit };
};
