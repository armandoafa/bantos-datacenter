// Casos de uso de tenants; dependen de un repositorio inyectado.
import { requireTenantKey, buildTenant } from '../domain/tenant.js';

export const createTenantService = (repo) => ({
  listPublic: () => repo.listActiveNames(),
  list: () => repo.listAll(),
  stats: () => repo.stats(),

  async create(input) {
    await repo.insert(requireTenantKey(input.tenant_id), buildTenant(input));
    return { success: true, message: 'Tenant registrado con éxito.' };
  },
  async update(tenantId, input) {
    await repo.update(tenantId, buildTenant(input));
    return { success: true, message: 'Tenant actualizado con éxito.' };
  },
  async remove(tenantId) {
    await repo.remove(tenantId);
    return { success: true, message: 'Tenant eliminado con éxito.' };
  },
});
