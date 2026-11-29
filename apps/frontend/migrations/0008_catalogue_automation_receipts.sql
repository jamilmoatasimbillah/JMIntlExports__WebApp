ALTER TABLE catalogue_products ADD COLUMN automation_state text NOT NULL DEFAULT 'pending'
  CHECK (automation_state IN ('pending','partial','review'));
ALTER TABLE catalogue_products ADD COLUMN automation_error text;
-- The older opaque catalogue reference is preserved; it is not a category ID.
ALTER TABLE catalogue_products ADD COLUMN category_sync_state text NOT NULL DEFAULT 'unsupported'
  CHECK (category_sync_state IN ('pending','unsupported','synced','review'));

ALTER TABLE catalogue_provisioning ADD COLUMN store_id text;
UPDATE catalogue_provisioning r SET store_id=v.store_id
  FROM catalogue_variants v WHERE r.variant_id=v.id AND v.store_id IS NOT NULL;
-- Unmapped legacy receipts deliberately keep NULL and require recovery, never replay.

CREATE TABLE catalogue_image_copies (
  variant_id uuid NOT NULL REFERENCES catalogue_variants(id),
  image_id uuid NOT NULL,
  store_id text NOT NULL,
  hostinger_product_id text NOT NULL,
  state text NOT NULL CHECK (state IN ('pending','complete','uncertain')),
  is_primary boolean NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(variant_id,image_id)
);
-- No image FK: a deleted local image must retain its external attachment receipt.
