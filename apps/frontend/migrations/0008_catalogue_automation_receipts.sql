ALTER TABLE catalogue_products ADD COLUMN automation_state varchar(255) NOT NULL DEFAULT 'pending'
  CHECK (automation_state IN ('pending','partial','review'));
ALTER TABLE catalogue_products ADD COLUMN automation_error text;
-- The older opaque catalogue reference is preserved; it is not a category ID.
ALTER TABLE catalogue_products ADD COLUMN category_sync_state varchar(255) NOT NULL DEFAULT 'unsupported'
  CHECK (category_sync_state IN ('pending','unsupported','synced','review'));

ALTER TABLE catalogue_provisioning ADD COLUMN store_id varchar(255);
UPDATE catalogue_provisioning r JOIN catalogue_variants v ON r.variant_id=v.id SET r.store_id=v.store_id WHERE v.store_id IS NOT NULL;
-- Unmapped legacy receipts deliberately keep NULL and require recovery, never replay.

CREATE TABLE catalogue_image_copies (
  variant_id char(36) NOT NULL,
  image_id char(36) NOT NULL,
  store_id varchar(255) NOT NULL,
  hostinger_product_id varchar(255) NOT NULL,
  state varchar(255) NOT NULL CHECK (state IN ('pending','complete','uncertain')),
  is_primary boolean NOT NULL,
  created_at datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY(variant_id,image_id),
  FOREIGN KEY (variant_id) REFERENCES catalogue_variants(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin;
-- No image FK: a deleted local image must retain its external attachment receipt.
