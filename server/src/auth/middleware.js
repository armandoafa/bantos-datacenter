import { verifyToken } from './tokens.js';

// Rutas que no exigen token: autenticación, API pública v1 (tiene su propio esquema), webhooks firmados,
// webview de pago, páginas móviles de escaneo, archivos estáticos y SSE de insight (EventSource no envía cabeceras).
const PUBLIC = [
  /^\/backoffice\/auth$/, /^\/superadmin\/auth$/, /^\/auth\/(refresh|pos-login)$/, /^\/auth\/register$/,
  /^\/v1\//, /^\/webhooks\//, /^\/webview\//,
  /^\/backoffice\/tenant-list$/, /^\/backoffice\/scan-session\//,
  /^\/uploads\//, /^\/insight\//, /^\/support\/chat$/
];

const SUPER = (r) => r === 'superadmin';
const ADMIN = (r) => r === 'admin' || r === 'superadmin';

// Política de roles por ruta (se aplica siempre que haya token válido; sin token solo con AUTH_ENFORCE).
const POLICY = [
  { re: /^\/superadmin\//, test: SUPER, msg: 'Solo SuperAdmin' },
  { re: /^\/backoffice\/users/, methods: ['POST', 'PUT', 'DELETE'], test: ADMIN, msg: 'Solo administradores' },
  { re: /^\/backoffice\/trustonic-actions/, methods: ['POST'], test: ADMIN, msg: 'Solo administradores' },
  { re: /^\/backoffice\/auto-lock/, test: ADMIN, msg: 'Solo administradores' },
  { re: /^\/backoffice\/trustonic\/enroll/, test: ADMIN, msg: 'Solo administradores' },
  { re: /^\/backoffice\/settings/, methods: ['POST', 'PUT', 'DELETE'], test: ADMIN, msg: 'Solo administradores' },
  { re: /^\/backoffice\/org-structure/, methods: ['POST', 'PUT', 'DELETE'], test: ADMIN, msg: 'Solo administradores' }
];

export const isEnforced = () => String(process.env.AUTH_ENFORCE || '').toLowerCase() === 'true';

export function authenticate(req, res, next) {
  const path = req.path;
  const header = req.get('Authorization') || '';
  const bearer = header.startsWith('Bearer ') ? header.slice(7) : null;
  const isPublic = PUBLIC.some((r) => r.test(path));

  if (bearer && !isPublic) {
    try {
      const auth = verifyToken(bearer, 'access');
      req.auth = auth;
    } catch (e) {
      // Un token presente pero inválido/vencido siempre se rechaza (el cliente refresca o vuelve a iniciar sesión)
      // Los tokens de la API pública v1 se ignoran aquí: su verificación es otra.
      if (!path.startsWith('/v1/')) {
        return res.status(401).json({ error: e.name === 'TokenExpiredError' ? 'Sesión vencida' : 'Token inválido', code: e.name === 'TokenExpiredError' ? 'TOKEN_EXPIRED' : 'TOKEN_INVALID' });
      }
    }
  }

  if (!req.auth) {
    if (!isPublic && isEnforced()) return res.status(401).json({ error: 'Autenticación requerida', code: 'AUTH_REQUIRED' });
    return next(); // modo de transición: clientes antiguos sin token
  }

  const a = req.auth;
  const role = String(a.role || '').toLowerCase();

  // Política por rol
  const rule = POLICY.find((p) => p.re.test(path) && (!p.methods || p.methods.includes(req.method)));
  if (rule && !rule.test(role)) return res.status(403).json({ error: `${rule.msg}` });

  // Aislamiento por tenant: salvo superadmin, el tenant solicitado debe ser el del token
  if (!SUPER(role)) {
    const asked = req.query.tenantId || req.body?.tenantId || req.body?.tenant_id;
    if (asked && a.tenantId && String(asked) !== String(a.tenantId)) {
      return res.status(403).json({ error: 'No tienes acceso a este tenant' });
    }
    // Los datos de identidad/alcance salen del token, no de lo que envíe el navegador
    Object.assign(req.query, {
      ...(a.userId != null ? { userId: String(a.userId) } : {}),
      role: a.role, username: a.username,
      ...(a.scopeRole ? { scopeRole: a.scopeRole } : {}),
      ...(a.orgId != null ? { orgId: String(a.orgId) } : {}),
      ...(a.storeId != null ? { storeId: String(a.storeId) } : {})
    });
    if (req.body && typeof req.body === 'object' && !Array.isArray(req.body)) {
      if (a.userId != null && 'userId' in req.body) req.body.userId = a.userId;
      if ('actorUsername' in req.body) req.body.actorUsername = a.username;
    }
  }
  req.headers['x-actor-username'] = a.username; // el actor sale del token
  next();
}
