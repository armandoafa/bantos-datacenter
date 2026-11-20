import { API } from './config';

// fetch con Authorization Bearer y renovación automática del token
export const SA_KEY = 'bantos_superadmin_session';
if (!window.__saFetchPatched) {
  window.__saFetchPatched = true;
  const rawFetch = window.fetch.bind(window);
  window.fetch = async (input, init = {}) => {
    const url = typeof input === 'string' ? input : input?.url || '';
    if (!url.startsWith(API) || url.includes('/superadmin/auth') || url.includes('/auth/refresh')) return rawFetch(input, init);
    const send = (tk) => rawFetch(input, { ...init, headers: { ...(init.headers || {}), ...(tk ? { Authorization: `Bearer ${tk}` } : {}) } });
    let s = null; try { s = JSON.parse(localStorage.getItem(SA_KEY) || 'null'); } catch (_) {}
    let res = await send(s?.token);
    if (res.status === 401 && s && !s.refreshToken) { localStorage.removeItem(SA_KEY); window.location.reload(); return res; }
    if (res.status === 401 && s?.refreshToken) {
      try {
        const r = await rawFetch(`${API}/auth/refresh`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ refreshToken: s.refreshToken }) });
        if (!r.ok) throw new Error('refresh');
        const t = await r.json();
        const ns = { ...s, token: t.token, refreshToken: t.refreshToken };
        localStorage.setItem(SA_KEY, JSON.stringify(ns));
        res = await send(ns.token);
      } catch (_) { localStorage.removeItem(SA_KEY); window.location.reload(); }
    }
    return res;
  };
}
