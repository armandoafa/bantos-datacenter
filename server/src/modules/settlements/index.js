// Raíz de composición del módulo de finiquito anticipado.
// `rules`: { paidStatusSql, pushToUpya, activateDevice } — puertos hacia Upya y Trustonic.
import { createMysqlSettlementRepository } from './infrastructure/mysqlSettlementRepository.js';
import { createSettlementService } from './application/settlementService.js';
import { createSettlementRouter } from './interfaces/http/settlementRoutes.js';

export const buildSettlementsModule = ({ pool, rules }) =>
  createSettlementRouter(createSettlementService(createMysqlSettlementRepository(pool, rules.paidStatusSql), rules));
