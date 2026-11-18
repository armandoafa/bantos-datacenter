import { describe, it, expect } from 'vitest';
import { addDaysStr, installmentsTotal, parseUpfront } from '../../src/modules/contracts/domain/contract.js';

describe('contract domain', () => {
  it('suma días a una fecha', () => expect(addDaysStr('2026-01-30', 5)).toBe('2026-02-04'));
  it('cuotas del plan tienen prioridad', () => expect(installmentsTotal({ repayment_amount: 10 }, { installments_count: 12 })).toBe(12));
  it('deduce cuotas si no hay plan', () => expect(installmentsTotal({ total_value: 300, upfront_payment: 100, repayment_amount: 50 }, null)).toBe(4));
  it('sin datos devuelve null', () => expect(installmentsTotal({}, null)).toBeNull());
  it('parseUpfront', () => { expect(parseUpfront('')).toBeNull(); expect(parseUpfront('5')).toBe(5); expect(parseUpfront(0)).toBe(0); });
});
