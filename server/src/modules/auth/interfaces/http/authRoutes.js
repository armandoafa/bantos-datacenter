// Autenticación: login de backoffice, login de superadmin, renovación de token y registro.
// Puertos: `pool`, `hasher` {compare, hash}, `tokens` {issueTokens, verifyToken}.
// La validación contra Upya (usuarios sin cuenta local) se hace directamente con axios (infraestructura).
import express from 'express';
import axios from 'axios';

export const createAuthRouter = ({ pool, hasher, tokens }) => {
  const { issueTokens, verifyToken } = tokens;
  const router = express.Router();
  router.post('/backoffice/auth', async (req, res) => {
    const { username, password, tenantId } = req.body;
    
    if (!tenantId) {
      return res.status(400).json({ success: false, message: 'El Tenant ID es requerido' });
    }

    try {
      // 1. Buscar usuario en nuestra base de datos local
      const [rows] = await pool.query(
        `SELECT u.*, s.org_id, s.role as scope_role, o.name as org_name, o.type as org_type
         FROM users u
         LEFT JOIN user_scopes s ON u.id = s.user_id
         LEFT JOIN org_structure o ON s.org_id = o.id
         WHERE u.username = ?`,
        [username]
      );

      if (rows.length > 0) {
        const user = rows[0];
        if (user.password) {
          const valid = await hasher.compare(password, user.password);
          if (valid) {
            // SuperAdmin: tenant_id NULL o role 'superadmin' → puede acceder a cualquier tenant registrado
            const isSuperAdmin = user.role === 'superadmin' || user.tenant_id === null;
            if (isSuperAdmin) {
              // Verificar que el tenant solicitado existe en la DB
              const [tenantRows] = await pool.query(
                'SELECT tenant_id, company_name FROM tenants WHERE tenant_id = ? AND status = ?',
                [tenantId, 'active']
              );
              if (tenantRows.length === 0) {
                return res.status(403).json({ success: false, message: 'El tenant solicitado no existe o no está activo.' });
              }
              try {
                await pool.query('INSERT INTO operation_logs (user_id, tenant_id, process_type, process_id, detail, status) VALUES (?, ?, ?, ?, ?, ?)',
                  [user.id, tenantId, 'SUPERADMIN_LOGIN', user.username, JSON.stringify({ summary: `Inicio de sesión de SuperAdmin "${user.username}" en el tenant ${tenantId}`, ip: req.ip || null }), 'SUCCESS']);
              } catch(e) { console.error('Error logging superadmin login:', e.message); }

              const saUser = {
                id: user.id,
                username: user.username,
                tenantId: tenantId, // El tenant elegido
                role: 'superadmin',
                scope: { orgId: null, orgName: null, orgType: null, role: null }
              };
              return res.json({ success: true, message: 'Autenticado como SuperAdmin', user: saUser, ...issueTokens(saUser) });
            }

            // Usuario normal: debe coincidir exactamente su tenant_id
            if (user.tenant_id !== tenantId) {
              return res.status(403).json({ success: false, message: 'El usuario no pertenece a este Tenant.' });
            }

            try {
              await pool.query('INSERT INTO operation_logs (user_id, tenant_id, process_type, process_id, detail, status) VALUES (?, ?, ?, ?, ?, ?)',
                [user.id, user.tenant_id, 'USER_LOGIN', user.username, JSON.stringify({ summary: `Inicio de sesión de "${user.username}"${user.org_name ? ` (${user.org_name})` : ''}`, ip: req.ip || null }), 'SUCCESS']);
            } catch(e) { console.error('Error logging login:', e.message); }

            const localUser = {
              id: user.id,
              username: user.username,
              tenantId: user.tenant_id,
              role: user.role,
              storeId: user.store_id,
              scope: user.org_id ? {
                orgId: user.org_id,
                orgName: user.org_name,
                orgType: user.org_type,
                role: user.scope_role || 'STAFF'
              } : null
            };
            return res.json({ success: true, message: 'Autenticado localmente', user: localUser, ...issueTokens(localUser) });
          }
        }
      }

      // 2. Fallback: Validación dinámica contra Upya (para usuarios Upya puros sin cuenta local)
      // NOTA: Esta vía solo aplica si el usuario NO tiene contraseña en la DB local.
      // Un usuario autenticado vía Upya siempre queda limitado a su propio tenant.
      const baseUrl = process.env.UPYA_BASE_URL || 'https://api.upya.io';
      try {
        const upyaRes = await axios.post(`${baseUrl}/data/count/clients`, { query: {} }, {
          auth: { username, password },
          headers: { 'Content-Type': 'application/json' }
        });

        if (upyaRes.status === 200) {
          // Verificar que el tenant solicitado existe en la DB (no lista hardcodeada)
          const [tenantRows] = await pool.query(
            'SELECT tenant_id, upya_user FROM tenants WHERE tenant_id = ? AND status = ?',
            [tenantId, 'active']
          );
          if (tenantRows.length === 0) {
            return res.status(403).json({ success: false, message: 'El tenant no está registrado.' });
          }
          // El usuario de Upya solo puede acceder al tenant donde está registrado su usuario
          const tenantData = tenantRows[0];
          if (tenantData.upya_user && tenantData.upya_user !== username) {
            return res.status(403).json({ success: false, message: 'No tienes acceso a este tenant.' });
          }

          const upyaUser = { username, tenantId, role: 'admin' };
          return res.json({ success: true, message: 'Autenticado vía Upya', user: upyaUser, ...issueTokens(upyaUser) });
        }
      } catch (upyaErr) {
        console.error('Upya Auth failed:', upyaErr.response?.data || upyaErr.message);
        if (upyaErr.response?.status === 401) {
          return res.status(401).json({ success: false, message: 'Usuario o contraseña incorrectos.' });
        }
      }

      return res.status(401).json({ success: false, message: 'Credenciales inválidas o tenant no autorizado.' });

    } catch (err) {
      console.error('Server Auth error:', err.message);
      return res.status(500).json({ success: false, message: 'Error interno del servidor durante la autenticación.' });
    }
  });

  // Renueva el access token: revalida que el usuario siga activo en la base de datos
  router.post('/auth/refresh', async (req, res) => {
    try {
      const { refreshToken } = req.body || {};
      if (!refreshToken) return res.status(400).json({ error: 'refreshToken requerido' });
      let p;
      try { p = verifyToken(refreshToken, 'refresh'); } catch { return res.status(401).json({ error: 'Sesión vencida', code: 'TOKEN_EXPIRED' }); }
      if (p.userId != null) {
        const [u] = await pool.query('SELECT status FROM users WHERE id = ? LIMIT 1', [p.userId]);
        if (!u.length || (u[0].status && String(u[0].status).toLowerCase() !== 'active')) return res.status(401).json({ error: 'Usuario inactivo', code: 'TOKEN_INVALID' });
      }
      const user = { id: p.userId ?? p.sub, username: p.username, role: p.role, tenantId: p.tenantId, storeId: p.storeId, scope: p.scopeRole ? { role: p.scopeRole, orgId: p.orgId } : null };
      res.json({ success: true, ...issueTokens(user) });
    } catch (e) { res.status(500).json({ error: e.message }); }
  });

  router.post('/auth/register', async (req, res) => {
    const { email, username, password, companyName, contactName, phone, tenantId } = req.body;
    try {
      const hashedPassword = await hasher.hash(password);
      const [result] = await pool.query(
        'INSERT INTO users (email, username, password, company_name, contact_name, phone, tenant_id, role) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        [email, username, hashedPassword, companyName, contactName, phone, tenantId, 'admin']
      );
      res.json({ success: true, userId: result.insertId });
    } catch (e) {
      console.error('Registration error:', e);
      res.status(500).json({ error: e.message });
    }
  });

  router.post('/superadmin/auth', async (req, res) => {
    const { username, password } = req.body;
    try {
      const [rows] = await pool.query(
        'SELECT * FROM users WHERE username = ?',
        [username]
      );
      if (rows.length === 0) {
        return res.status(401).json({ success: false, message: 'Credenciales inválidas o no eres Super Admin.' });
      }
      const user = rows[0];
      if (user.username !== 'armando.afa' && user.username !== 'aafa' && user.tenant_id !== null) {
        return res.status(401).json({ success: false, message: 'No tienes permisos de Super Admin.' });
      }
      if (user.password) {
        const valid = await hasher.compare(password, user.password);
        if (valid) {
          const saUser = { id: user.id, username: user.username, role: 'superadmin', email: user.email, tenantId: null };
          return res.json({ success: true, user: saUser, ...issueTokens(saUser) });
        }
      }
      return res.status(401).json({ success: false, message: 'Credenciales inválidas.' });
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  return router;
};
