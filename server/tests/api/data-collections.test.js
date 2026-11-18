import { describe, it, expect } from 'vitest';
import { get, post } from '../helpers/api.js';

describe('Colecciones de datos (módulo por capas)', () => {
  it('crea con id FORM-, estado por defecto y lista solo las del tenant', async () => {
    const c = await post('/api/backoffice/data-collections', { tenantId: 't-a', collectionData: { name: 'Form A', category: 'onboarding', questions: [{ q: 1 }] } });
    expect(c.status).toBe(200);
    expect(c.data.upya_id).toMatch(/^FORM-/);
    const a = await get('/api/backoffice/data-collections', { query: { tenantId: 't-a' } });
    const row = a.data.find(x => x.upya_id === c.data.upya_id);
    expect(row).toMatchObject({ name: 'Form A', status: 'ENABLED' });
    const b = await get('/api/backoffice/data-collections', { query: { tenantId: 't-b' } });
    expect(b.data.some(x => x.upya_id === c.data.upya_id)).toBe(false);
  });
});
