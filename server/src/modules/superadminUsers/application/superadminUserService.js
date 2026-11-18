import { AppError } from '../../../shared/http/asyncHandler.js';
import { tenantValue } from '../domain/superadminUser.js';

export const createSuperadminUserService = (repo, hasher) => ({
  list: () => repo.list(),

  async create(b) {
    if (!b.username || !b.password) throw new AppError('username y password son requeridos.', 400);
    const tenantId = tenantValue(b.tenant_id);
    const userId = await repo.insert({ ...b, tenantId, password: await hasher.hash(b.password) });
    if (b.org_id) await repo.addScope(userId, b.org_id, b.scope_role || 'STAFF', tenantId);
    return { success: true, userId, message: 'Usuario creado con éxito.' };
  },

  async update(id, b) {
    const tenantId = tenantValue(b.tenant_id);
    await repo.update(id, { ...b, tenantId, password: b.password ? await hasher.hash(b.password) : null });
    if (b.org_id !== undefined) {
      await repo.clearScopes(id);
      if (b.org_id) await repo.addScope(id, b.org_id, b.scope_role || 'STAFF', tenantId);
    }
    return { success: true, message: 'Usuario actualizado con éxito.' };
  },

  async remove(id) {
    const n = await repo.transferCount(id);
    if (n > 0) throw new AppError(`No se puede eliminar: el usuario tiene ${n} transferencia(s) de inventario registradas. Desactívalo en su lugar.`, 409);
    await repo.remove(id);
    return { success: true, message: 'Usuario eliminado con éxito.' };
  },

  async setScopes(id, { org_id, role, tenant_id }) {
    await repo.clearScopes(id);
    if (org_id) await repo.addScope(id, org_id, role || 'STAFF', tenant_id);
    return { success: true, message: 'Permisos actualizados con éxito.' };
  }
});
