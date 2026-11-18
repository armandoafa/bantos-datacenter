import { describe, it, expect } from 'vitest';
import { get, post, put, del, call } from '../helpers/api.js';

describe('Tenants (módulo por capas)', () => {
  it('tenant-list público solo expone id y nombre de tenants activos', async () => {
    const r = await get('/api/backoffice/tenant-list');
    expect(r.status).toBe(200);
    expect(r.data.length).toBeGreaterThan(0);
    for (const t of r.data) expect(Object.keys(t).sort()).toEqual(['company_name', 'tenant_id']);
  });
  it('CRUD de tenants y estadísticas', async () => {
    expect((await post('/api/superadmin/tenants', {})).status).toBe(400);
    expect((await post('/api/superadmin/tenants', { tenant_id: 't-new', company_name: 'Nuevo' })).data.success).toBe(true);
    expect((await get('/api/superadmin/tenants')).data.find(t => t.tenant_id === 't-new')).toMatchObject({ status: 'active' });
    expect((await put('/api/superadmin/tenants/t-new', { company_name: 'Renombrado', status: 'inactive' })).data.success).toBe(true);
    const st = await get('/api/superadmin/tenants/stats');
    expect(st.data.find(t => t.tenant_id === 't-new')).toMatchObject({ company_name: 'Renombrado', devices_count: 0 });
    expect((await del('/api/superadmin/tenants/t-new')).data.success).toBe(true);
  });
  it('no expone credenciales y editar no borra la API key', async () => {
    const mysql = (await import('mysql2/promise')).default;
    const { inject } = await import('vitest');
    const c = await mysql.createConnection({ host: '127.0.0.1', port: inject('dbPort'), user: inject('dbUser'), database: 'bantos_test' });
    await c.query("INSERT INTO tenants (tenant_id, company_name, upya_user, upya_pass, trustonic_api_key) VALUES ('t-sec','Sec','u','clave-upya','KEY-SECRETA-1234')");
    for (const url of ['/api/superadmin/tenants', '/api/superadmin/tenants/stats']) {
      const r = await get(url);
      const row = r.data.find(t => t.tenant_id === 't-sec');
      expect(row).toMatchObject({ has_trustonic_key: 1, trustonic_key_last4: '1234' });
      expect(JSON.stringify(row)).not.toMatch(/clave-upya|KEY-SECRETA/);
    }
    await put('/api/superadmin/tenants/t-sec', { company_name: 'Sec2', status: 'active' });
    const [[k]] = await c.query("SELECT trustonic_api_key k FROM tenants WHERE tenant_id='t-sec'");
    expect(k.k).toBe('KEY-SECRETA-1234');
    await c.query("DELETE FROM tenants WHERE tenant_id='t-sec'");
    await c.end();
  });
});
