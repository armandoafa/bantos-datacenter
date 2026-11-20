import { AppError } from '../../../shared/http/asyncHandler.js';
import { isPdf, matchDeposits, parseCsvDeposits, parsePdfDeposits } from '../domain/bankStatement.js';

export const createInsightService = (repo, { statementReader, trustonicSync }) => ({
  tenants: () => repo.tenants(),

  clearing: (tenantId) => repo.clearing(tenantId),

  async dashboard(tenantId) {
    const d = await repo.dashboard(tenantId);
    return {
      totalValue: Number(d.total_value || 0), paidValue: Number(d.paid_value || 0),
      totalContracts: d.total_contracts, totalClients: d.total_clients, totalDevices: d.total_devices,
      monthlySales: d.monthly, contractsByStatus: d.byStatus
    };
  },

  reports: (q) => repo.reports(q.tenantId, q.type, q.limit ?? 50, q.offset ?? 0),

  async trustonicStats(tenantId) {
    const s = await repo.trustonicStats(tenantId);
    return { total: s.total || 0, statusBreakdown: s.statusBreakdown, brandBreakdown: s.brandBreakdown, growth: s.growth.reverse(), opTypes: s.opTypes };
  },

  // Concilia un estado de cuenta (PDF o CSV) contra los pagos aprobados aún sin conciliar.
  async reconcile(file) {
    if (!file) throw new AppError('No file uploaded', 400);
    try {
      const deposits = isPdf(file.originalname)
        ? parsePdfDeposits(await statementReader.readPdfText(file.path))
        : parseCsvDeposits(await statementReader.readCsvRecords(file.path));
      const { matches, unmatched } = matchDeposits(deposits, await repo.pendingForReconcile());
      for (const m of matches) await repo.markReconciled(m.payment.id, String(m.deposit.description).substring(0, 250));
      return {
        success: true, message: 'Conciliación completada',
        successCount: matches.length, unReconciledCount: unmatched, totalDepositsFound: deposits.length,
        matchedDetails: matches.map(m => ({ payment_id: m.payment.id, deposit_amount: m.deposit.amount }))
      };
    } catch (e) {
      console.error('Reconciliation error:', e);
      throw new AppError('Error procesando el archivo de conciliación', 500);
    } finally {
      try { statementReader.cleanup(file.path); } catch (_) {}
    }
  },

  // Dispara el scraper de Trustonic manualmente (proceso largo).
  async syncTrustonic() {
    const result = await trustonicSync.run();
    if (!result.success) { const e = new AppError(result.message || 'Error', 500); e.body = result; throw e; }
    return result;
  }
});
