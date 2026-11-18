// Aplicación: casos de uso. Dependen de un "repositorio" inyectado (puerto), no de MySQL.
import { buildOrgUnit } from '../domain/orgUnit.js';

const createOrgService = (repo) => ({
  list: (tenantId) => repo.list(tenantId),

  async create(tenantId, input) {
    const unit = buildOrgUnit(input);
    const upyaId = input.upya_id || `local-${Date.now()}`;
    const id = await repo.create(tenantId, unit, upyaId);
    return { id, upya_id: upyaId };
  },

  async update(tenantId, id, input) {
    await repo.update(tenantId, id, buildOrgUnit(input));
    return { success: true };
  },

  async remove(tenantId, id) {
    await repo.remove(tenantId, id);
    return { success: true };
  },
});

export { createOrgService };
