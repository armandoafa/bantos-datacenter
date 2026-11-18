// Raíz de composición. `remote` (opcional) es el adaptador hacia el sistema externo.
import { createMysqlCollectionRepository } from './infrastructure/mysqlCollectionRepository.js';
import { createCollectionService } from './application/collectionService.js';
import { createCollectionRouter } from './interfaces/http/collectionRoutes.js';

export const buildDataCollectionsModule = ({ pool, remote }) =>
  createCollectionRouter(createCollectionService(createMysqlCollectionRepository(pool), remote));
