// Casos de uso de configuración de tenant; dependen de un repositorio inyectado.
import { requireTenantId, pickChanges, withCreateDefaults } from '../domain/settings.js';

export const createSettingsService = (repo) => ({
  async get(tenantId) {
    return (await repo.find(requireTenantId(tenantId))) || {};
  },

  async save(tenantId, input) {
    requireTenantId(tenantId);
    const changes = pickChanges(input);
    if (await repo.exists(tenantId)) {
      if (Object.keys(changes).length) await repo.update(tenantId, changes);
    } else {
      await repo.insert(tenantId, withCreateDefaults(changes));
    }
    return { success: true };
  },
});
