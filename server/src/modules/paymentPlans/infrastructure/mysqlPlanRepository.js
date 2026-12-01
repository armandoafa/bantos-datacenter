// Adaptador MySQL de payment_plans.
export const createMysqlPlanRepository = (pool) => {
  const vals = (p) => [p.type, p.name, p.productName, p.totalCost, p.status, p.description, p.upfrontPercentage, p.interestPercentage, p.frequencyDays, p.installmentsCount, p.creditPeriodMonths, p.upfrontType, p.interestType];
  return {
    async list(tenantId) {
      const [rows] = await pool.query('SELECT * FROM payment_plans WHERE tenant_id = ? ORDER BY type ASC, name ASC', [tenantId]);
      return rows;
    },
    async insert(tenantId, id, p) {
      await pool.query(
        'INSERT INTO payment_plans (upya_id, tenant_id, type, name, product_name, total_cost, status, description, upfront_percentage, interest_percentage, frequency_days, installments_count, credit_period_months, upfront_type, interest_type) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [id, tenantId, ...vals(p)]);
    },
    async update(tenantId, id, p) {
      await pool.query(
        'UPDATE payment_plans SET type=?, name=?, product_name=?, total_cost=?, status=?, description=?, upfront_percentage=?, interest_percentage=?, frequency_days=?, installments_count=?, credit_period_months=?, upfront_type=?, interest_type=? WHERE upya_id = ? AND tenant_id = ?',
        [...vals(p), id, tenantId]);
    },
    async remove(tenantId, id) {
      await pool.query('DELETE FROM payment_plans WHERE upya_id = ? AND tenant_id = ?', [id, tenantId]);
    },
  };
};
