// Sesión del usuario guardada en el navegador (token de acceso, token de renovación y datos del usuario).
const KEY = 'bantos_session';

export const getSession = () => {
  try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { return null; }
};
export const saveSession = (session) => localStorage.setItem(KEY, JSON.stringify(session));
export const clearSession = () => localStorage.removeItem(KEY);
export const getToken = () => getSession()?.token || null;
