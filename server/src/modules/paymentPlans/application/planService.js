import { buildPlan, newPlanId } from '../domain/plan.js';

export const createPlanService = (repo) => ({
  list: (tenantId) => repo.list(tenantId),
  async create(tenantId, data) {
    const id = data.upya_id || newPlanId();
    await repo.insert(tenantId, id, buildPlan(data));
    return { success: true, id };
  },
  async update(tenantId, id, data) { await repo.update(tenantId, id, buildPlan(data)); return { success: true }; },
  async remove(tenantId, id) { await repo.remove(tenantId, id); return { success: true }; },
});
