CREATE TABLE catalogue_products (
  id char(36) PRIMARY KEY,
  name varchar(255) NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 200),
  description text NOT NULL DEFAULT (''),
  currency varchar(255) NOT NULL CHECK (REGEXP_LIKE(currency, '^[A-Z]{3}$')),
  status varchar(255) NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published','archived')),
  revision char(36) NOT NULL,
  created_at datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  updated_at datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin;
CREATE TABLE catalogue_variants (
  id char(36) PRIMARY KEY,
  product_id char(36) NOT NULL,
  sku varchar(255) NOT NULL UNIQUE CHECK (length(trim(sku)) BETWEEN 1 AND 100),
  label varchar(255) NOT NULL CHECK (length(trim(label)) BETWEEN 1 AND 150),
  price_minor bigint NOT NULL CHECK (price_minor > 0 AND price_minor <= 9007199254740991),
  active boolean NOT NULL DEFAULT true,
  on_hand integer NOT NULL DEFAULT 0 CHECK (on_hand >= 0),
  revision char(36) NOT NULL,
  store_id varchar(255),
  remote_product_id varchar(255),
  remote_variant_id varchar(255),
  remote_quantity integer CHECK (remote_quantity >= 0),
  sync_state varchar(255) NOT NULL DEFAULT 'unlinked' CHECK (sync_state IN ('unlinked','pending','synced','review','uncertain')),
  sync_error text,
  order_review boolean NOT NULL DEFAULT false,
  checked_at datetime(6),
  created_at datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  UNIQUE(store_id,remote_variant_id),
  UNIQUE(store_id,remote_product_id),
  CONSTRAINT catalogue_mapping_pair CHECK ((remote_variant_id IS NULL) = (remote_product_id IS NULL)),
  FOREIGN KEY (product_id) REFERENCES catalogue_products(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin;
CREATE INDEX catalogue_variants_product ON catalogue_variants(product_id);
CREATE TABLE catalogue_product_categories (
  product_id char(36) NOT NULL,
  category_id char(36) NOT NULL,
  PRIMARY KEY(product_id,category_id),
  FOREIGN KEY (product_id) REFERENCES catalogue_products(id),
  FOREIGN KEY (category_id) REFERENCES product_categories(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin;
CREATE TABLE catalogue_images (
  id char(36) PRIMARY KEY,
  product_id char(36) NOT NULL,
  image_bytes mediumblob NOT NULL CHECK (octet_length(image_bytes) BETWEEN 1 AND 15728640),
  content_type varchar(255) NOT NULL CHECK (content_type IN ('image/jpeg','image/png','image/gif','image/webp')),
  position integer NOT NULL,
  is_primary boolean NOT NULL DEFAULT false,
  UNIQUE(product_id,position),
  FOREIGN KEY (product_id) REFERENCES catalogue_products(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin;
ALTER TABLE catalogue_images ADD COLUMN primary_product_id char(36) GENERATED ALWAYS AS (CASE WHEN is_primary THEN product_id ELSE NULL END) VIRTUAL, ADD UNIQUE KEY catalogue_one_main_image(primary_product_id);
CREATE TABLE inventory_movements (
  id char(36) PRIMARY KEY,
  variant_id char(36) NOT NULL,
  delta integer NOT NULL CHECK (delta <> 0),
  balance_after integer NOT NULL CHECK (balance_after >= 0),
  reason text NOT NULL CHECK (length(trim(reason)) BETWEEN 1 AND 500),
  actor_id char(36),
  reference varchar(255) NOT NULL UNIQUE,
  created_at datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  FOREIGN KEY (variant_id) REFERENCES catalogue_variants(id),
  FOREIGN KEY (actor_id) REFERENCES admin_accounts(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin;
CREATE INDEX inventory_movements_variant ON inventory_movements(variant_id,created_at,id);
CREATE TABLE catalogue_provisioning (
  variant_id char(36) PRIMARY KEY,
  state varchar(255) NOT NULL CHECK (state IN ('pending','complete','uncertain')),
  remote_product_id varchar(255),
  created_at datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  FOREIGN KEY (variant_id) REFERENCES catalogue_variants(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin;
CREATE TABLE catalogue_order_lines (
  store_id varchar(255) NOT NULL,
  order_id varchar(255) NOT NULL,
  line_id varchar(255) NOT NULL,
  variant_id char(36) NOT NULL,
  quantity integer NOT NULL CHECK (quantity > 0),
  unit_price bigint NOT NULL CHECK (unit_price >= 0),
  currency varchar(255) NOT NULL,
  payment_status varchar(255) NOT NULL,
  order_status varchar(255) NOT NULL,
  baseline boolean NOT NULL DEFAULT false,
  applied boolean NOT NULL DEFAULT false,
  needs_review boolean NOT NULL DEFAULT false,
  PRIMARY KEY(store_id,order_id,line_id),
  FOREIGN KEY (variant_id) REFERENCES catalogue_variants(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin;
-- Posted inventory movements are corrected with a new movement, never rewritten.
CREATE TRIGGER immutable_inventory_movements_update BEFORE UPDATE ON inventory_movements
FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Inventory movements are immutable';
CREATE TRIGGER immutable_inventory_movements_delete BEFORE DELETE ON inventory_movements
FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Inventory movements are immutable';
ALTER TABLE catalogue_order_lines ADD COLUMN review_signature varchar(255);
CREATE TABLE catalogue_sync_reviews (
  id char(36) PRIMARY KEY,
  variant_id char(36) NOT NULL,
  actor_id char(36) NOT NULL,
  reason text NOT NULL CHECK (length(trim(reason)) BETWEEN 1 AND 500),
  remote_quantity integer NOT NULL,
  created_at datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  FOREIGN KEY (variant_id) REFERENCES catalogue_variants(id),
  FOREIGN KEY (actor_id) REFERENCES admin_accounts(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin;
