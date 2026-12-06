ALTER TABLE catalogue_order_lines ADD COLUMN provider_order_total bigint
  CHECK (provider_order_total BETWEEN 0 AND 9007199254740991);
ALTER TABLE catalogue_order_lines ADD COLUMN provider_paid_total bigint
  CHECK (provider_paid_total BETWEEN 0 AND 9007199254740991);
ALTER TABLE catalogue_order_lines ADD COLUMN payment_ready boolean NOT NULL DEFAULT false;
UPDATE catalogue_order_lines SET payment_ready=true WHERE payment_status='captured';
-- Other statuses require a fresh authenticated read of payment totals.
