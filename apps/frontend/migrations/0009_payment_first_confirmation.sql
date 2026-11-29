ALTER TABLE catalogue_variants ADD COLUMN checkout_policy text NOT NULL DEFAULT 'admin_confirmation'
  CHECK (checkout_policy IN ('stock_required','admin_confirmation'));
ALTER TABLE catalogue_variants ADD COLUMN remote_manages_inventory boolean;
ALTER TABLE catalogue_variants ADD COLUMN checkout_checked_revision uuid;
-- Existing completed mappings were only admitted after tracked-stock verification.
UPDATE catalogue_variants SET remote_manages_inventory=true WHERE checkout_reference_id IS NOT NULL;
UPDATE catalogue_variants SET sync_state='pending' WHERE sync_state='synced';

ALTER TABLE catalogue_order_lines ADD COLUMN confirmation_state text NOT NULL DEFAULT 'pending'
  CHECK (confirmation_state IN ('pending','confirmed','rejected'));
ALTER TABLE catalogue_order_lines ADD COLUMN decision_by uuid REFERENCES admin_accounts(id);
ALTER TABLE catalogue_order_lines ADD COLUMN decision_reason text;
ALTER TABLE catalogue_order_lines ADD COLUMN decided_at timestamptz;
ALTER TABLE catalogue_order_lines ADD COLUMN imported_at timestamptz NOT NULL DEFAULT now();
-- Migration never reverses already-posted sales or converts historical baselines to new requests.
UPDATE catalogue_order_lines SET confirmation_state='confirmed' WHERE applied OR baseline;
CREATE INDEX catalogue_orders_confirmation_queue ON catalogue_order_lines(store_id,confirmation_state,imported_at DESC);
