// Dominio: tenants (clientes que usan la plataforma).
import { AppError } from '../../../shared/http/asyncHandler.js';

export const requireTenantKey = (id) => {
  if (!id) throw new AppError('tenant_id es requerido.', 400);
  return id;
};

// Normaliza los datos editables de un tenant.
export const buildTenant = (i) => ({
  companyName: i.company_name || null,
  status: i.status || 'active',
  // undefined = "no tocar": la clave nunca se muestra al cliente, así que editar otros campos no debe borrarla.
  trustonicApiKey: i.trustonic_api_key === undefined ? undefined : (i.trustonic_api_key || null),
  trustonicDomain: i.trustonic_domain === undefined ? undefined : (i.trustonic_domain || null),
});
