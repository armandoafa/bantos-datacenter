import fs from 'fs';
import pool from '../config/db.js';

const norm = s => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z ]/g, ' ').trim();
const [users] = await pool.query("SELECT id, username, contact_name FROM users WHERE tenant_id='c-romel'");
const [orgs] = await pool.query("SELECT id, name, administrator, user_id FROM org_structure WHERE tenant_id='c-romel'");
const file = fs.readdirSync('exports').filter(f => f.endsWith('Z.json')).sort().pop();
const data = JSON.parse(fs.readFileSync('exports/' + file));

// listRow: [contrato, entidad, deal, producto, tipo, cliente, "App user", total, %, status, fechas]
const match = (appUser) => {
  const toks = norm(appUser).split(/\s+/).filter(Boolean);
  if (!toks.length) return null;
  const initial = toks[0].length === 1 ? toks[0] : null;
  const cands = users.filter(u => {
    const n = norm(u.contact_name || u.username).split(/\s+/);
    const all = norm((u.contact_name || '') + ' ' + u.username);
    const surnames = toks.slice(initial ? 1 : 0);
    const surnameOk = surnames.length && surnames.some(s => s.length > 2 && all.includes(s));
    const firstOk = initial ? n[0].startsWith(initial) : toks.some(t => t.length > 2 && n.includes(t));
    return surnameOk && firstOk;
  });
  return cands.length === 1 ? cands[0] : (cands.length ? { ambiguous: cands.map(c => c.contact_name) } : null);
};

const rows = data.contracts.map(c => {
  const r = c.listRow || [];
  const entity = r[1];
  const appUser = r[6];
  const u = match(appUser);
  const org = orgs.find(o => norm(o.name) === norm(entity));
  return { contrato: c.contractNumber, entidad_upya: entity, app_user_upya: appUser,
    usuario_bantos: u?.contact_name || (u?.ambiguous ? 'AMBIGUO ' + u.ambiguous : 'SIN MATCH'),
    org_bantos: org?.name || 'SIN MATCH' };
});
console.table(rows);
console.log('Contratos con usuario:', rows.filter(r => !/SIN MATCH|AMBIGUO/.test(r.usuario_bantos)).length, '/', rows.length);
console.log('Contratos con organizacion:', rows.filter(r => r.org_bantos !== 'SIN MATCH').length, '/', rows.length);
await pool.end();
