import express from 'express';

const scopeOf = (req) => (req.auth && String(req.auth.role).toLowerCase() !== 'superadmin' ? req.auth.tenantId : null);
const handle = (fn) => async (req, res) => {
  try { await fn(req, res); }
  catch (e) { res.status(e.status || 500).json(e.body || { error: e.message }); }
};

export const createCatalogImportRouters = (s) => {
  const manufacturers = express.Router();
  manufacturers.get('/', handle(async (req, res) => res.json(await s.list(scopeOf(req) || req.query.tenantId))));
  manufacturers.post('/', handle(async (req, res) => res.json(await s.addManufacturer(scopeOf(req) || req.query.tenantId, req.body?.manufacturer))));

  const importBatch = express.Router();
  importBatch.post('/', handle(async (req, res) => {
    const { username, items } = req.body || {};
    res.json(await s.importBatch(scopeOf(req) || req.body?.tenantId, username, items));
  }));
  return { manufacturers, importBatch };
};
