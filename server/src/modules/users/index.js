// Raíz de composición del módulo de usuarios. `hasher` es el puerto de hash de contraseñas.
import { createMysqlUserRepository } from './infrastructure/mysqlUserRepository.js';
import { createUserService } from './application/userService.js';
import { createUserRouter } from './interfaces/http/userRoutes.js';

export const buildUsersModule = ({ pool, hasher }) =>
  createUserRouter(createUserService(createMysqlUserRepository(pool), hasher));
