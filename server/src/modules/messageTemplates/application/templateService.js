// Casos de uso de plantillas; dependen de un repositorio inyectado.
import { AppError } from '../../../shared/http/asyncHandler.js';
import { buildTemplate, moduleFilter } from '../domain/template.js';

export const createTemplateService = (repo) => ({
  list: (tenantId, module) => repo.list(tenantId, moduleFilter(module)),
  create: (tenantId, input) => repo.create(tenantId, buildTemplate(input)),
  async update(id, input, tenantScope) {
    const row = await repo.update(id, buildTemplate(input), tenantScope);
    if (!row) throw new AppError('Plantilla no encontrada', 404);
    return row;
  },
  async remove(id, tenantScope) {
    if (!(await repo.remove(id, tenantScope))) throw new AppError('Plantilla no encontrada', 404);
    return { success: true };
  },
});
