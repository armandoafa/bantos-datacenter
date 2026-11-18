import { describe, it, expect } from 'vitest';
import { buildTemplate, moduleFilter } from '../../src/modules/messageTemplates/domain/template.js';
import { createTemplateService } from '../../src/modules/messageTemplates/application/templateService.js';

describe('plantillas', () => {
  it('"Todos" no filtra', () => { expect(moduleFilter('Todos')).toBeNull(); expect(moduleFilter('Ventas')).toBe('Ventas'); });
  it('normaliza logo vacío a null', () => { expect(buildTemplate({ message_text: 'x' }).logoBase64).toBeNull(); });
  it('el servicio delega en el repositorio', async () => {
    let got; const s = createTemplateService({ list: async (...a) => { got = a; return []; } });
    await s.list('t', 'Todos'); expect(got).toEqual(['t', null]);
  });
});
