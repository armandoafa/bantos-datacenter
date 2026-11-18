// Raíz de composición del módulo de plantillas de mensaje.
import { createMysqlTemplateRepository } from './infrastructure/mysqlTemplateRepository.js';
import { createTemplateService } from './application/templateService.js';
import { createTemplateRouter } from './interfaces/http/templateRoutes.js';

export const buildMessageTemplatesModule = ({ pool }) =>
  createTemplateRouter(createTemplateService(createMysqlTemplateRepository(pool)));
