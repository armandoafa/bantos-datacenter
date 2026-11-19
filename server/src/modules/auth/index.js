// Raíz de composición de autenticación.
import { createAuthRouter } from './interfaces/http/authRoutes.js';

export const buildAuthModule = (deps) => createAuthRouter(deps);
