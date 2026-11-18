// 'NULL' o vacío significa usuario global (sin tenant).
export const tenantValue = (t) => (t === 'NULL' || !t ? null : t);
