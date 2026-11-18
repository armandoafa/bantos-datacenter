import { describe, it, expect, vi } from 'vitest';
import { parseGenerate, canDelete } from '../../src/modules/licenses/domain/license.js';
import { createLicenseService } from '../../src/modules/licenses/application/licenseService.js';

const mk = (over = {}) => {
  const repo = { list: vi.fn(), insert: vi.fn(), update: vi.fn(), statusOf: vi.fn(async () => 'available'), remove: vi.fn(), trustonicInventory: vi.fn(), ...over };
  let n = 0; return { repo, s: createLicenseService(repo, { newKey: () => `K${++n}` }) };
};

describe('license domain', () => {
  it('valida datos de generación', () => {
    expect(parseGenerate({ tenant_id: 't', quantity: '3', unit_cost: '2.5' })).toMatchObject({ qty: 3, cost: 2.5, valid: true });
    expect(parseGenerate({ tenant_id: 't', quantity: 0 }).valid).toBe(false);
    expect(parseGenerate({ quantity: 2 }).valid).toBe(false);
  });
  it('solo se borran licencias no activas', () => { expect(canDelete('active')).toBe(false); expect(canDelete('available')).toBe(true); });
});

describe('license service', () => {
  it('genera N licencias con claves únicas', async () => {
    const { repo, s } = mk();
    const r = await s.generate({ tenant_id: 't', quantity: 3, unit_cost: 5 });
    expect(repo.insert).toHaveBeenCalledTimes(3);
    expect(repo.insert.mock.calls.map(c => c[0])).toEqual(['K1', 'K2', 'K3']);
    expect(r.message).toMatch(/3 licencias/);
  });
  it('rechaza generación incompleta (400)', async () => {
    await expect(mk().s.generate({ quantity: 1 })).rejects.toMatchObject({ status: 400 });
  });
  it('no elimina una licencia activa', async () => {
    const { repo, s } = mk({ statusOf: vi.fn(async () => 'active') });
    await expect(s.remove(1)).rejects.toMatchObject({ status: 400 });
    expect(repo.remove).not.toHaveBeenCalled();
  });
  it('estado de sincronización se mantiene en el servicio', () => {
    const { s } = mk(); expect(s.syncStatus()).toEqual({ isSyncing: false, lastSync: null });
    expect(s.sync().success).toBe(true);
  });
});
