import { defineConfig } from 'vitest/config';

// Fase 0 — red de seguridad: pruebas de caracterización contra el servidor real
// levantado como proceso hijo sobre una base MySQL local y efímera (nunca producción).
export default defineConfig({
  test: {
    include: ['tests/**/*.test.js'],
    globalSetup: ['tests/helpers/globalSetup.js'],
    testTimeout: 30000,
    hookTimeout: 180000,
    fileParallelism: false,
    pool: 'forks'
  }
});
