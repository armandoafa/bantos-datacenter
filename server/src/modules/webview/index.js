// Raíz de composición del WebView de pagos.
import { createWebviewRouter } from './interfaces/http/webviewRoutes.js';

export const buildWebviewModule = (deps) => createWebviewRouter(deps);
