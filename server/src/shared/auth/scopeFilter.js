// Visibilidad por rol/alcance: devuelve el fragmento SQL y sus parámetros para filtrar filas según quién consulta.
// Función pura (sin I/O); la usan varios módulos a través de un puerto `scopeFilter`.
export async function getScopeFilter(tenantId, userId, role, scopeOrgId, scopeRole, tableAlias = 'ch', storeId = null, username = null) {
  // Nivel 1: Admin Global o Superadmin (No aplica filtros extra)
  if ((role === 'admin' || role === 'superadmin' || role === 'director') && !scopeOrgId) {
    return { filter: '1=1', params: [] };
  }

  // Inventario para vendedor/agente: lo asignado a él y el stock sin asignar (de su tienda si la tiene)
  if ((role === 'seller' || role === 'agent') && (tableAlias === 'i' || tableAlias === 'inventory')) {
    const mine = `(${tableAlias}.assigned_to_user_id IS NULL OR ${tableAlias}.assigned_to_user_id = ?)`;
    if (storeId) return { filter: `(${tableAlias}.store_id = ? OR ${tableAlias}.assigned_to_user_id = ?) AND ${mine}`, params: [storeId, userId, userId] };
    return { filter: mine, params: [userId] };
  }

  // Multi-Store Logic
  if (role === 'manager' && storeId) {
    return { filter: `(${tableAlias}.store_id = ? OR ${tableAlias}.store_id IS NULL)`, params: [storeId] };
  }
  if ((role === 'seller' || role === 'agent') && storeId) {
    if (role === 'agent' && (tableAlias === 'ch' || tableAlias === 'p')) {
      return { filter: `${tableAlias}.created_by_user_id = ?`, params: [userId] };
    }
    return { filter: `${tableAlias}.store_id = ?`, params: [storeId] };
  }

  // Nivel 3: Staff (Solo ve lo que él creó)
  if (scopeRole === 'STAFF') {
    if (tableAlias === 'i' || tableAlias === 'inventory') {
      return { filter: `${tableAlias}.assigned_to_user_id = ?`, params: [userId] };
    }
    if (tableAlias === 'u' || tableAlias === 'ol' || tableAlias === 'tu' || tableAlias === 'users' || tableAlias === 'operation_logs') {
      // Para tablas que no tienen created_by_user_id, simplemente limitamos a su propio usuario o 1=0
      return { filter: (tableAlias === 'ol' || tableAlias === 'operation_logs') ? `${tableAlias}.user_id = ?` : `${tableAlias}.id = ?`, params: [userId] };
    }
    return { filter: `${tableAlias}.created_by_user_id = ?`, params: [userId] };
  }

  // Nivel 2: Manager (Ve su org y todas las sub-orgs)
  if (scopeRole === 'MANAGER' && scopeOrgId) {
    const orgField = (tableAlias === 'i' || tableAlias === 'inventory') ? 'store_id' : 'org_id';
    // Usamos una CTE recursiva para obtener todos los hijos de la organización
    return { 
      filter: `(${tableAlias}.${orgField} IN (
        WITH RECURSIVE subordinates AS (
          SELECT id FROM org_structure WHERE id = ?
          UNION ALL
          SELECT o.id FROM org_structure o INNER JOIN subordinates s ON o.parent_id = s.id
        )
        SELECT id FROM subordinates
      ) OR (SELECT parent_id FROM org_structure WHERE id = ?) IS NULL)`, 
      params: [scopeOrgId, scopeOrgId] 
    };
  }

  // Fallback: Si no tiene rol definido o algo falló, mostramos solo lo suyo
  if (tableAlias === 'i' || tableAlias === 'inventory') {
    return { filter: '1=0', params: [] };
  }
  if (tableAlias === 'u' || tableAlias === 'ol' || tableAlias === 'tu' || tableAlias === 'users' || tableAlias === 'operation_logs') {
    return { filter: (tableAlias === 'ol' || tableAlias === 'operation_logs') ? `${tableAlias}.user_id = ?` : `${tableAlias}.id = ?`, params: [userId] };
  }
  return { filter: `${tableAlias}.created_by_user_id = ?`, params: [userId] };
}
