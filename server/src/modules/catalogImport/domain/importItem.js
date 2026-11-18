// Normaliza una fila del Excel de importación (sin I/O).
export const normalizeItem = (item, now = Date.now(), rnd = Math.random) => {
  const name = (item.name || item.model || 'Producto Sin Nombre').trim();
  const ref = (item.reference || item.sku || `REF-${now}-${Math.floor(rnd() * 1000)}`).trim();
  return {
    name, ref, upyaId: `IMPORT-${ref}`,
    category: (item.category || 'General').trim(),
    manufacturer: (item.manufacturer || item.brand || 'Genérico').trim(),
    baseValue: parseFloat(item.base_value) || 0,
    isSerialized: !!(item.serial_number || item.imei1),
    model: (item.model || '').trim() || null,
    variant: (item.variant || '').trim() || null,
    isLockable: item.is_lockable ? 1 : 0,
    description: item.description || 'Importado vía Excel',
    serial: item.serial_number && String(item.serial_number).trim() ? String(item.serial_number).trim() : null,
    imei1: item.imei1 && String(item.imei1).trim() ? String(item.imei1).trim() : null,
    imei2: item.imei2 ? String(item.imei2).trim() : null
  };
};
