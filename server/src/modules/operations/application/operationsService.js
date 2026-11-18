import { AppError } from '../../../shared/http/asyncHandler.js';
import { newTicketId } from '../domain/operations.js';

export const createOperationsService = (repo, { scopeFilter, wallet }) => ({
  async summary(tenantId, q) {
    if (!tenantId) throw new AppError('tenantId is required', 400);
    const f = (alias) => scopeFilter(tenantId, q.userId, q.role, q.orgId, q.scopeRole, alias, q.storeId, q.username);
    return repo.summary(tenantId, await f('ch'), await f('p'), await f('i'));
  },
  listActions: (tenantId) => repo.actions(tenantId),
  async createAction(tenantId, a) {
    const id = newTicketId();
    await repo.insertAction(tenantId, id, a);
    if (a.client_id) Promise.resolve(wallet.ensure(a.client_id, tenantId)).catch(() => {});
    return { success: true, upya_id: id };
  },
  async updateAction(tenantId, id, a) { await repo.updateAction(tenantId, id, a); return { success: true }; },

  async listDrafts(tenantId, q) {
    const scope = await scopeFilter(tenantId, q.userId, q.role, q.orgId, q.scopeRole, 'sd', q.storeId, q.username);
    return repo.drafts(tenantId, scope);
  },
  async saveDraft(tenantId, d) { await repo.saveDraft(tenantId, d); return { success: true, id: d.id }; },
  async deleteDraft(tenantId, id) { await repo.deleteDraft(tenantId, id); return { success: true }; },
  async audit(tenantId, q) {
    const scope = await scopeFilter(tenantId, q.userId, q.role, q.scopeOrgId, q.scopeRole, 'u');
    return repo.audit(tenantId, scope);
  },
  trustonicLogs: (tenantId) => repo.trustonicLogs(tenantId)
});
