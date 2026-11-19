// Raíz de composición de documentos del backoffice.
import { createDocumentsRouter } from './interfaces/http/documentsRoutes.js';

export const buildDocumentsModule = (deps) => createDocumentsRouter(deps);
