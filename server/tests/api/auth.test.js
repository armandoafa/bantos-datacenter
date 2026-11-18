import { describe, it, expect } from 'vitest';
import { login, post, PASSWORD } from '../helpers/api.js';

describe('Autenticación (caracterización del comportamiento actual)', () => {
  it('admin del tenant inicia sesión', async () => {
    const r = await login('admin.a', 't-a');
    expect(r.status).toBe(200);
    expect(r.data.success).toBe(true);
    expect(r.data.user.username).toBe('admin.a');
    expect(r.data.user.role).toBe('admin');
  });

  it('rechaza contraseña incorrecta', async () => {
    const r = await post('/api/backoffice/auth', { username: 'admin.a', password: 'mala', tenantId: 't-a' });
    expect([401, 403]).toContain(r.status);
    expect(r.data.success).not.toBe(true);
  });

  it('exige tenantId', async () => {
    const r = await post('/api/backoffice/auth', { username: 'admin.a', password: PASSWORD });
    expect(r.status).toBe(400);
  });

  it('usuario de otro tenant no entra al tenant ajeno', async () => {
    const r = await login('admin.b', 't-a');
    expect(r.data.success).not.toBe(true);
  });

  it('superadmin puede acceder a cualquier tenant', async () => {
    const r = await login('super', 't-a');
    expect(r.status).toBe(200);
    expect(r.data.user.role).toBe('superadmin');
  });
});
