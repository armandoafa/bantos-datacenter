import { createDB } from 'mysql-memory-server';
import mysql from 'mysql2/promise';
import bcrypt from 'bcryptjs';
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const serverRoot = path.resolve(here, '../..');
const PORT = 4590;

let db;
const children = [];

export async function setup(project) {
  // 1) MySQL efímero (8.0 por compatibilidad de collations utf8mb3_spanish_ci)
  db = await createDB({ version: '8.0.x', logLevel: 'ERROR' });
  const admin = await mysql.createConnection({ host: '127.0.0.1', port: db.port, user: db.username, multipleStatements: true });
  await admin.query('CREATE DATABASE bantos_test CHARACTER SET utf8mb4');
  await admin.query('USE bantos_test');
  await admin.query(readFileSync(path.join(serverRoot, 'tests/fixtures/schema.sql'), 'utf8'));

  // 2) Datos mínimos: dos tenants para validar aislamiento + usuarios por rol
  const hash = await bcrypt.hash('Test1234!', 8);
  await admin.query(`INSERT INTO tenants (tenant_id, company_name, status) VALUES ('t-a','Tenant A','active'),('t-b','Tenant B','active')`);
  await admin.query(`INSERT INTO org_structure (id, name, type, tenant_id) VALUES (1,'Tienda A','Manager','t-a'),(2,'Tienda B','Manager','t-b')`);
  const users = [
    ['admin.a', 'admin', 't-a', 1], ['manager.a', 'manager', 't-a', 1], ['agente.a', 'agent', 't-a', 1],
    ['admin.b', 'admin', 't-b', 2], ['super', 'superadmin', null, null]
  ];
  for (const [u, role, tenant, store] of users) {
    await admin.query(`INSERT INTO users (username, email, password, role, tenant_id, status, store_id) VALUES (?,?,?,?,?, 'active', ?)`, [u, `${u}@test.local`, hash, role, tenant, store]);
  }
  await admin.end();

  // 3) Servidores reales como procesos hijos; cwd aislado para que dotenv no lea credenciales reales.
  //    Uno en modo transición (sin AUTH_ENFORCE) y otro con autenticación obligatoria.
  const cwd = mkdtempSync(path.join(tmpdir(), 'bantos-test-'));
  const launch = async (port, extra = {}) => {
    const proc = spawn(process.execPath, [path.join(serverRoot, 'src/index.js')], {
      cwd,
      env: {
        PATH: process.env.PATH,
        PORT: String(port),
        DB_HOST: '127.0.0.1', DB_USER: db.username, DB_PASS: '', DB_NAME: 'bantos_test',
        DB_PORT: String(db.port),
        BACKOFFICE_JWT_SECRET: 'test-backoffice-secret', JWT_SECRET: 'test-secret', SECRETS_MASTER_KEY: '00'.repeat(32),
        NODE_ENV: 'test', ...extra
      },
      stdio: ['ignore', 'pipe', 'pipe']
    });
    let log = '';
    proc.stdout.on('data', d => { log += d; });
    proc.stderr.on('data', d => { log += d; });
    children.push(proc);
    const base = `http://127.0.0.1:${port}`;
    const start = Date.now();
    let up = false;
    while (Date.now() - start < 60000 && !up) {
      try { await fetch(`${base}/api/backoffice/tenant-list`); up = true; } catch { await new Promise(r => setTimeout(r, 500)); }
    }
    if (!up) throw new Error('El servidor de pruebas no arrancó:\n' + log.slice(-3000));
    return base;
  };
  project.provide('baseUrl', await launch(PORT));
  project.provide('enforcedUrl', await launch(PORT + 1, { AUTH_ENFORCE: 'true' }));
  project.provide('dbPort', db.port);
  project.provide('dbUser', db.username);
}

export async function teardown() {
  children.forEach(c => c.kill('SIGTERM'));
  if (db) await db.stop();
}
