import express from 'express';

export const createWebhookRouters = (s) => {
  // Públicos: se autentican por token propio (Trustonic) o por origen (Dynamicore).
  const dynamicore = express.Router();
  dynamicore.post('/', async (req, res) => {
    console.log('\n🔔 [WEBHOOK] Recepción de Dynamicore');
    res.status(200).send('OK');
    await s.processDynamicore(req.body);
  });

  const trustonic = express.Router();
  trustonic.post('/', express.json(), async (req, res) => {
    if (!s.tokenOk(req.query.token)) {
      console.warn('⚠️ [WEBHOOK] Trustonic rechazado: token inválido');
      return res.status(401).send('Unauthorized');
    }
    console.log('\n🔔 [WEBHOOK] Recepción de Trustonic');
    res.status(200).send('OK');
    await s.processTrustonic(req.body);
  });

  // Administración del registro de webhooks en Trustonic (superadmin)
  const admin = express.Router();
  admin.post('/register-webhooks', async (req, res) => {
    try {
      const results = await s.registerTrustonicWebhooks();
      const ok = results.every(r => r.ok);
      res.status(ok ? 200 : 502).json({ success: ok, message: ok ? 'Webhooks registrados en Trustonic' : 'Algunos webhooks no se pudieron registrar', results });
    } catch (e) { res.status(500).json({ error: e.message }); }
  });
  admin.get('/webhooks', async (req, res) => {
    try { res.json(await s.listTrustonicWebhooks()); }
    catch (e) { res.status(500).json({ error: e.message }); }
  });
  return { dynamicore, trustonic, admin };
};
