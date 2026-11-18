import { createMysqlProductRepository } from './infrastructure/mysqlProductRepository.js';
import { createProductService } from './application/productService.js';
import { createProductRouter } from './interfaces/http/productRoutes.js';

export const buildProductsModule = ({ pool, scopeFilter }) =>
  createProductRouter(createProductService(createMysqlProductRepository(pool), scopeFilter));
