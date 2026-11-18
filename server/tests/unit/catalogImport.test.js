import { describe, it, expect, vi } from 'vitest';
import { normalizeItem } from '../../src/modules/catalogImport/domain/importItem.js';
import { createCatalogImportService } from '../../src/modules/catalogImport/application/catalogImportService.js';
import { tenantValue } from '../../src/modules/superadminUsers/domain/superadminUser.js';
import { createSuperadminUserService } from '../../src/modules/superadminUsers/application/superadminUserService.js';

describe('importItem', () => {
  it('aplica valores por defecto', () => {
    const n = normalizeItem({}, 1, () => 0.5);
    expect(n).toMatchObject({ name: 'Producto Sin Nombre', ref: 'REF-1-500', category: 'General', manufacturer: 'Genérico', baseValue: 0, isSerialized: false, serial: null, imei1: null });
  });
  it('detecta series e IMEIs', () => {
    const n = normalizeItem({ name: ' X ', serial_number: ' S1 ', imei1: '123', brand: 'Moto', is_lockable: 1 });
    expect(n).toMatchObject({ name: 'X', serial: 'S1', imei1: '123', manufacturer: 'Moto', isSerialized: true, isLockable: 1 });
  });
});

describe('catalogImport service', () => {
  const mk = () => ({ upsertProduct: vi.fn(), upsertInventory: vi.fn(), upsertDevice: vi.fn(), userIdByUsername: vi.fn(async () => 5), log: vi.fn(), addManufacturer: vi.fn(), manufacturers: vi.fn() });
  it('valida entrada', async () => {
    const s = createCatalogImportService(mk());
    await expect(s.importBatch('t', 'u', [])).rejects.toMatchObject({ status: 400, body: { success: false } });
    await expect(s.addManufacturer('t', '')).rejects.toMatchObject({ status: 400 });
  });
  it('cuenta productos, series e IMEIs', async () => {
    const repo = mk();
    const r = await createCatalogImportService(repo).importBatch('t', 'u', [{ name: 'A', serial_number: 'S', imei1: '1' }, { name: 'B' }]);
    expect(r.stats).toEqual({ productsCount: 2, inventoryCount: 1, devicesCount: 1, total: 2 });
    expect(repo.log).toHaveBeenCalled();
  });
  it('error de BD responde 500 con success:false', async () => {
    const repo = mk(); repo.upsertProduct = vi.fn(async () => { throw new Error('db'); });
    await expect(createCatalogImportService(repo).importBatch('t', null, [{ name: 'A' }])).rejects.toMatchObject({ status: 500, body: { success: false } });
  });
});

describe('superadminUsers', () => {
  const mk = () => ({ insert: vi.fn(async () => 9), addScope: vi.fn(), update: vi.fn(), clearScopes: vi.fn(), transferCount: vi.fn(async () => 0), remove: vi.fn() });
  const hasher = { hash: vi.fn(async (p) => `h:${p}`) };
  it('tenant NULL es global', () => { expect(tenantValue('NULL')).toBeNull(); expect(tenantValue('')).toBeNull(); expect(tenantValue('t')).toBe('t'); });
  it('crea usuario con contraseña hasheada y scope', async () => {
    const repo = mk();
    const r = await createSuperadminUserService(repo, hasher).create({ username: 'u', password: 'p', tenant_id: 'NULL', org_id: 3 });
    expect(repo.insert).toHaveBeenCalledWith(expect.objectContaining({ password: 'h:p', tenantId: null }));
    expect(repo.addScope).toHaveBeenCalledWith(9, 3, 'STAFF', null);
    expect(r.userId).toBe(9);
  });
  it('exige username y password', async () => {
    await expect(createSuperadminUserService(mk(), hasher).create({ username: 'u' })).rejects.toMatchObject({ status: 400 });
  });
  it('no elimina usuarios con transferencias (409)', async () => {
    const repo = mk(); repo.transferCount = vi.fn(async () => 2);
    await expect(createSuperadminUserService(repo, hasher).remove(1)).rejects.toMatchObject({ status: 409 });
    expect(repo.remove).not.toHaveBeenCalled();
  });
});
