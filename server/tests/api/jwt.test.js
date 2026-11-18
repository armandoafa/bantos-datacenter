import { describe, it, expect } from 'vitest';
import { call, login, post, put, get, del, bearer, PASSWORD } from '../helpers/api.js';

const as = async (u, t) => (await login(u, t)).data;
const E = { enforced: true };

describe('JWT — emisión y renovación', () => {
  it('el login devuelve token y refreshToken y no expone la contraseña', async () => {
    const d = await as('admin.a', 't-a');
    expect(d.token).toBeTruthy();
    expect(d.refreshToken).toBeTruthy();
    expect(JSON.stringify(d)).not.toMatch(/password/i);
  });

  it('refresh entrega un nuevo token válido', async () => {
    const d = await as('agente.a', 't-a');
    const r = await post('/api/auth/refresh', { refreshToken: d.refreshToken });
    expect(r.status).toBe(200);
    expect(r.data.token).toBeTruthy();
    const ok = await get('/api/backoffice/summary', { query: { tenantId: 't-a' }, ...bearer(r.data.token) });
    expect(ok.status).toBe(200);
  });

  it('un access token no sirve como refresh y viceversa', async () => {
    const d = await as('admin.a', 't-a');
    expect((await post('/api/auth/refresh', { refreshToken: d.token })).status).toBe(401);
    const r = await get('/api/backoffice/summary', { query: { tenantId: 't-a' }, ...bearer(d.refreshToken) });
    expect(r.status).toBe(401);
  });

  it('rechaza tokens falsos', async () => {
    const r = await get('/api/backoffice/summary', { query: { tenantId: 't-a' }, ...bearer('abc.def.ghi') });
    expect(r.status).toBe(401);
  });
});

describe('Autenticación obligatoria (AUTH_ENFORCE)', () => {
  it('sin token las rutas protegidas responden 401', async () => {
    for (const u of ['/api/backoffice/summary', '/api/backoffice/users', '/api/backoffice/inventory', '/api/backoffice/payments', '/api/superadmin/users']) {
      const r = await call('GET', u, { query: { tenantId: 't-a', role: 'admin' }, ...E });
      expect(r.status, u).toBe(401);
    }
  });

  it('el login sigue siendo público', async () => {
    const r = await call('POST', '/api/backoffice/auth', { body: { username: 'admin.a', password: PASSWORD, tenantId: 't-a' }, ...E });
    expect(r.status).toBe(200);
  });

  it('con token válido se accede', async () => {
    const d = await as('admin.a', 't-a');
    const r = await call('GET', '/api/backoffice/summary', { query: { tenantId: 't-a' }, ...E, ...bearer(d.token) });
    expect(r.status).toBe(200);
  });

  it('un usuario no puede leer otro tenant', async () => {
    const d = await as('admin.a', 't-a');
    const r = await call('GET', '/api/backoffice/inventory', { query: { tenantId: 't-b' }, ...E, ...bearer(d.token) });
    expect(r.status).toBe(403);
  });

  it('el rol sale del token: un agente no puede hacerse pasar por admin vía query', async () => {
    const ag = await as('agente.a', 't-a');
    // Inventario sembrado en t-a; el agente no tiene nada asignado y role=admin en la query debe ignorarse
    await post('/api/backoffice/inventory', { tenantId: 't-a', serialNumber: '333333333333333', model: 'Z' });
    const r = await call('GET', '/api/backoffice/inventory', { query: { tenantId: 't-a', role: 'admin' }, ...E, ...bearer(ag.token) });
    expect(r.status).toBe(200);
    expect(r.data.map(i => i.serial_number)).not.toContain('333333333333333');
  });

  it('un agente no puede crear/borrar usuarios ni enrolar', async () => {
    const ag = await as('agente.a', 't-a');
    expect((await call('DELETE', '/api/backoffice/users/1', { query: { tenantId: 't-a' }, ...E, ...bearer(ag.token) })).status).toBe(403);
    expect((await call('POST', '/api/backoffice/trustonic/enroll', { body: { tenantId: 't-a', devices: [] }, ...E, ...bearer(ag.token) })).status).toBe(403);
  });

  it('solo superadmin entra a /api/superadmin/*', async () => {
    const adm = await as('admin.a', 't-a');
    expect((await call('GET', '/api/superadmin/users', { ...E, ...bearer(adm.token) })).status).toBe(403);
    const sa = await as('super', 't-a');
    expect((await call('GET', '/api/superadmin/users', { ...E, ...bearer(sa.token) })).status).toBe(200);
  });

  it('el actor de auditoría no se puede falsificar con X-Actor-Username', async () => {
    const adm = await as('admin.a', 't-a');
    const r = await call('POST', '/api/backoffice/trustonic/enroll', { body: { tenantId: 't-a', devices: [{ deviceUid: '453700000000106', idType: 'imei', deviceType: 'smartphone' }] }, headers: { Authorization: `Bearer ${adm.token}`, 'X-Actor-Username': 'super' }, ...E });
    // llega como admin.a (no superadmin) y falla solo por falta de API key, no por permisos
    expect(r.status).toBe(400);
    expect(r.data.error).toMatch(/API key/i);
  });
});

describe('Aislamiento de tenant en plantillas', () => {
  it('un admin de otro tenant no puede editar ni borrar plantillas ajenas (con token)', async () => {
    const a = await as('admin.a', 't-a');
    const b = await as('admin.b', 't-b');
    const c = await post('/api/backoffice/message-templates', { module: 'Ventas', message_type: 'x', message_text: 'A' }, { ...bearer(a.token), enforced: true });
    expect(c.status).toBe(201);
    const id = c.data.id;
    const edit = await put(`/api/backoffice/message-templates/${id}`, { module: 'Ventas', message_type: 'x', message_text: 'hack' }, { ...bearer(b.token), enforced: true });
    expect(edit.status).toBe(404);
    const rm = await del(`/api/backoffice/message-templates/${id}`, { ...bearer(b.token), enforced: true });
    expect(rm.status).toBe(404);
    const ok = await del(`/api/backoffice/message-templates/${id}`, { ...bearer(a.token), enforced: true });
    expect(ok.status).toBe(200);
  });
});
