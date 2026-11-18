// Endpoints de inventario — Telecoms Platform API v2 (PDF Oct 26, sección 2).
export default class InventoryEndpoints {
  constructor(client) {
    this.client = client;
  }

  /**
   * 2.1 Upload Devices — POST /inventory/upload
   * @param {Array<object>} deviceList  [{ deviceUid, idType, deviceType, additionalInfo?, reloadTime?, reloadTimeUnit?, reloadDays?, serviceList? }]
   */
  async upload(deviceList) {
    return this.client.request({ method: 'POST', url: '/inventory/upload', data: { deviceList } });
  }

  /** 2.2 Upload Status — GET /inventory?uploadId= */
  async uploadStatus(uploadId, pageNum = 1, pageSize = 1000) {
    return this.client.request({ method: 'GET', url: '/inventory', params: { uploadId, pageNum, pageSize } });
  }
}
