import { describe, it, expect, vi } from 'vitest';
import { parsePdfDeposits, parseCsvDeposits, isPdf, matchDeposits } from '../../src/modules/insight/domain/bankStatement.js';
import { createInsightService } from '../../src/modules/insight/application/insightService.js';
import { createInsightHub } from '../../src/modules/insight/infrastructure/insightHub.js';

const PDF = [
  '01-ENE-26 SALDO ANTERIOR $1,000.00',
  '02-ENE-26 DEPOSITO SPEI',
  'REFERENCIA ABC $500.00 $1,500.00',
  '03-ENE-26 RETIRO $200.00 $1,300.00',
  '04-ENE-26 DEPOSITO TARJETA $96.50 $1,396.50'
].join('\n');

describe('bank statement', () => {
  it('detecta solo depósitos (saldo que sube) en PDF', () => {
    const d = parsePdfDeposits(PDF);
    expect(d.map(x => x.amount)).toEqual([500, 96.5]);
    expect(d[0].description).toMatch(/DEPOSITO SPEI/);
  });
  it('lee depósitos de CSV e ignora filas sin depósito', () => {
    expect(parseCsvDeposits([{ Deposito: '10.5', Fecha: 'x', Descripcion: 'a' }, { Deposito: '0' }, {}])).toHaveLength(1);
  });
  it('detecta PDF por extensión', () => { expect(isPdf('E.PDF')).toBe(true); expect(isPdf('e.csv')).toBe(false); });
  it('concilia cada pago una sola vez', () => {
    const r = matchDeposits([{ amount: 96.5 }, { amount: 96.5 }, { amount: 5 }], [{ id: 1, estimated_net: '96.50' }]);
    expect(r.matches).toHaveLength(1); expect(r.unmatched).toBe(2);
  });
});

describe('insight service', () => {
  const mk = (over = {}) => {
    const repo = { pendingForReconcile: vi.fn(async () => [{ id: 7, estimated_net: '96.50' }]), markReconciled: vi.fn(), dashboard: vi.fn(), trustonicStats: vi.fn(), ...over };
    const reader = { readPdfText: vi.fn(async () => PDF), readCsvRecords: vi.fn(async () => []), cleanup: vi.fn() };
    return { repo, reader, s: createInsightService(repo, { statementReader: reader, trustonicSync: { run: vi.fn(async () => ({ success: false, message: 'x' })) } }) };
  };
  it('sin archivo: 400', async () => { await expect(mk().s.reconcile(undefined)).rejects.toMatchObject({ status: 400 }); });
  it('concilia, marca el pago y limpia el archivo', async () => {
    const { s, repo, reader } = mk();
    const r = await s.reconcile({ originalname: 'e.pdf', path: '/tmp/x' });
    expect(repo.markReconciled).toHaveBeenCalledWith(7, expect.any(String));
    expect(r).toMatchObject({ successCount: 1, unReconciledCount: 1, totalDepositsFound: 2 });
    expect(reader.cleanup).toHaveBeenCalledWith('/tmp/x');
  });
  it('si falla la lectura: 500 y también limpia', async () => {
    const { s, reader } = mk(); reader.readPdfText.mockRejectedValueOnce(new Error('bad'));
    await expect(s.reconcile({ originalname: 'e.pdf', path: '/tmp/x' })).rejects.toMatchObject({ status: 500 });
    expect(reader.cleanup).toHaveBeenCalled();
  });
  it('dashboard convierte nulos a 0', async () => {
    const { s } = mk({ dashboard: vi.fn(async () => ({ total_value: null, paid_value: '5', total_contracts: 2, total_clients: 1, total_devices: 0, monthly: [], byStatus: [] })) });
    expect(await s.dashboard('t')).toMatchObject({ totalValue: 0, paidValue: 5, totalContracts: 2 });
  });
  it('sincronización fallida responde 500 con su cuerpo', async () => {
    await expect(mk().s.syncTrustonic()).rejects.toMatchObject({ status: 500, body: { success: false } });
  });
});

describe('insight hub', () => {
  it('difunde a los clientes y tolera uno roto', () => {
    const hub = createInsightHub(); const ok = { write: vi.fn() }; const bad = { write: () => { throw new Error('x'); } };
    hub.add(bad); hub.add(ok); hub.notify({ a: 1 });
    expect(ok.write).toHaveBeenCalledWith('data: {"a":1}\n\n');
    hub.remove(ok); expect(hub.size()).toBe(1);
  });
});

describe('insight tenants (selector público, sin credenciales)', () => {
  it('delega en el repositorio', async () => {
    const repo = { tenants: vi.fn().mockResolvedValue([{ id: 1, tenant_id: 't-a', company_name: 'A' }]) };
    const svc = createInsightService(repo, {});
    expect(await svc.tenants()).toEqual([{ id: 1, tenant_id: 't-a', company_name: 'A' }]);
  });
});
