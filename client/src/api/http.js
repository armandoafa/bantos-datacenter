// Cliente HTTP único del backoffice.
// - Adjunta el token de acceso a cada petición.
// - Si el servidor responde 401 por token vencido, renueva con el refreshToken y reintenta una vez.
// - Si no se puede renovar, cierra la sesión y recarga.
// Los interceptores se instalan sobre el axios global (una sola vez) para que también cubran
// los componentes que todavía llaman a axios directamente.
import axios from 'axios';
import { API } from './config.js';
import { getSession, saveSession, clearSession, getToken } from './session.js';

const FLAG = '__bantosAuthInstalled';

// Si varias peticiones fallan a la vez por token vencido, se renueva una sola vez y todas reutilizan el resultado.
let refreshing = null;
const refreshSession = () => {
  if (!refreshing) {
    refreshing = (async () => {
      const cur = getSession();
      if (!cur?.refreshToken) throw new Error('sin refresh');
      const r = await axios.post(`${API}/auth/refresh`, { refreshToken: cur.refreshToken });
      const ns = { ...cur, token: r.data.token, refreshToken: r.data.refreshToken };
      saveSession(ns);
      return ns;
    })().finally(() => { refreshing = null; });
  }
  return refreshing;
};

export const installAuthInterceptors = () => {
  if (axios[FLAG]) return;
  axios[FLAG] = true;

  axios.interceptors.request.use((config) => {
    const tk = getToken();
    if (tk && !config.headers?.Authorization) {
      config.headers = config.headers || {};
      config.headers.Authorization = `Bearer ${tk}`;
    }
    return config;
  });

  axios.interceptors.response.use(undefined, async (error) => {
    const orig = error.config;
    const code = error.response?.data?.code;
    if (
      error.response?.status === 401 &&
      (code === 'TOKEN_EXPIRED' || code === 'TOKEN_INVALID') &&
      orig && !orig._retried && !String(orig.url || '').includes('/auth/refresh')
    ) {
      orig._retried = true;
      try {
        const ns = await refreshSession();
        orig.headers = { ...(orig.headers || {}), Authorization: `Bearer ${ns.token}` };
        return axios(orig);
      } catch (_) {
        clearSession();
        window.location.reload();
      }
    }
    return Promise.reject(error);
  });
};

installAuthInterceptors();

// Rutas relativas a la API: api.get('/backoffice/clients', { params }) → GET {API}/backoffice/clients
export const api = {
  get: (path, config) => axios.get(`${API}${path}`, config),
  delete: (path, config) => axios.delete(`${API}${path}`, config),
  post: (path, data, config) => axios.post(`${API}${path}`, data, config),
  put: (path, data, config) => axios.put(`${API}${path}`, data, config),
  patch: (path, data, config) => axios.patch(`${API}${path}`, data, config)
};
