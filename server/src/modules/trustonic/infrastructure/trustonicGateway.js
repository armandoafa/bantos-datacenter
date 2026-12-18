// Adaptador del puerto `gateway` hacia el cliente HTTP real de Trustonic y el almacén de claves.
export const createTrustonicGateway = ({ pool, api, keys }) => ({
  lock: (t, imei, msg) => api.lockDevice(pool, t, imei, msg),
  lockMessage: (t, imei, msg) => api.lockMessageDevice(pool, t, imei, msg),
  unlock: (t, imei) => api.unlockDevice(pool, t, imei),
  archive: (t, imei) => api.archiveDevice(pool, t, imei),
  release: (t, imei, reason) => api.releaseDevice(pool, t, imei, reason),
  notify: (t, imei, title, message, kind) => api.notifyDevice(pool, t, imei, title, message, kind),
  pinUnlock: (t, imei) => api.pinUnlockDevice(pool, t, imei),
  reportStolen: (t, imei, kind) => api.reportStolenDevice(pool, t, imei, kind),
  transfer: (t, imei, target) => api.transferDevice(pool, t, imei, target),
  activate: (t, imei, service) => api.activateDevice(pool, t, imei, service),
  deactivate: (t, imei) => api.deactivateDevice(pool, t, imei),
  enroll: (t, devices, actor) => api.enrollDevices(pool, t, devices, actor),
  enrollStatus: (t, uploadId) => api.enrollStatus(pool, t, uploadId),
  getKey: (t) => keys.get(pool, t),
  verifyKey: (key) => keys.verify(key),
  saveKey: (t, key, actor) => keys.save(pool, t, key, actor),
  deleteKey: (t) => keys.delete(pool, t)
});
