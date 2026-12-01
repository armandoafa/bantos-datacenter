-- Un IMEI solo puede existir una vez por tenant en el inventario.
-- Antes de aplicar, eliminar duplicados existentes (ver tenant_id + serial_number repetidos).
ALTER TABLE inventory ADD UNIQUE KEY uniq_inventory_tenant_serial (tenant_id, serial_number);
