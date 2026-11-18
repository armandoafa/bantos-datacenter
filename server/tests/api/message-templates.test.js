import { describe, it, expect } from 'vitest';
import { get, post, put, del } from '../helpers/api.js';

describe('Plantillas de mensaje (módulo por capas)', () => {
  it('CRUD completo y filtro por módulo', async () => {
    const c = await post('/api/backoffice/message-templates', { tenantId: 't-a', module: 'Ventas', message_type: 'recibo', message_text: 'Hola' });
    expect(c.status).toBe(201);
    const id = c.data.id;
    const l = await get('/api/backoffice/message-templates', { query: { tenantId: 't-a', module: 'Ventas' } });
    expect(l.data.some(t => t.id === id)).toBe(true);
    const other = await get('/api/backoffice/message-templates', { query: { tenantId: 't-b', module: 'Todos' } });
    expect(other.data.some(t => t.id === id)).toBe(false);
    const u = await put(`/api/backoffice/message-templates/${id}`, { module: 'Ventas', message_type: 'recibo', message_text: 'Editado' });
    expect(u.data.message_text).toBe('Editado');
    expect((await del(`/api/backoffice/message-templates/${id}`)).data.success).toBe(true);
  });
});
