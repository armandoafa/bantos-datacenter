// Raíz de composición del módulo de inventario. `scopeFilter` es el puerto de visibilidad por rol/alcance.
import { createMysqlInventoryRepository } from './infrastructure/mysqlInventoryRepository.js';
import { createInventoryService } from './application/inventoryService.js';
import { createInventoryRouter } from './interfaces/http/inventoryRoutes.js';

export const buildInventoryModule = ({ pool, scopeFilter }) =>
  createInventoryRouter(createInventoryService(createMysqlInventoryRepository(pool), scopeFilter));
