// Raíz de composición del módulo de contratos (listado, alta, edición y firma simple).
// `rules` agrupa los puertos hacia la lógica de plan/pago que aún vive fuera del módulo.
// PDF, importación/generación con firma y liquidación siguen en index.js.
import { createMysqlContractRepository } from './infrastructure/mysqlContractRepository.js';
import { createContractService } from './application/contractService.js';
import { createContractRouter } from './interfaces/http/contractRoutes.js';

export const buildContractsModule = ({ pool, rules }) =>
  createContractRouter(createContractService(createMysqlContractRepository(pool), rules));
