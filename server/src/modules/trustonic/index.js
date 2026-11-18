// Raíz de composición del módulo Trustonic. `gateway` es el puerto hacia el proveedor
// (en producción el adaptador real; en pruebas un simulador). Devuelve un router por punto de montaje.
import { createMysqlTrustonicRepository } from './infrastructure/mysqlTrustonicRepository.js';
import { createTrustonicGateway } from './infrastructure/trustonicGateway.js';
import { createTrustonicService } from './application/trustonicService.js';
import { createTrustonicRouters } from './interfaces/http/trustonicRoutes.js';

export const buildTrustonicModule = ({ pool, api, keys, gateway, env = process.env }) => {
  const gw = gateway || createTrustonicGateway({ pool, api, keys });
  return createTrustonicRouters(createTrustonicService(createMysqlTrustonicRepository(pool), gw, env));
};
