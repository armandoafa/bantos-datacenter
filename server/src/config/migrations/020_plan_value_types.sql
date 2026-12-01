-- Tipo de enganche e interés por término: 'Monto' (valor en $) o 'Porciento' (% del precio).
ALTER TABLE payment_plans
  ADD COLUMN upfront_type VARCHAR(20) DEFAULT 'Monto',
  ADD COLUMN interest_type VARCHAR(20) DEFAULT 'Monto';
