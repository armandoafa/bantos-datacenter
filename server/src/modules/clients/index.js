// Raíz de composición del módulo de clientes. `wallet` es el puerto hacia la billetera externa.
import { createMysqlClientRepository } from './infrastructure/mysqlClientRepository.js';
import { createClientService } from './application/clientService.js';
import { createClientRouter } from './interfaces/http/clientRoutes.js';

export const buildClientsModule = ({ pool, wallet }) =>
  createClientRouter(createClientService(createMysqlClientRepository(pool), wallet));
