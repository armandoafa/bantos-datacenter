-- Dirección del cliente (capturada en el paso 2 de Ventas y editable en el módulo de Clientes).
-- MySQL 8 no soporta ADD COLUMN IF NOT EXISTS: ejecutar una sola vez.
ALTER TABLE client_history ADD COLUMN address TEXT NULL AFTER reference_phone;
