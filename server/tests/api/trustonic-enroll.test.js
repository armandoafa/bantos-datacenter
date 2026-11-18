import { describe, it, expect } from 'vitest';
import { post, get, actor } from '../helpers/api.js';

const dev = { deviceUid: '453700000000106', idType: 'imei', deviceType: 'smartphone', service: 'financing', paymentMethod: 'prepaid', reloadTime: 15, reloadTimeUnit: 'day' };

describe('Enrolamiento Trustonic (sin llamadas reales: el tenant de pruebas no tiene API key)', () => {
  it('sin actor => 403', async () => {
    const r = await post('/api/backoffice/trustonic/enroll', { tenantId: 't-a', devices: [dev] });
    expect(r.status).toBe(403);
  });
  it('agente => 403', async () => {
    const r = await post('/api/backoffice/trustonic/enroll', { tenantId: 't-a', devices: [dev] }, actor('agente.a'));
    expect(r.status).toBe(403);
  });
  it('manager => 403', async () => {
    const r = await post('/api/backoffice/trustonic/enroll', { tenantId: 't-a', devices: [dev] }, actor('manager.a'));
    expect(r.status).toBe(403);
  });
  it('admin de otro tenant => 403', async () => {
    const r = await post('/api/backoffice/trustonic/enroll', { tenantId: 't-a', devices: [dev] }, actor('admin.b'));
    expect(r.status).toBe(403);
  });
  it('admin sin API key => error claro (sin tocar Trustonic)', async () => {
    const r = await post('/api/backoffice/trustonic/enroll', { tenantId: 't-a', devices: [dev] }, actor('admin.a'));
    expect(r.status).toBe(400);
    expect(r.data.error).toMatch(/API key/i);
  });
  it('valida reloadTime antes de llamar a Trustonic', async () => {
    for (const rt of [0, 1096, undefined]) {
      const r = await post('/api/backoffice/trustonic/enroll', { tenantId: 't-a', devices: [{ ...dev, reloadTime: rt }] }, actor('admin.a'));
      expect(r.status).toBe(400);
      expect(r.data.error).toMatch(/reloadTime/);
    }
  });
  it('valida IMEI inválido', async () => {
    const r = await post('/api/backoffice/trustonic/enroll', { tenantId: 't-a', devices: [{ ...dev, deviceUid: '123' }] }, actor('admin.a'));
    expect(r.status).toBe(400);
    expect(r.data.error).toMatch(/IMEI/);
  });
  it('consulta de estado exige admin', async () => {
    const r = await get('/api/backoffice/trustonic/enroll/abc', { query: { tenantId: 't-a' }, ...actor('agente.a') });
    expect(r.status).toBe(403);
  });
});
