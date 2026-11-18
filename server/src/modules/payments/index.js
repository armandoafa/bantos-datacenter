// Raíz de composición del módulo de pagos (listado, registro, edición, estado y reintento de recarga).
// `rules` agrupa los puertos hacia lógica externa: visibilidad, plan/pago del contrato,
// Trustonic (recarga), Upya (push) y billetera. Así el módulo no conoce ningún proveedor.
// PDF del comprobante y finiquito siguen en index.js.
import { createMysqlPaymentRepository } from './infrastructure/mysqlPaymentRepository.js';
import { createPaymentService } from './application/paymentService.js';
import { createPaymentRouter } from './interfaces/http/paymentRoutes.js';

export const buildPaymentsModule = ({ pool, rules }) =>
  createPaymentRouter(createPaymentService(createMysqlPaymentRepository(pool), rules));
