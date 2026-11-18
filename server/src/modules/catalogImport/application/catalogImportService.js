import { AppError } from '../../../shared/http/asyncHandler.js';
import { normalizeItem } from '../domain/importItem.js';

export const createCatalogImportService = (repo) => ({
  list: (tenantId) => repo.manufacturers(tenantId),

  async addManufacturer(tenantId, manufacturer) {
    if (!tenantId || !manufacturer) throw new AppError('Missing required fields', 400);
    await repo.addManufacturer(tenantId, manufacturer);
    return { success: true, manufacturer };
  },

  models: (tenantId, manufacturer) => repo.models(tenantId, manufacturer),
  async addModel(tenantId, manufacturer, model) {
    if (!tenantId || !manufacturer || !model) throw new AppError('Missing required fields', 400);
    await repo.addModel(tenantId, manufacturer, model);
    return { success: true, model };
  },

  async importBatch(tenantId, username, items) {
    if (!tenantId || !Array.isArray(items) || items.length === 0) {
      const e = new AppError('Tenant ID y lista de elementos son requeridos.', 400);
      e.body = { success: false, message: e.message }; throw e;
    }
    let productsCount = 0, inventoryCount = 0, devicesCount = 0;
    try {
      for (const item of items) {
        const n = normalizeItem(item);
        await repo.upsertProduct(tenantId, n); productsCount++;
        if (n.serial) { await repo.upsertInventory(tenantId, n.serial, n.name); inventoryCount++; }
        if (n.imei1) { await repo.upsertDevice(tenantId, n); devicesCount++; }
      }
      if (username) {
        const uid = await repo.userIdByUsername(username);
        if (uid !== null) await repo.log(uid, tenantId, { count: items.length, productsCount, inventoryCount, devicesCount });
      }
    } catch (error) {
      console.error('Error in batch product import:', error);
      const e = new AppError('Error procesando la importación masiva: ' + error.message, 500);
      e.body = { success: false, message: e.message }; throw e;
    }
    return {
      success: true,
      message: `Importación completada: ${productsCount} productos, ${inventoryCount} series, ${devicesCount} IMEIs procesados.`,
      stats: { productsCount, inventoryCount, devicesCount, total: items.length }
    };
  }
});
