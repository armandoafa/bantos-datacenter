// Dominio: reglas de usuarios del tenant (sin I/O).
import { AppError } from '../../../shared/http/asyncHandler.js';

// Los vendedores/agentes solo pueden ver su propio usuario.
export const isRestrictedRole = (role) => role === 'seller' || role === 'agent';

export const cleanUsername = (username) => {
  if (!username || !String(username).trim()) throw new AppError('El nombre de usuario es requerido.', 400);
  return String(username).trim();
};

export const normalizeScopeRole = (r) => (r || 'STAFF').toLowerCase();

export const newLocalUpyaId = () => `local-${Date.now()}`;

export const duplicateUserError = (username) => new AppError(`El usuario "${username}" ya existe en el sistema. Por favor elige otro nombre de usuario.`, 400);
export const registeredUserError = (username) => new AppError(`El usuario "${username}" ya está registrado.`, 400);

export const transfersBlockError = (n) => new AppError(`No se puede eliminar: el usuario tiene ${n} transferencia(s) de inventario registradas.`, 409);
