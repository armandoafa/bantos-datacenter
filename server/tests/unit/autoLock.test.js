import { describe, it, expect } from 'vitest';
import { shouldAutoLock } from '../../src/services/autoLock.js';

const now = new Date('2026-12-22T18:00:00Z');
// Registro 2026-11-01, enganche 100, cuota 50 cada 15 días -> cuota #1 vence 2026-11-16
const base = { imei: '111', registration_date: '2026-11-01', upfront_payment: 100, repayment_amount: 50, repayment_frequency: 15, total_value: 700, status: 'ACTIVE' };
const active = { status: 'Activo', service: 'Pospago' };

describe('shouldAutoLock', () => {
  it('bloquea cuota vencida sin pago tras la gracia', () => {
    const r = shouldAutoLock({ ...base, paid_value: 100 }, active, 1, now);
    expect(r.lock).toBe(true);
  });
  it('no bloquea si está al corriente', () => {
    // pagadas 2 cuotas de... próxima 2026-12-31 (reg + 4*15? -> covered 3 => 2026-12-31)
    const r = shouldAutoLock({ ...base, paid_value: 250 }, active, 1, now);
    expect(r.lock).toBe(false);
  });
  it('respeta los días de gracia', () => {
    // covered 2 -> próxima 2026-12-16 (6 días de atraso); con gracia 10 no bloquea
    const r = shouldAutoLock({ ...base, paid_value: 200 }, active, 10, now);
    expect(r.lock).toBe(false);
    expect(shouldAutoLock({ ...base, paid_value: 200 }, active, 1, now).lock).toBe(true);
  });
  it('no re-bloquea equipos ya bloqueados o liberados', () => {
    expect(shouldAutoLock({ ...base, paid_value: 100 }, { status: 'Bloqueado' }, 1, now).lock).toBe(false);
    expect(shouldAutoLock({ ...base, paid_value: 100 }, { status: 'Liberado' }, 1, now).lock).toBe(false);
  });
  it('sí considera equipos desbloqueados (Unlocked)', () => {
    expect(shouldAutoLock({ ...base, paid_value: 100 }, { status: 'Unlocked' }, 1, now).lock).toBe(true);
  });
  it('no bloquea sin equipo enrolado', () => {
    expect(shouldAutoLock({ ...base, paid_value: 100 }, null, 1, now).lock).toBe(false);
  });
  it('prepago vigente en Trustonic no se fuerza; vencido sí', () => {
    expect(shouldAutoLock({ ...base, paid_value: 100 }, { status: 'Activo', service: 'Prepago', expiration_date: '2027-01-10' }, 1, now).lock).toBe(false);
    expect(shouldAutoLock({ ...base, paid_value: 100 }, { status: 'Activo', service: 'Prepago', expiration_date: '2026-12-01' }, 1, now).lock).toBe(true);
  });
  it('contrato liquidado no se bloquea', () => {
    expect(shouldAutoLock({ ...base, paid_value: 700 }, active, 1, now).lock).toBe(false);
  });
});
