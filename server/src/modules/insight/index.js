// Raíz de composición de Bantos Insight: stream en tiempo real, compensación/conciliación bancaria,
// dashboard, reportes y estadísticas de Trustonic.
// Puertos: `statementReader` (lee PDF/CSV del estado de cuenta), `trustonicSync` (scraper manual)
// y `uploadStatement` (middleware multer). Expone `notify` para que otros módulos avisen en vivo.
import { createInsightHub } from './infrastructure/insightHub.js';
import { createMysqlInsightRepository } from './infrastructure/mysqlInsightRepository.js';
import { createInsightService } from './application/insightService.js';
import { createInsightRouter } from './interfaces/http/insightRoutes.js';

export const buildInsightModule = ({ pool, statementReader, trustonicSync, uploadStatement }) => {
  const hub = createInsightHub();
  const service = createInsightService(createMysqlInsightRepository(pool), { statementReader, trustonicSync });
  return { router: createInsightRouter(service, hub, uploadStatement), notify: hub.notify };
};
