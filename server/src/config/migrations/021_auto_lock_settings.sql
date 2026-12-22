-- Bloqueo automático por mora: activo por defecto en todos los tenants, 1 día de gracia.
ALTER TABLE tenant_settings
  ADD COLUMN auto_lock_enabled TINYINT(1) NOT NULL DEFAULT 1,
  ADD COLUMN auto_lock_grace_days INT NOT NULL DEFAULT 1;
