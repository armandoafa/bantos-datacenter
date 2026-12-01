import { describe, it, expect } from 'vitest';
import { validateTransfer, assertCanOriginate, validateAssign } from '../../src/modules/inventory/domain/inventory.js';
import { createInventoryService } from '../../src/modules/inventory/application/inventoryService.js';

describe('dominio inventario', () => {
  it('valida una transferencia', () => {
    expect(() => validateTransfer({ destStoreId: 1, inventoryIds: [], userId: 1 })).toThrow(/required/);
    expect(() => validateTransfer({ destStoreId: 1, inventoryIds: [1] })).toThrow(/User ID/);
    expect(() => validateTransfer({ destStoreId: 1, inventoryIds: [1], userId: 1 })).not.toThrow();
  });
  it('solo la tienda central origina transferencias', () => {
    expect(() => assertCanOriginate(null, 5)).not.toThrow();
    expect(() => assertCanOriginate({ id: 1, name: 'Central' }, '1')).not.toThrow();
    expect(() => assertCanOriginate({ id: 1, name: 'Central' }, 2)).toThrow(/Central/);
  });
  it('asignar exige vendedor y lista', () => {
    expect(() => validateAssign({ inventoryIds: [1] })).toThrow();
  });
  it('asignar lista vacía no toca la base', async () => {
    let called = false;
    const svc = createInventoryService({ assign: async () => { called = true; } }, async () => ({}));
    expect(await svc.assign('t', { sellerId: 1, inventoryIds: [] })).toEqual({ success: true });
    expect(called).toBe(false);
  });
  it('list usa el puerto de alcance inyectado', async () => {
    const svc = createInventoryService({ listScoped: async (t, s) => [t, s.filter] }, async () => ({ filter: '1=1', params: [] }));
    expect(await svc.list('t-a', {})).toEqual(['t-a', '1=1']);
  });
  it('rechaza crear un IMEI que ya existe en el tenant (409)', async () => {
    let inserted = false;
    const svc = createInventoryService({ findBySerial: async () => ({ id: 1, upya_id: 'INV-1', model: 'X' }), insert: async () => { inserted = true; } }, async () => ({}));
    await expect(svc.create('t', { serialNumber: ' 354844941584602 ', model: 'X' })).rejects.toMatchObject({ status: 409 });
    expect(inserted).toBe(false);
  });
  it('crea si el IMEI no existe y lo guarda sin espacios', async () => {
    let saved;
    const svc = createInventoryService({ findBySerial: async () => null, insert: async (t, id, d) => { saved = d; } }, async () => ({}));
    await svc.create('t', { serialNumber: ' 111 ', model: 'X' });
    expect(saved.serialNumber).toBe('111');
  });
  it('editar: permite conservar su propio IMEI pero no usar el de otro', async () => {
    const repo = { findBySerial: async () => ({ id: 5, upya_id: 'INV-5' }), update: async () => {} };
    const svc = createInventoryService(repo, async () => ({}));
    await expect(svc.update('t', 5, { serialNumber: '111' })).resolves.toEqual({ success: true });
    await expect(svc.update('t', 'INV-5', { serialNumber: '111' })).resolves.toEqual({ success: true });
    await expect(svc.update('t', 6, { serialNumber: '111' })).rejects.toMatchObject({ status: 409 });
  });
});
