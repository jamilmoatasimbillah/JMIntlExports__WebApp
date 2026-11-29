CREATE TABLE catalogue_products (
  id uuid PRIMARY KEY,
  name text NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 200),
  description text NOT NULL DEFAULT '',
  currency text NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published','archived')),
  revision uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE catalogue_variants (
  id uuid PRIMARY KEY,
  product_id uuid NOT NULL REFERENCES catalogue_products(id),
  sku text NOT NULL UNIQUE CHECK (length(trim(sku)) BETWEEN 1 AND 100),
  label text NOT NULL CHECK (length(trim(label)) BETWEEN 1 AND 150),
  price_minor bigint NOT NULL CHECK (price_minor > 0 AND price_minor <= 9007199254740991),
  active boolean NOT NULL DEFAULT true,
  on_hand integer NOT NULL DEFAULT 0 CHECK (on_hand >= 0),
  revision uuid NOT NULL,
  store_id text,
  remote_product_id text,
  remote_variant_id text,
  remote_quantity integer CHECK (remote_quantity >= 0),
  sync_state text NOT NULL DEFAULT 'unlinked' CHECK (sync_state IN ('unlinked','pending','synced','review','uncertain')),
  sync_error text,
  order_review boolean NOT NULL DEFAULT false,
  checked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(store_id,remote_variant_id),
  UNIQUE(store_id,remote_product_id),
  CHECK ((remote_variant_id IS NULL) = (remote_product_id IS NULL))
);
CREATE INDEX catalogue_variants_product ON catalogue_variants(product_id);
CREATE TABLE catalogue_product_categories (
  product_id uuid NOT NULL REFERENCES catalogue_products(id),
  category_id uuid NOT NULL REFERENCES product_categories(id) ON DELETE CASCADE,
  PRIMARY KEY(product_id,category_id)
);
CREATE TABLE catalogue_images (
  id uuid PRIMARY KEY,
  product_id uuid NOT NULL REFERENCES catalogue_products(id),
  image_bytes bytea NOT NULL CHECK (octet_length(image_bytes) BETWEEN 1 AND 15728640),
  content_type text NOT NULL CHECK (content_type IN ('image/jpeg','image/png','image/gif','image/webp')),
  position integer NOT NULL,
  is_primary boolean NOT NULL DEFAULT false,
  UNIQUE(product_id,position)
);
CREATE UNIQUE INDEX catalogue_one_main_image ON catalogue_images(product_id) WHERE is_primary;
CREATE TABLE inventory_movements (
  id uuid PRIMARY KEY,
  variant_id uuid NOT NULL REFERENCES catalogue_variants(id),
  delta integer NOT NULL CHECK (delta <> 0),
  balance_after integer NOT NULL CHECK (balance_after >= 0),
  reason text NOT NULL CHECK (length(trim(reason)) BETWEEN 1 AND 500),
  actor_id uuid REFERENCES admin_accounts(id),
  reference text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX inventory_movements_variant ON inventory_movements(variant_id,created_at,id);
CREATE TABLE catalogue_provisioning (
  variant_id uuid PRIMARY KEY REFERENCES catalogue_variants(id),
  state text NOT NULL CHECK (state IN ('pending','complete','uncertain')),
  remote_product_id text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE catalogue_order_lines (
  store_id text NOT NULL,
  order_id text NOT NULL,
  line_id text NOT NULL,
  variant_id uuid NOT NULL REFERENCES catalogue_variants(id),
  quantity integer NOT NULL CHECK (quantity > 0),
  unit_price bigint NOT NULL CHECK (unit_price >= 0),
  currency text NOT NULL,
  payment_status text NOT NULL,
  order_status text NOT NULL,
  baseline boolean NOT NULL DEFAULT false,
  applied boolean NOT NULL DEFAULT false,
  needs_review boolean NOT NULL DEFAULT false,
  PRIMARY KEY(store_id,order_id,line_id)
);
-- Posted inventory movements are corrected with a new movement, never rewritten.
CREATE FUNCTION reject_inventory_movement_rewrite() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION 'Inventory movements are immutable'; END;
$$;
CREATE TRIGGER immutable_inventory_movements BEFORE UPDATE OR DELETE ON inventory_movements
FOR EACH ROW EXECUTE FUNCTION reject_inventory_movement_rewrite();
ALTER TABLE catalogue_order_lines ADD COLUMN review_signature text;
CREATE TABLE catalogue_sync_reviews (
  id uuid PRIMARY KEY,
  variant_id uuid NOT NULL REFERENCES catalogue_variants(id),
  actor_id uuid NOT NULL REFERENCES admin_accounts(id),
  reason text NOT NULL CHECK (length(trim(reason)) BETWEEN 1 AND 500),
  remote_quantity integer NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
