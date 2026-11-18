// Dominio: reglas puras de la estructura organizacional (sin I/O ni frameworks).

// El cliente puede enviar true/1/'true' para marcar la tienda central.
const isCentralFlag = (v) => v === true || v === 1 || v === 'true';

// Normaliza los datos de una unidad organizacional.
const buildOrgUnit = (input) => ({
  name: input.name,
  type: input.type,
  parentId: input.parent_id || null,
  administrator: input.administrator,
  userId: input.user_id || null,
  isCentral: isCentralFlag(input.is_central_store),
});

export { isCentralFlag, buildOrgUnit };
