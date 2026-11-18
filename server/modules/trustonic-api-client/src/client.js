import axios from 'axios';
import DeviceEndpoints from './endpoints/device.js';
import ServiceEndpoints from './endpoints/service.js';
import QueryEndpoints from './endpoints/query.js';
import InventoryEndpoints from './endpoints/inventory.js';

export class TrustonicClient {
  constructor(apiKey, tenantId = process.env.TRUSTONIC_TENANT_ID || null) {
    this.apiKey = apiKey;
    this.tenantId = tenantId; // Header tenantId (opcional): si no se envía, la API usa el tenant por defecto del usuario
    this.baseURL = 'https://api.cloud.trustonic.com/api/v2';
    this.token = null;

    // Inicializar axios default
    this.client = axios.create({
      baseURL: this.baseURL,
      headers: {
        'Content-Type': 'application/json'
      }
    });

    // Módulos
    this.device = new DeviceEndpoints(this);
    this.service = new ServiceEndpoints(this);
    this.query = new QueryEndpoints(this);
    this.inventory = new InventoryEndpoints(this);
  }

  // Cliente que opera sobre otro tenant (header tenantId). Comparte API key y token.
  forTenant(tenantId) {
    const c = new TrustonicClient(this.apiKey, tenantId);
    if (this.token) { c.token = this.token; c.client.defaults.headers.common['Authorization'] = `Bearer ${this.token}`; }
    return c;
  }

  async authorize() {
    if (!this.apiKey) throw new Error('Trustonic API Key is required');
    try {
      const response = await axios.post(`${this.baseURL}/authorization/token`, {}, {
        headers: {
          'Content-Type': 'application/json',
          'apikey': this.apiKey
        }
      });
      this.token = response.data.token;
      
      this.client.defaults.headers.common['Authorization'] = `Bearer ${this.token}`;
      return this.token;
    } catch (error) {
      this._handleError(error, 'Authorization');
    }
  }

  async ensureAuthorized() {
    if (!this.token) {
      await this.authorize();
    }
  }

  // Wrapper para manejar peticiones de forma estandarizada
  async request(config) {
    await this.ensureAuthorized();
    
    // Header tenantId (PDF API v2): por petición (config.headers.tenantId) o el tenant por defecto del cliente
    if (this.tenantId && !(config.headers && config.headers.tenantId)) {
      config.headers = { ...(config.headers || {}), tenantId: this.tenantId };
    }

    try {
      const response = await this.client(config);
      return response.data;
    } catch (error) {
      // Si el error es 401 Unauthorized, el token expiró. Intentar renovar 1 vez.
      if (error.response && error.response.status === 401 && !config._retry) {
        config._retry = true;
        await this.authorize();
        return this.client(config).then(res => res.data).catch(err => this._handleError(err, config.url));
      }
      this._handleError(error, config.url);
    }
  }

  _handleError(error, context) {
    if (error.response) {
      const errData = error.response.data;
      throw new Error(`Trustonic API Error [${context}] (${error.response.status}): ${errData.message || JSON.stringify(errData)}`);
    } else if (error.request) {
      throw new Error(`Trustonic API No Response [${context}]: ${error.message}`);
    } else {
      throw new Error(`Trustonic API Request Error [${context}]: ${error.message}`);
    }
  }
}
