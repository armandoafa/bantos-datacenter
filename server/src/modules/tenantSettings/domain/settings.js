// Dominio: configuración de un tenant (marca blanca, SMTP, tipos de cálculo).
import { AppError } from '../../../shared/http/asyncHandler.js';

// Campos que se pueden editar parcialmente.
export const EDITABLE_FIELDS = [
  'whitelabel_name', 'whitelabel_logo', 'smtp_host', 'smtp_port', 'smtp_user', 'smtp_pass',
  'smtp_secure', 'upfront_type', 'interest_type',
];

// Campos que se devuelven al cliente (nunca smtp_pass).
export const PUBLIC_FIELDS = [
  'whitelabel_name', 'whitelabel_logo', 'smtp_host', 'smtp_port', 'smtp_user', 'smtp_secure',
  'upfront_type', 'interest_type',
];

export const requireTenantId = (tenantId) => {
  if (!tenantId) throw new AppError('tenantId is required', 400);
  return tenantId;
};

// Solo los campos presentes (no undefined) se actualizan.
export const pickChanges = (input) =>
  Object.fromEntries(EDITABLE_FIELDS.filter((f) => input[f] !== undefined).map((f) => [f, input[f]]));

// Valores por defecto al crear la configuración por primera vez.
export const withCreateDefaults = (c) => ({
  whitelabel_name: c.whitelabel_name || null,
  whitelabel_logo: c.whitelabel_logo || null,
  smtp_host: c.smtp_host || null,
  smtp_port: c.smtp_port || null,
  smtp_user: c.smtp_user || null,
  smtp_pass: c.smtp_pass || null,
  smtp_secure: c.smtp_secure !== undefined ? c.smtp_secure : true,
  upfront_type: c.upfront_type || 'Monto',
  interest_type: c.interest_type || 'Porciento',
});
