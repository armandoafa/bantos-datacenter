// Raíz de composición del módulo de configuración de tenant.
import { createMysqlSettingsRepository } from './infrastructure/mysqlSettingsRepository.js';
import { createSettingsService } from './application/settingsService.js';
import { createSettingsRouter } from './interfaces/http/settingsRoutes.js';

export const buildTenantSettingsModule = ({ pool }) =>
  createSettingsRouter(createSettingsService(createMysqlSettingsRepository(pool)));
