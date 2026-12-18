// Reglas puras del dominio Trustonic.

// Acciones soportadas sobre un dispositivo: método del puerto y estado local resultante (null = no cambia).
export const ACTIONS = {
  lock: { status: 'Bloqueado', call: (g, t, i, c) => g.lock(t, i, c.lockMessage || 'Dispositivo bloqueado por falta de pago') },
  lock_message: { status: 'Bloqueado', call: (g, t, i, c) => g.lockMessage(t, i, c.lockMessage || 'Dispositivo bloqueado por falta de pago') },
  unlock: { status: 'Activo', call: (g, t, i) => g.unlock(t, i) },
  inhabilitar: { status: 'Inactivo', call: (g, t, i) => g.archive(t, i) },
  liberar: { status: 'Liberado', call: (g, t, i, c) => g.release(t, i, c.reason || 'Liberación por fin de contrato') },
  notificar: { status: null, call: (g, t, i, c) => g.notify(t, i, c.title || 'Aviso Bantos', c.message || 'Por favor revise su cuenta', 'HEADSUP') },
  pin_unlock: { status: null, call: (g, t, i) => g.pinUnlock(t, i) },
  report_stolen: { status: 'Robado', call: (g, t, i) => g.reportStolen(t, i, 'REPORT') },
  transfer_tenant: { status: null, call: (g, t, i, c) => g.transfer(t, i, c.targetTenantId) },
  activate: { status: 'Activo', call: (g, t, i, c) => g.activate(t, i, c.serviceName || 'Prepago') },
  deactivate: { status: 'Inactivo', call: (g, t, i) => g.deactivate(t, i) }
};

// Gestionan la API key: usuario global (superadmin o admin sin tenant) o admin del propio tenant.
export const canManageKey = (user, tenantId) => {
  if (!user) return false;
  const isGlobal = user.role === 'superadmin' || (user.role === 'admin' && !user.tenant_id);
  const isTenantAdmin = user.role === 'admin' && user.tenant_id === tenantId;
  return isGlobal || isTenantAdmin;
};

export const envKeyName = (tenantId) => `TRUSTONIC_API_KEY_${String(tenantId).toUpperCase().replace(/[^A-Z0-9]/g, '_')}`;
