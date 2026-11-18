// Raíz de composición: administración global de usuarios (superadmin). `hasher` es el puerto de contraseñas.
import { createMysqlSuperadminUserRepository } from './infrastructure/mysqlSuperadminUserRepository.js';
import { createSuperadminUserService } from './application/superadminUserService.js';
import { createSuperadminUserRouter } from './interfaces/http/superadminUserRoutes.js';

export const buildSuperadminUsersModule = ({ pool, hasher }) =>
  createSuperadminUserRouter(createSuperadminUserService(createMysqlSuperadminUserRepository(pool), hasher));
