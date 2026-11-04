// Endpoints de servicio — Telecoms Platform API v2 (PDF Oct 26, sección 3).
const toArray = (v) => (Array.isArray(v) ? v : [v]);

export default class ServiceEndpoints {
  constructor(client) {
    this.client = client;
  }

  /**
   * 3.1 Activate — POST /service/activate
   * @param {Array|String} imeis
   * @param {Object} opts { serviceName='deviceFinancing', paymentMethod='postpaid'|'prepaid', serviceTenure, reloadDays }
   */
  async activate(imeis, { serviceName = 'deviceFinancing', paymentMethod = 'postpaid', serviceTenure = null, reloadDays = null } = {}) {
    return this.client.request({
      method: 'POST',
      url: '/service/activate',
      data: {
        deviceList: toArray(imeis).map((deviceUid) => ({
          deviceUid,
          ...(reloadDays && paymentMethod === 'prepaid' ? { reloadDays } : {}),
          serviceList: [{ serviceName, ...(serviceTenure ? { serviceTenure } : {}), paymentMethod }]
        }))
      }
    });
  }

  /**
   * 3.2 Deactivate — DELETE /service (cuerpo con deviceList)
   * deactivateReason: tenureEnd | soldForCash | cancel | lost | stolen | other
   */
  async deactivate(imeis, { serviceName = 'deviceFinancing', deactivateReason = 'other', additionalRemarks = null } = {}) {
    return this.client.request({
      method: 'DELETE',
      url: '/service',
      data: {
        deviceList: toArray(imeis).map((deviceUid) => ({
          deviceUid,
          serviceList: [{ serviceName, deactivateReason, ...(additionalRemarks ? { additionalRemarks } : {}) }]
        }))
      }
    });
  }

  /** 3.3 Update — PATCH /service (reloadDays extiende la validez prepago) */
  async update(imeis, reloadDays, { serviceName = 'deviceFinancing', paymentMethod = 'prepaid', serviceTenure = null } = {}) {
    return this.client.request({
      method: 'PATCH',
      url: '/service',
      data: {
        deviceList: toArray(imeis).map((deviceUid) => ({
          deviceUid,
          reloadDays,
          serviceList: [{ serviceName, ...(serviceTenure ? { serviceTenure: String(serviceTenure) } : {}), paymentMethod }]
        }))
      }
    });
  }

  /** 3.4 Status — GET /service?serviceOrderId= */
  async status(serviceOrderId, pageNum = 1, pageSize = 1000) {
    return this.client.request({
      method: 'GET',
      url: '/service',
      params: { serviceOrderId, pageNum, pageSize }
    });
  }
}
