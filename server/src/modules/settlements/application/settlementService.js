import { AppError } from '../../../shared/http/asyncHandler.js';
import { newPaidValue, remainingBalance } from '../domain/settlement.js';

export const createSettlementService = (repo, rules) => ({
  async quote(tenantId, id) {
    const con = await repo.findContract(tenantId, id, true);
    if (!con) throw new AppError('Contrato no encontrado', 404);
    const totalValue = parseFloat(con.total_value || 0);
    const paidAmount = parseFloat((await repo.totalPaid(tenantId, con)) || con.paid_value || 0);
    return {
      contract_id: con.upya_id, contract_number: con.contract_number, client_name: con.client_name, client_number: con.client_number,
      total_value: totalValue, paid_amount: paidAmount, remaining_balance: remainingBalance(totalValue, paidAmount), status: con.status
    };
  },

  async settle(tenantId, id, b) {
    const con = await repo.findContract(tenantId, id, false);
    if (!con) throw new AppError('Contrato no encontrado', 404);
    const payId = `SETTLE-${Date.now()}`;
    const amount = parseFloat(b.amount || 0);
    const discount = parseFloat(b.discount_amount || 0);
    const method = b.method || 'Transferencia SPEI';
    const contractRef = con.contract_number || con.upya_id;

    await repo.insertSettlement(tenantId, { payId, contractRef, clientId: con.client_id, amount, method, discount, userId: b.userId, orgId: b.orgId });
    await repo.markSettled(tenantId, con, newPaidValue(con.paid_value, amount, discount));
    try { await repo.log(b.userId, tenantId, contractRef, { settlementAmount: amount, discount, method, notes: b.notes }); }
    catch (e) { console.error('Error guardando log de finiquito:', e.message); }

    rules.pushToUpya({ contract_id: contractRef, client_id: con.client_id, amount, method: `Finiquito (${method})`, payment_date: new Date() }, tenantId);
    if (b.imei) {
      try { await rules.activateDevice(tenantId, b.imei, 'Prepago'); }
      catch (e) { console.error('Error activando dispositivo en Trustonic durante el finiquito:', e.message); }
    }
    return { success: true, message: 'Crédito finiquitado exitosamente', payment_id: payId, settled_contract: contractRef };
  }
});
