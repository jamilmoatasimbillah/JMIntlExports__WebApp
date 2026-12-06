-- Dedicated anchors do not reinterpret the older opaque hostinger_catalog_id.
CREATE TABLE catalogue_anchors (
  product_id char(36) PRIMARY KEY,
  store_id varchar(255) NOT NULL,
  hostinger_product_id varchar(255),
  state varchar(16) NOT NULL CHECK (state IN ('pending','complete','uncertain')),
  UNIQUE(store_id,hostinger_product_id),
  FOREIGN KEY (product_id) REFERENCES catalogue_products(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin;

CREATE TABLE catalogue_remote_images (
  product_id char(36) NOT NULL,
  store_id varchar(255) NOT NULL,
  hostinger_product_id varchar(255) NOT NULL,
  image_id char(36) NOT NULL,
  state varchar(16) NOT NULL CHECK (state IN ('pending','complete','uncertain')),
  PRIMARY KEY(store_id,hostinger_product_id,image_id),
  FOREIGN KEY (product_id) REFERENCES catalogue_products(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin;

-- Preserve even uncertain/deleted-image receipts to prevent blind reattachment.
INSERT INTO catalogue_remote_images(product_id,store_id,hostinger_product_id,image_id,state)
  SELECT v.product_id,r.store_id,r.hostinger_product_id,r.image_id,r.state
  FROM catalogue_image_copies r JOIN catalogue_variants v ON v.id=r.variant_id;

CREATE TABLE catalogue_primary_images (
  product_id char(36) NOT NULL,
  store_id varchar(255) NOT NULL,
  hostinger_product_id varchar(255) NOT NULL,
  image_id char(36) NOT NULL,
  state varchar(16) NOT NULL CHECK (state IN ('pending','complete','uncertain')),
  PRIMARY KEY(store_id,hostinger_product_id),
  FOREIGN KEY (product_id) REFERENCES catalogue_products(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin;

INSERT INTO catalogue_primary_images(product_id,store_id,hostinger_product_id,image_id,state)
  SELECT v.product_id,r.store_id,r.hostinger_product_id,MAX(r.image_id),
    CASE WHEN COUNT(*)=1 THEN MAX(r.state) ELSE 'uncertain' END
  FROM catalogue_image_copies r JOIN catalogue_variants v ON v.id=r.variant_id
  WHERE r.is_primary=true
  GROUP BY v.product_id,r.store_id,r.hostinger_product_id;
-- Multiple historical primary attachments cannot establish a reliable current selection.
