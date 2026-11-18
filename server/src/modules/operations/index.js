// Raíz de composición de operación diaria: resumen, acciones/tickets, borradores de venta y bitácora Trustonic.
// Puertos: `scopeFilter` (visibilidad por rol) y `wallet.ensure` (billetera externa).
import { createMysqlOperationsRepository } from './infrastructure/mysqlOperationsRepository.js';
import { createOperationsService } from './application/operationsService.js';
import { createOperationsRouters } from './interfaces/http/operationsRoutes.js';

export const buildOperationsModule = ({ pool, scopeFilter, wallet }) =>
  createOperationsRouters(createOperationsService(createMysqlOperationsRepository(pool), { scopeFilter, wallet }));
