// Raíz de composición del módulo: conecta infraestructura -> aplicación -> HTTP.
import { createMysqlOrgRepository } from './infrastructure/mysqlOrgRepository.js';
import { createOrgService } from './application/orgService.js';
import { createOrgRouter } from './interfaces/http/orgRoutes.js';

const buildOrgModule = ({ pool }) => createOrgRouter(createOrgService(createMysqlOrgRepository(pool)));

export { buildOrgModule };
