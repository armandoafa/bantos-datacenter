// Alta/actualización del cliente desde Ventas: sin duplicados y sin borrar datos ni fotos existentes.
import { describe, it, expect, vi } from 'vitest';
import { upsertSaleClient, saleClientFields } from '../../src/services/saleClient.js';

// Pool simulado: responde a los SELECT con las filas indicadas y registra todas las consultas.
const mockPool = (selectResponses = []) => {
  const calls = [];
  const queue = [...selectResponses];
  return {
    calls,
    query: vi.fn(async (sql, params) => {
      calls.push({ sql, params });
      if (/^\s*SELECT/i.test(sql)) return [queue.shift() || []];
      return [{ affectedRows: 1 }];
    }),
  };
};

const base = {
  first_name: 'Juan', last_name: 'Lora', email: 'juan@x.com', phone: '5551234567',
  phone_2: '5559999999', referenceName: 'Ana', address: 'Calle 1 #2', idType: 'INE',
  document_number: 'LOJU900101', idFront: 'data:image/jpeg;base64,AAA', selfie: 'data:image/jpeg;base64,BBB',
};

describe('saleClientFields', () => {
  it('arma el nombre con nombre y apellido y no usa idType como entity', () => {
    const f = saleClientFields(base);
    expect(f.name).toBe('Juan Lora');
    expect(f.external_id).toBe('LOJU900101');
    expect(f.address).toBe('Calle 1 #2');
    expect(Object.keys(f)).not.toContain('entity');
  });

  it('convierte vacíos en null para no sobrescribir datos', () => {
    const f = saleClientFields({ email: '  ', selfie: '' });
    expect(f.email).toBeNull();
    expect(f.client_selfie).toBeNull();
  });
});

describe('upsertSaleClient', () => {
  it('cliente seleccionado: actualiza y no crea uno nuevo', async () => {
    const pool = mockPool([[{ id: 7, upya_id: 'CLI-1', client_number: 'C001' }]]);
    const r = await upsertSaleClient(pool, 'tests', { ...base, client_id: 'CLI-1' }, { storeId: 3, username: 'vend1', userId: 9 });
    expect(r).toEqual({ upya_id: 'CLI-1', client_number: 'C001', created: false });
    expect(pool.calls.some((c) => /INSERT/i.test(c.sql))).toBe(false);
    const upd = pool.calls.find((c) => /UPDATE client_history/i.test(c.sql));
    expect(upd.sql).toMatch(/client_selfie = COALESCE\(\?, client_selfie\)/);
    expect(upd.sql).not.toMatch(/entity/);
    expect(upd.sql).not.toMatch(/client_number\s*=/);
    expect(upd.params).toContain('data:image/jpeg;base64,BBB');
    expect(upd.params.slice(-2)).toEqual([7, 'tests']);
  });

  it('sin fotos nuevas: pasa null para conservar las existentes (COALESCE)', async () => {
    const pool = mockPool([[{ id: 7, upya_id: 'CLI-1', client_number: 'C001' }]]);
    await upsertSaleClient(pool, 'tests', { ...base, client_id: 'CLI-1', idFront: '', selfie: undefined });
    const upd = pool.calls.find((c) => /UPDATE/i.test(c.sql));
    // client_id_front y client_selfie son los parámetros 10 y 11
    expect(upd.params[9]).toBeNull();
    expect(upd.params[10]).toBeNull();
  });

  it('sin cliente seleccionado pero con nº de documento existente: reutiliza el cliente', async () => {
    const pool = mockPool([[{ id: 11, upya_id: 'CLI-OLD', client_number: 'C777' }]]);
    const r = await upsertSaleClient(pool, 'tests', base, { storeId: 3, username: 'vend1' });
    expect(r.created).toBe(false);
    expect(r.upya_id).toBe('CLI-OLD');
    const sel = pool.calls[0];
    expect(sel.sql).toMatch(/external_id = \? AND tenant_id = \?/);
    expect(sel.params).toEqual(['LOJU900101', 'tests']);
    expect(pool.calls.some((c) => /INSERT/i.test(c.sql))).toBe(false);
  });

  it('cliente seleccionado inexistente cae a la búsqueda por documento', async () => {
    const pool = mockPool([[], [{ id: 12, upya_id: 'CLI-DOC', client_number: 'C1' }]]);
    const r = await upsertSaleClient(pool, 'tests', { ...base, client_id: 'CLI-GONE' });
    expect(r.upya_id).toBe('CLI-DOC');
  });

  it('cliente nuevo: INSERT con tienda, agente, usuario creador, dirección y fotos', async () => {
    const pool = mockPool([[]]);
    const r = await upsertSaleClient(pool, 'tests', base, { storeId: '3', username: 'vend1', userId: '9' });
    expect(r.created).toBe(true);
    expect(r.upya_id).toMatch(/^CLI-\d+$/);
    const ins = pool.calls.find((c) => /INSERT INTO client_history/i.test(c.sql));
    expect(ins).toBeTruthy();
    expect(ins.sql).not.toMatch(/entity/);
    const p = ins.params;
    expect(p[2]).toBe('tests');      // tenant_id
    expect(p[3]).toBe(3);            // store_id
    expect(p[4]).toBe('Juan Lora');  // name
    expect(p[8]).toBe('juan@x.com'); // email
    expect(p[12]).toBe('Calle 1 #2'); // address
    expect(p[13]).toBe('vend1');     // agent
    expect(p[14]).toBe(9);           // created_by_user_id
    expect(p[15]).toBe(base.idFront);
    expect(p[16]).toBe(base.selfie);
  });

  it('exige tenant', async () => {
    await expect(upsertSaleClient(mockPool(), null, base)).rejects.toThrow(/tenantId/);
  });
});
