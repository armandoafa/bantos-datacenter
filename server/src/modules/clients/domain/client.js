// Dominio: clientes. Reglas de nombre, visibilidad por rol y eliminación (sin I/O).
import { AppError } from '../../../shared/http/asyncHandler.js';

export const requireTenant = (tenantId) => {
  if (!tenantId) throw new AppError('tenantId es requerido', 400);
  return tenantId;
};

export const newClientId = () => 'CLI-' + Date.now();
export const newClientNumber = () => 'C-' + Math.floor(100000 + Math.random() * 900000);

// Nombre completo: el explícito, o nombre+apellido; `fallback` si no hay ninguno.
export const fullName = ({ name, first_name, last_name }, fallback) =>
  name || (first_name || last_name ? `${first_name || ''} ${last_name || ''}`.trim() : fallback);

// Qué clientes puede ver cada rol: vendedores/agentes solo los suyos; gerentes su tienda (o sin tienda); el resto, todos.
export const visibilityFor = ({ role, storeId, username }) => {
  if (role === 'seller' || role === 'agent') return { kind: 'own', storeId, username };
  if (role === 'manager') return { kind: 'store', storeId };
  return { kind: 'all' };
};

export const toNumericId = (id) => (!isNaN(Number(id)) ? Number(id) : 0);

export const CLIENT_NOT_FOUND = 'Cliente no encontrado';
export const HAS_CONTRACTS = 'No se puede eliminar el cliente porque tiene contratos registrados.';
export const HAS_PAYMENTS = 'No se puede eliminar el cliente porque tiene pagos registrados.';
