import { describe, it, expect } from 'vitest';
import { get, post } from '../helpers/api.js';

describe('Configuración de tenant (módulo por capas)', () => {
  it('exige tenantId', async () => {
    expect((await get('/api/backoffice/settings')).status).toBe(400);
    expect((await post('/api/backoffice/settings', {})).status).toBe(400);
  });
  it('crea con valores por defecto, actualiza parcialmente y no expone smtp_pass', async () => {
    expect((await post('/api/backoffice/settings', { tenantId: 't-a', smtp_host: 'smtp.x.test', smtp_pass: 'secreto' })).data.success).toBe(true);
    let r = await get('/api/backoffice/settings', { query: { tenantId: 't-a' } });
    expect(r.data).toMatchObject({ smtp_host: 'smtp.x.test', upfront_type: 'Monto', interest_type: 'Porciento' });
    expect(r.data.smtp_pass).toBeUndefined();
    await post('/api/backoffice/settings', { tenantId: 't-a', whitelabel_name: 'Marca' });
    r = await get('/api/backoffice/settings', { query: { tenantId: 't-a' } });
    expect(r.data).toMatchObject({ smtp_host: 'smtp.x.test', whitelabel_name: 'Marca' });
  });
  it('tenant sin configuración devuelve {}', async () => {
    expect((await get('/api/backoffice/settings', { query: { tenantId: 't-b' } })).data).toEqual({});
  });
});
