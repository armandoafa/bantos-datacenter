import express from 'express';

const scopeOf = (req) => (req.auth && String(req.auth.role).toLowerCase() !== 'superadmin' ? req.auth.tenantId : null);
const tq = (req) => scopeOf(req) || req.query.tenantId;
const tb = (req) => scopeOf(req) || req.body?.tenantId;
const actorOf = (req) => req.get('X-Actor-Username');

// Manejo de errores con status por defecto por ruta (se conserva el contrato original de cada endpoint).
const handle = (fn, defaultStatus = 500, shape = (m) => ({ error: m })) => async (req, res) => {
  try { await fn(req, res); }
  catch (e) { res.status(e.status || defaultStatus).json(e.body || shape(e.message)); }
};

export const createTrustonicRouters = (s) => {
  // Claves: se monta en /settings/trustonic (antes del router genérico de settings)
  const keys = express.Router();
  keys.get('/', handle(async (req, res) => res.json(await s.keyInfo(actorOf(req), tq(req)))));
  keys.put('/', handle(async (req, res) => res.json(await s.saveKey(actorOf(req), tb(req), req.body?.apiKey))));
  keys.post('/test', handle(async (req, res) => res.json(await s.testKey(actorOf(req), tb(req))), 400, (m) => ({ success: false, error: m })));
  keys.delete('/', handle(async (req, res) => res.json(await s.deleteKey(actorOf(req), scopeOf(req) || req.query.tenantId || req.body?.tenantId))));

  // Enrolamiento: se monta en /trustonic
  const enroll = express.Router();
  enroll.post('/enroll', handle(async (req, res) => res.json(await s.enroll(actorOf(req), tb(req), req.body?.devices)), 400));
  enroll.get('/enroll/:uploadId', handle(async (req, res) => res.json(await s.enrollStatus(actorOf(req), tq(req), req.params.uploadId)), 400));

  // Dispositivos: /trustonic-devices
  const devices = express.Router();
  devices.get('/', handle(async (req, res) => res.json(await s.listDevices(tq(req)))));
  devices.post('/', handle(async (req, res) => res.json(await s.createDevice(tb(req), req.body))));
  devices.put('/:imei1', handle(async (req, res) => res.json(await s.updateDevice(tb(req), req.params.imei1, req.body))));

  // Acciones: /trustonic-actions
  const actions = express.Router();
  actions.post('/', handle(async (req, res) => {
    const tenant = tb(req) || req.headers['x-tenant-id'] || 'tests';
    res.json(await s.act(tenant, req.body));
  }));
  return { keys, enroll, devices, actions };
};
