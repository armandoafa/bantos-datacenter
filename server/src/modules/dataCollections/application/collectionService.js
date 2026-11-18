// Casos de uso. `remote` es un puerto opcional para sincronizar ediciones con el sistema externo (Upya).
import { buildCollection, newCollectionId } from '../domain/collection.js';

export const createCollectionService = (repo, remote) => ({
  list: (tenantId) => repo.list(tenantId),

  async create(tenantId, data) {
    const upyaId = data.upya_id || newCollectionId();
    await repo.insert(tenantId, upyaId, buildCollection(data));
    return { success: true, upya_id: upyaId };
  },

  async update(tenantId, id, data) {
    if (remote) await remote.update(tenantId, id, data);
    await repo.update(tenantId, id, buildCollection(data));
    return { success: true };
  },
});
