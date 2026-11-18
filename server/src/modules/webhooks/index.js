// Raíz de composición de webhooks entrantes (Dynamicore, Trustonic) y administración del registro en Trustonic.
// Puertos: `trustonic` {processWebhook, registerWebhooks, listWebhooks}, `notify` (tiempo real a Insight),
// `paidStatusSql`, `webhookToken`.
import { createMysqlWebhookRepository } from './infrastructure/mysqlWebhookRepository.js';
import { createWebhookService } from './application/webhookService.js';
import { createWebhookRouters } from './interfaces/http/webhookRoutes.js';

export const buildWebhooksModule = ({ pool, paidStatusSql, trustonic, notify, webhookToken }) =>
  createWebhookRouters(createWebhookService(createMysqlWebhookRepository(pool, paidStatusSql), { trustonic, notify, webhookToken }));
