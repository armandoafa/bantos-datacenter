import { describe, it, expect } from 'vitest';
import { get } from '../helpers/api.js';

// Ninguna lectura del backoffice debe responder 5xx con un tenant válido.
const READS = [
  '/api/backoffice/summary', '/api/backoffice/settings', '/api/backoffice/payment-plans', '/api/backoffice/org-structure',
  '/api/backoffice/message-templates', '/api/backoffice/users', '/api/backoffice/actions', '/api/backoffice/drafts',
  '/api/backoffice/data-collections', '/api/backoffice/clients', '/api/backoffice/trustonic-devices', '/api/backoffice/trustonic-logs',
  '/api/backoffice/contracts', '/api/backoffice/inventory', '/api/backoffice/inventory/transfers', '/api/backoffice/payments',
  '/api/backoffice/manufacturers', '/api/backoffice/products', '/api/backoffice/audit', '/api/backoffice/tenant-list'
];

describe('Humo: lecturas del backoffice', () => {
  for (const url of READS) {
    it(`GET ${url}`, async () => {
      const r = await get(url, { query: { tenantId: 't-a' } });
      expect(r.status, JSON.stringify(r.data).slice(0, 300)).toBeLessThan(500);
    });
  }
});
