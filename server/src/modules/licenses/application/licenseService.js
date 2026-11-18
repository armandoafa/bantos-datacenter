import { AppError } from '../../../shared/http/asyncHandler.js';
import { canDelete, parseGenerate } from '../domain/license.js';

export const createLicenseService = (repo, { newKey }) => {
  const syncState = { isSyncing: false, lastSync: null };
  return {
    list: (tenantId) => repo.list(tenantId),
    async generate(body) {
      const g = parseGenerate(body);
      if (!g.valid) throw new AppError('Faltan datos obligatorios (tenant_id, quantity).', 400);
      for (let i = 0; i < g.qty; i++) await repo.insert(newKey(), g.tenantId, g.cost);
      return { success: true, message: `Se generaron ${g.qty} licencias exitosamente.` };
    },
    async update(id, { status, device_imei }) { await repo.update(id, status, device_imei); return { success: true, message: 'Licencia actualizada.' }; },
    async remove(id) {
      const st = await repo.statusOf(id);
      if (st !== null && !canDelete(st)) throw new AppError('No se puede eliminar una licencia activa.', 400);
      await repo.remove(id);
      return { success: true, message: 'Licencia eliminada.' };
    },
    trustonicInventory: () => repo.trustonicInventory(),
    syncStatus: () => syncState,
    // La sincronización real ocurre por webhooks; este endpoint solo apaga el indicador.
    sync() { syncState.isSyncing = false; return { success: true, message: 'La sincronización se realiza automáticamente vía Webhooks.' }; }
  };
};
