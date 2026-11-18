import jwt from 'jsonwebtoken';
import crypto from 'crypto';

// Secreto propio del backoffice. Nunca hay un valor por omisión público:
// si falta en el entorno se genera uno efímero (los tokens dejan de valer al reiniciar) y se avisa.
let SECRET = process.env.BACKOFFICE_JWT_SECRET;
if (!SECRET) {
  SECRET = crypto.randomBytes(48).toString('hex');
  console.warn('[auth] BACKOFFICE_JWT_SECRET no está configurado: se usa un secreto efímero (las sesiones se pierden al reiniciar).');
}

// Duraciones: más largas para agentes de tienda (decisión de negocio), más cortas para roles administrativos.
const LIFETIMES = {
  agent: { access: '12h', refresh: '30d' },
  seller: { access: '12h', refresh: '30d' },
  assistant: { access: '12h', refresh: '30d' },
  default: { access: '1h', refresh: '7d' }
};
const lifetimeFor = (role) => LIFETIMES[String(role || '').toLowerCase()] || LIFETIMES.default;

const claims = (user) => ({
  username: user.username,
  role: user.role,
  tenantId: user.tenantId ?? null,
  scopeRole: user.scope?.role || null,
  orgId: user.scope?.orgId ?? null,
  storeId: user.storeId ?? null
});

export function issueTokens(user) {
  const life = lifetimeFor(user.role);
  const base = { ...claims(user) };
  const sub = String(user.id ?? user.username);
  return {
    token: jwt.sign({ ...base, typ: 'access' }, SECRET, { subject: sub, expiresIn: life.access }),
    refreshToken: jwt.sign({ ...base, typ: 'refresh' }, SECRET, { subject: sub, expiresIn: life.refresh })
  };
}

export function verifyToken(token, typ = 'access') {
  const p = jwt.verify(token, SECRET);
  if (p.typ !== typ) throw Object.assign(new Error('Tipo de token inválido'), { name: 'JsonWebTokenError' });
  return { ...p, userId: p.sub && /^\d+$/.test(p.sub) ? Number(p.sub) : null };
}
