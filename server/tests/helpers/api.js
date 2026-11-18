import { inject } from 'vitest';

let override = null;
const base = () => override || inject('baseUrl');

export async function call(method, url, { body, headers = {}, query, enforced } = {}) {
  const qs = query ? '?' + new URLSearchParams(query).toString() : '';
  const res = await fetch((enforced ? inject('enforcedUrl') : base()) + url + qs, {
    method,
    headers: { 'Content-Type': 'application/json', ...headers },
    body: body ? JSON.stringify(body) : undefined
  });
  let data = null;
  const text = await res.text();
  try { data = JSON.parse(text); } catch { data = text; }
  return { status: res.status, data };
}
export const get = (u, o) => call('GET', u, o);
export const post = (u, body, o = {}) => call('POST', u, { ...o, body });
export const put = (u, body, o = {}) => call('PUT', u, { ...o, body });
export const del = (u, o) => call('DELETE', u, o);

// Encabezado que hoy usa la plataforma para identificar al actor (se reemplaza por JWT en la Fase 1)
export const actor = (username) => ({ headers: { 'X-Actor-Username': username } });

export const PASSWORD = 'Test1234!';
export async function login(username, tenantId) {
  return post('/api/backoffice/auth', { username, password: PASSWORD, tenantId });
}

export const bearer = (token) => ({ headers: { Authorization: `Bearer ${token}` } });
