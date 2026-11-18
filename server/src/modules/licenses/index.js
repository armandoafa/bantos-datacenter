// Raíz de composición de administración de plataforma (superadmin): licencias e inventario Trustonic global.
import { createMysqlLicenseRepository } from './infrastructure/mysqlLicenseRepository.js';
import { createLicenseService } from './application/licenseService.js';
import { createLicenseRouters } from './interfaces/http/licenseRoutes.js';

export const buildLicensesModule = ({ pool, newKey }) =>
  createLicenseRouters(createLicenseService(createMysqlLicenseRepository(pool), { newKey }));
