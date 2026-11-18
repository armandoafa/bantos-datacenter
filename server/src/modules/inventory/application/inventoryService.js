// Casos de uso de inventario. `scopeFilter` es un puerto que resuelve qué filas puede ver el usuario.
import { AppError } from '../../../shared/http/asyncHandler.js';
import {
  newLocalUpyaId, requireSerial, validateTransfer, assertCanOriginate, validateAssign, validateUnassign,
  TRANSFER_NOT_FOUND, TRANSFER_ALREADY_REVERTED,
} from '../domain/inventory.js';

export const createInventoryService = (repo, scopeFilter) => ({
  async list(tenantId, q) {
    const scope = await scopeFilter(tenantId, q.userId, q.role, q.orgId, q.scopeRole, 'inventory', q.storeId, q.username);
    return repo.listScoped(tenantId, scope);
  },

  async create(tenantId, i) {
    requireSerial(i.serialNumber);
    const upyaId = newLocalUpyaId();
    await repo.insert(tenantId, upyaId, { serialNumber: i.serialNumber, model: i.model, variant: i.variant || null, status: i.status || 'UNASSIGNED' });
    return { success: true, upyaId };
  },

  async update(tenantId, id, i) {
    requireSerial(i.serialNumber);
    await repo.update(tenantId, id, { serialNumber: i.serialNumber, model: i.model || null, variant: i.variant || null, status: i.status || null });
    return { success: true };
  },

  async assign(tenantId, i) {
    validateAssign(i);
    if (i.inventoryIds.length > 0) await repo.assign(tenantId, i.sellerId, i.inventoryIds);
    return { success: true };
  },

  async unassign(tenantId, i) {
    validateUnassign(i);
    await repo.unassign(tenantId, i.inventoryIds);
    return { success: true };
  },

  async transfer(tenantId, i) {
    validateTransfer(i);
    const transferId = await repo.transfer(tenantId, i, assertCanOriginate);
    return { success: true, transferId };
  },

  async listTransfers(tenantId, f) {
    return { success: true, data: await repo.listTransfers(tenantId, f) };
  },

  async revertTransfer(tenantId, transferId, userId) {
    if (!userId) throw new AppError('User ID is required', 400);
    await repo.revertTransfer(tenantId, transferId, userId, { TRANSFER_NOT_FOUND, TRANSFER_ALREADY_REVERTED });
    return { success: true };
  },
});
