// Raíz de composición de sincronización externa.
import { createSyncRouter } from './interfaces/http/syncRoutes.js';

export const buildSyncModule = (deps) => createSyncRouter(deps);
