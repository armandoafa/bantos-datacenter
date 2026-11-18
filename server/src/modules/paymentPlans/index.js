import { createMysqlPlanRepository } from './infrastructure/mysqlPlanRepository.js';
import { createPlanService } from './application/planService.js';
import { createPlanRouter } from './interfaces/http/planRoutes.js';

export const buildPaymentPlansModule = ({ pool }) => createPlanRouter(createPlanService(createMysqlPlanRepository(pool)));
