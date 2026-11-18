// Casos de uso del catálogo. `scopeFilter` es el puerto de visibilidad por rol/alcance.
import { buildProduct, newProductId, isSellerView, attachStock, inStock, isCentralStoreName } from '../domain/product.js';

export const createProductService = (repo, scopeFilter) => ({
  async list(tenantId, q) {
    const { userId, orgId } = q;
    if (isSellerView(q) && userId) {
      const counts = await repo.assignedInventoryCounts(tenantId, userId);
      return inStock(attachStock(await repo.list(tenantId), counts));
    }
    const scope = await scopeFilter(tenantId, userId, q.role, orgId, q.scopeRole, 'inventory', q.storeId);
    const counts = await repo.scopedInventoryCounts(tenantId, scope);
    let result = attachStock(await repo.list(tenantId), counts);
    if (orgId) {
      const orgName = await repo.orgName(orgId);
      if (!(orgName !== null && isCentralStoreName(orgName))) result = inStock(result);
    }
    return result;
  },

  async create(tenantId, username, data) {
    const id = newProductId(data);
    await repo.insert(tenantId, id, buildProduct(data));
    await repo.logOperation(username, tenantId, 'PRODUCT_CREATE', id, data);
    return { success: true, id };
  },

  async update(tenantId, username, id, data) {
    await repo.update(tenantId, id, buildProduct(data));
    await repo.logOperation(username, tenantId, 'PRODUCT_EDIT', id, data);
    return { success: true };
  },

  async remove(tenantId, id) { await repo.remove(tenantId, id); return { success: true }; },
});
