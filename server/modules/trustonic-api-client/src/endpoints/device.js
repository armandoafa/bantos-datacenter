// Endpoints de gestión de dispositivos — Telecoms Platform API v2 (PDF "Telecoms Platform API v2 Oct 26", sección 4).
// Todas las rutas cuelgan de /api/v2/device/... y usan listas con `deviceUid` (IMEI o serial).
const toArray = (v) => (Array.isArray(v) ? v : [v]);

export default class DeviceEndpoints {
  constructor(client) {
    this.client = client;
  }

  /** 4.1 Notify — POST /device/notify */
  async message(imeis, title, content = '', notificationType = 'headsup') {
    return this.client.request({
      method: 'POST',
      url: '/device/notify',
      data: {
        messageList: toArray(imeis).map((deviceUid) => ({
          deviceUid, notificationType, notificationTitle: title, notificationContent: content
        }))
      }
    });
  }

  /** 4.2 Lock — POST /device/lock. lockType: lock | temporaryLock */
  async lock(imeis, lockMsgContent = '', lockMsgTitle = '', opts = {}) {
    return this.client.request({
      method: 'POST',
      url: '/device/lock',
      data: {
        lockList: toArray(imeis).map((deviceUid) => ({
          deviceUid,
          lockType: opts.lockType || 'lock',
          ...(opts.lockDuration ? { lockDuration: opts.lockDuration, lockDurationTimeUnit: opts.lockDurationTimeUnit || 'minute' } : {}),
          ...(lockMsgTitle ? { lockMsgTitle } : {}),
          ...(lockMsgContent ? { lockMsgContent } : {})
        }))
      }
    });
  }

  /** 4.3 Unlock — POST /device/unlock. nextDue (UNIX seg) o validityDays (días) son obligatorios en PAYG/prepago */
  async unlock(imeis, { nextDue = null, validityDays = null } = {}) {
    return this.client.request({
      method: 'POST',
      url: '/device/unlock',
      data: {
        unLockList: toArray(imeis).map((deviceUid) => ({
          deviceUid,
          ...(nextDue ? { nextDue } : {}),
          ...(!nextDue && validityDays ? { validityDays } : {})
        }))
      }
    });
  }

  /** 4.4 PIN unlock — POST /device/pinunlock */
  async pinUnlock(imeis, { challenge = null, validity = null } = {}) {
    return this.client.request({
      method: 'POST',
      url: '/device/pinunlock',
      data: {
        pinUnlockList: toArray(imeis).map((deviceUid) => ({
          deviceUid,
          ...(challenge ? { challenge } : {}),
          ...(validity ? { validity: String(validity) } : {})
        }))
      }
    });
  }

  /** 4.5 Release — PUT /device/release */
  async release(imeis, reason = null) {
    return this.client.request({
      method: 'PUT',
      url: '/device/release',
      data: { deviceReleaseList: toArray(imeis).map((deviceUid) => ({ deviceUid, ...(reason ? { reason } : {}) })) }
    });
  }

  /** 4.6 Archive — POST /device/archive */
  async archive(imeis) {
    return this.client.request({
      method: 'POST',
      url: '/device/archive',
      data: { archiveList: toArray(imeis).map((deviceUid) => ({ deviceUid })) }
    });
  }

  /** 4.7 Reload — POST /device/reload. Actualiza la próxima fecha de pago de un dispositivo PAYG activo (nextDue UNIX seg o reloadDays) */
  async reload(imeis, { nextDue = null, reloadDays = null } = {}) {
    return this.client.request({
      method: 'POST',
      url: '/device/reload',
      data: {
        reloadList: toArray(imeis).map((deviceUid) => ({
          deviceUid,
          ...(nextDue ? { nextDue } : { reloadDays })
        }))
      }
    });
  }

  /** 4.9 Theft — POST /device/theft (ver PDF para campos exactos) */
  async theft(payload) {
    return this.client.request({ method: 'POST', url: '/device/theft', data: payload });
  }
}
