// Configuración HTTP base: cabeceras de seguridad, CORS y parsers del cuerpo.
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';

export const applyHttpBasics = (app) => {
  // ── Seguridad: Helmet ─────────────────────────────────────────────────────────
  // Agrega cabeceras HTTP de seguridad al API (segunda línea de defensa tras Nginx)
  app.use(helmet({
    // CSP desactivado aquí — lo gestiona Nginx para el frontend
    // El API solo sirve JSON, no HTML, por lo que no necesita CSP complejo
    contentSecurityPolicy: false,
    // HSTS también lo gestiona Nginx, evitamos duplicarlo
    hsts: false,
  }));

  // ── Seguridad: Rate Limiting ──────────────────────────────────────────────────
  // Límite general: 200 peticiones cada 15 minutos por IP
  const generalLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 200,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { success: false, message: 'Demasiadas peticiones. Intenta de nuevo en 15 minutos.' },
  });
  // ⚠️  Rate limiting desactivado temporalmente durante QA — re-habilitar en producción
  // app.use(generalLimiter);

  // Límite estricto para el endpoint de autenticación: 10 intentos cada 15 minutos por IP
  // Mitiga ataques de fuerza bruta sobre el login
  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { success: false, message: 'Demasiados intentos de acceso. Espera 15 minutos antes de intentarlo de nuevo.' },
    skipSuccessfulRequests: true, // No penaliza logins exitosos
  });
  // ─────────────────────────────────────────────────────────────────────────────

  // Orígenes permitidos - se acepta tanto admin.bantos.cloud como bantos.cloud
  const allowedOrigins = [
    'https://bantos.cloud',
    'https://lms.bantos.cloud',
    'https://admin.bantos.cloud',
    'https://insight.bantos.cloud',
    'https://payment.bantos.cloud',
    'http://localhost:5173',
    'http://localhost:5174',
    'http://localhost:3000',
  ];

  app.use(cors({
    origin: (origin, callback) => {
      // Permitir requests sin origin (ej. curl, Postman, mobile apps)
      if (!origin) return callback(null, true);
      if (allowedOrigins.includes(origin)) return callback(null, true);
      callback(new Error(`CORS bloqueado para el origen: ${origin}`));
    },
    credentials: true,
  }));

  app.use(express.json({ limit: '50mb' }));
  app.use(express.urlencoded({ limit: '50mb', extended: true }));
};
