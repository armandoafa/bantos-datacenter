import { describe, it, expect } from 'vitest';
import mysql from 'mysql2/promise';
import { inject } from 'vitest';
import { get, post, put, del } from '../helpers/api.js';

const db = () => mysql.createConnection({ host: '127.0.0.1', port: inject('dbPort'), user: inject('dbUser'), database: 'bantos_test' });

async function mkUser(username, tenant = 't-a') {
  const c = await db();
  const [r] = await c.query(`INSERT INTO users (username, email, password, role, tenant_id, status) VALUES (?,?,?,?,?, 'active')`, [username, `${username}@x.test`, 'x', 'agent', tenant]);
  await c.end();
  return r.insertId;
}

describe('Usuarios', () => {
  it('lista usuarios del tenant', async () => {
    const r = await get('/api/backoffice/users', { query: { tenantId: 't-a' } });
    expect(r.status).toBe(200);
    const names = r.data.map(u => u.username);
    expect(names).toContain('admin.a');
    expect(names).not.toContain('admin.b');
  });

  it('borra un usuario con historial de auditoría y conserva los logs (backoffice)', async () => {
    const id = await mkUser('borrar.bo');
    const c = await db();
    await c.query(`INSERT INTO operation_logs (user_id, process_type, process_id, detail, status) VALUES (?, 'TEST', 'x', '{}', 'SUCCESS')`, [id]);
    const r = await del(`/api/backoffice/users/${id}`, { query: { tenantId: 't-a' } });
    expect(r.status).toBe(200);
    const [[{ n }]] = await c.query(`SELECT COUNT(*) n FROM operation_logs WHERE process_id='x' AND user_id IS NULL`);
    await c.end();
    expect(n).toBeGreaterThanOrEqual(1);
  });

  it('borra un usuario con historial de auditoría desde superadmin (regresión del error 500)', async () => {
    const id = await mkUser('borrar.sa');
    const c = await db();
    await c.query(`INSERT INTO operation_logs (user_id, process_type, process_id, detail, status) VALUES (?, 'TEST', 'y', '{}', 'SUCCESS')`, [id]);
    const r = await del(`/api/superadmin/users/${id}`);
    await c.end();
    expect(r.status).toBe(200);
  });

  it('no borra usuarios con transferencias de inventario (409)', async () => {
    const id = await mkUser('conmov');
    const c = await db();
    const [cols] = await c.query(`SHOW COLUMNS FROM inventory_transfers`);
    const need = cols.filter(x => x.Null === 'NO' && x.Default === null && !/auto_increment/.test(x.Extra)).map(x => x.Field);
    const vals = { user_id: id, tenant_id: 't-a', origin_store_id: 1, dest_store_id: 1, inventory_id: 1, serial_number: 'S', model: 'm', status: 'COMPLETED' };
    const fields = need.includes('user_id') ? need : [...need, 'user_id'];
    await c.query(`INSERT INTO inventory_transfers (${fields.join(',')}) VALUES (${fields.map(() => '?').join(',')})`, fields.map(f => vals[f] ?? 1));
    await c.end();
    const r = await del(`/api/superadmin/users/${id}`);
    expect(r.status).toBe(409);
  });

  it('no borra usuarios de otro tenant desde backoffice', async () => {
    const r = await del(`/api/backoffice/users/999999`, { query: { tenantId: 't-a' } });
    expect(r.status).toBe(404);
  });

  it('editar no reasigna ni modifica un usuario global (tenant_id nulo)', async () => {
    const c = await db();
    const [r] = await c.query(`INSERT INTO users (username, email, password, role, tenant_id, status) VALUES ('global.x','g@x.test','x','admin',NULL,'active')`);
    const res = await put(`/api/backoffice/users/${r.insertId}`, { tenantId: 't-a', contact_name: 'Hack', email: 'h@x.test' });
    expect(res.status).toBe(200);
    const [[u]] = await c.query('SELECT tenant_id, contact_name FROM users WHERE id = ?', [r.insertId]);
    expect(u.tenant_id).toBeNull();
    expect(u.contact_name).not.toBe('Hack');
    await c.query('DELETE FROM users WHERE id = ?', [r.insertId]);
    await c.end();
  });
});
