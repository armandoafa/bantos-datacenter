import { vi } from 'vitest';
// Simulador del puerto `gateway` de Trustonic: nunca sale a la red; registra las llamadas.
export const createTrustonicSimulator = (over = {}) => {
  const ok = () => vi.fn(async () => ({ success: true }));
  return {
    lock: ok(), unlock: ok(), archive: ok(), release: ok(), notify: ok(), pinUnlock: ok(),
    reportStolen: ok(), transfer: ok(), activate: ok(), deactivate: ok(),
    enroll: vi.fn(async () => ({ uploadId: 'U1' })), enrollStatus: vi.fn(async () => ({ status: 'DONE' })),
    getKey: vi.fn(async () => 'k'.repeat(20)), verifyKey: vi.fn(async () => ({ tenants: ['t1'] })),
    saveKey: vi.fn(async () => {}), deleteKey: vi.fn(async () => {}), ...over
  };
};
