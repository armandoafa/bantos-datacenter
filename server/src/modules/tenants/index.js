// Raíz de composición del módulo de tenants: devuelve el router público y el de superadmin.
import { createMysqlTenantRepository } from './infrastructure/mysqlTenantRepository.js';
import { createTenantService } from './application/tenantService.js';
import { createPublicTenantRouter, createSuperadminTenantRouter } from './interfaces/http/tenantRoutes.js';

export const buildTenantsModule = ({ pool }) => {
  const service = createTenantService(createMysqlTenantRepository(pool));
  return { publicRouter: createPublicTenantRouter(service), superadminRouter: createSuperadminTenantRouter(service) };
};
