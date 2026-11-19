// Raíz de composición del agente de soporte.
import { createSupportRouter } from './interfaces/http/supportRoutes.js';

export const buildSupportModule = (deps) => createSupportRouter(deps);
