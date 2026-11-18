import { AppError } from '../../../shared/http/asyncHandler.js';
import { ACTIONS, canManageKey, envKeyName } from '../domain/trustonic.js';

export const createTrustonicService = (repo, gw, env) => {
  // Valida que quien opera sea gestor de claves del tenant; devuelve el username del actor.
  const requireManager = async (actor, tenantId) => {
    if (!tenantId) throw new AppError('tenantId es requerido', 400);
    if (!actor) throw new AppError('Usuario no identificado', 403);
    if (!canManageKey(await repo.userByUsername(actor), tenantId)) {
      throw new AppError('Solo el administrador del tenant o un usuario global puede gestionar la API key de Trustonic', 403);
    }
    return actor;
  };

  return {
    async enroll(actor, tenantId, devices) {
      await requireManager(actor, tenantId);
      return gw.enroll(tenantId, devices, actor);
    },
    async enrollStatus(actor, tenantId, uploadId) {
      await requireManager(actor, tenantId);
      return gw.enrollStatus(tenantId, uploadId);
    },

    async keyInfo(actor, tenantId) {
      await requireManager(actor, tenantId);
      const row = await repo.keyInfo(tenantId);
      const fromEnv = !row?.configured && !!env[envKeyName(tenantId)];
      return {
        configured: !!row?.configured || fromEnv,
        source: row?.configured ? 'database' : (fromEnv ? 'env' : null),
        last4: row?.trustonic_key_last4 || null,
        updatedAt: row?.trustonic_key_updated_at || null,
        updatedBy: row?.trustonic_key_updated_by || null
      };
    },
    async saveKey(actor, tenantId, apiKey) {
      await requireManager(actor, tenantId);
      const key = String(apiKey || '').trim();
      if (key.length < 16) throw new AppError('La API key no es válida', 400);
      let check;
      try { check = await gw.verifyKey(key); }
      catch (e) { throw new AppError(`Trustonic rechazó la API key: ${e.message}`, 400); }
      if (check.tenants.length > 0 && check.tenants.length < 20 && !check.tenants.includes(tenantId)) {
        throw new AppError(`La API key es válida pero no pertenece al tenant "${tenantId}"`, 400);
      }
      await gw.saveKey(tenantId, key, actor);
      return { success: true, last4: key.slice(-4) };
    },
    async testKey(actor, tenantId) {
      await requireManager(actor, tenantId);
      const key = await gw.getKey(tenantId);
      if (!key) throw new AppError('No hay API key configurada para este tenant', 404);
      const check = await gw.verifyKey(key);
      return { success: true, tenantsVisible: check.tenants.length };
    },
    async deleteKey(actor, tenantId) {
      await requireManager(actor, tenantId);
      await gw.deleteKey(tenantId);
      return { success: true };
    },

    async listDevices(tenantId) {
      return { devices: await repo.devices(tenantId), summary: await repo.summary(tenantId) };
    },
    async createDevice(tenantId, d) { await repo.insertDevice(tenantId, d); return { success: true }; },
    async updateDevice(tenantId, imei1, d) { await repo.updateDevice(tenantId, imei1, d); return { success: true }; },

    // Ejecuta una acción sobre el dispositivo. Si el proveedor no confirma, no se toca el estado local.
    async act(tenantId, body) {
      const { action, imei, comment, message, lockMessage, reason } = body;
      if (!imei) throw new AppError('IMEI requerido', 400);
      const spec = ACTIONS[String(action || '').toLowerCase()];
      if (!spec) throw new AppError('Acción de Trustonic no válida', 400);
      let apiResult;
      try { apiResult = await spec.call(gw, tenantId, imei, body); }
      catch (err) { apiResult = { message: err.message }; }
      if (!apiResult || apiResult.success !== true) {
        const e = new AppError(apiResult?.message || 'Trustonic no confirmó la operación', 502);
        e.body = { success: false, action, imei, error: e.message };
        throw e;
      }
      if (spec.status) await repo.setStatus(imei, spec.status);
      await repo.logAction(imei, tenantId, action, spec.status, comment || message || lockMessage || reason || 'Sin comentario');
      return { success: true, action, imei, status: spec.status, result: apiResult };
    }
  };
};
