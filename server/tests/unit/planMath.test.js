import { describe, it, expect } from 'vitest';
import { planFigures, usesPlanTypes } from '../../src/services/planMath.js';
import { buildPlan } from '../../src/modules/paymentPlans/domain/plan.js';

describe('planFigures (enganche/interés en $ o %)', () => {
  it('valores en $ (default): cuota = (precio − enganche + interés) / pagos', () => {
    const f = planFigures(6999, { upfront_percentage: 50, interest_percentage: 70, installments_count: 52 });
    expect(f.upfront).toBe(50);
    expect(f.interest).toBe(70);
    expect(f.installment).toBe(Math.round((6999 - 50 + 70) / 52 * 100) / 100);
    expect(f.total).toBe(7069);
  });
  it('en %: ambos se calculan sobre el precio', () => {
    const f = planFigures(1000, { upfront_percentage: 50, upfront_type: 'Porciento', interest_percentage: 70, interest_type: 'Porciento', installments_count: 10 });
    expect(f.upfront).toBe(500);
    expect(f.interest).toBe(700);
    expect(f.installment).toBe(120); // (1000 − 500 + 700) / 10
    expect(f.total).toBe(1700);
  });
  it('el nº de pagos editado cambia la cuota', () => {
    const a = planFigures(1200, { upfront_percentage: 200, installments_count: 10 });
    const b = planFigures(1200, { upfront_percentage: 200, installments_count: 20 });
    expect(a.installment).toBe(100);
    expect(b.installment).toBe(50);
  });
  it('sin nº de pagos no hay cuota y el enganche no excede el precio', () => {
    const f = planFigures(100, { upfront_percentage: 500 });
    expect(f.installment).toBeNull();
    expect(f.upfront).toBe(100);
  });
  it('solo el tenant tests usa tipos por término', () => {
    expect(usesPlanTypes('tests')).toBe(true);
    expect(usesPlanTypes('c-romel')).toBe(false);
  });
  it('buildPlan normaliza los tipos (default Monto)', () => {
    expect(buildPlan({ name: 'x' })).toMatchObject({ upfrontType: 'Monto', interestType: 'Monto' });
    expect(buildPlan({ name: 'x', upfront_type: 'Porciento', interest_type: 'otro' })).toMatchObject({ upfrontType: 'Porciento', interestType: 'Monto' });
  });
});
