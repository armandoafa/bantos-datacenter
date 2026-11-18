// Raíz de composición: fabricantes e importación masiva de productos/inventario/IMEIs desde Excel.
// Devuelve un router por punto de montaje (la importación debe ir antes del router de /products).
import { createMysqlCatalogImportRepository } from './infrastructure/mysqlCatalogImportRepository.js';
import { createCatalogImportService } from './application/catalogImportService.js';
import { createCatalogImportRouters } from './interfaces/http/catalogImportRoutes.js';

export const buildCatalogImportModule = ({ pool }) =>
  createCatalogImportRouters(createCatalogImportService(createMysqlCatalogImportRepository(pool)));
