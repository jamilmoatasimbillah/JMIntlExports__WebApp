CREATE TABLE draft_product_images (
  id char(36) PRIMARY KEY,
  draft_id char(36) NOT NULL,
  image_bytes mediumblob,
  image_type varchar(255) NOT NULL CHECK (image_type IN ('image/jpeg','image/png','image/gif','image/webp')),
  position integer NOT NULL,
  is_primary boolean NOT NULL DEFAULT false,
  state varchar(255) NOT NULL DEFAULT 'ready' CHECK (state IN ('ready','uploading','uncertain','attached')),
  CHECK (image_bytes IS NULL OR octet_length(image_bytes) BETWEEN 1 AND 15728640),
  UNIQUE(draft_id,position),
  FOREIGN KEY (draft_id) REFERENCES product_drafts(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin;
ALTER TABLE draft_product_images ADD COLUMN primary_draft_id char(36) GENERATED ALWAYS AS (CASE WHEN is_primary THEN draft_id ELSE NULL END) VIRTUAL, ADD UNIQUE KEY draft_product_images_primary(primary_draft_id);
INSERT INTO draft_product_images(id,draft_id,image_bytes,image_type,position,is_primary,state)
SELECT id,id,image_bytes,image_type,0,true,image_state FROM product_drafts WHERE image_bytes IS NOT NULL;
ALTER TABLE product_drafts DROP COLUMN image_bytes, DROP COLUMN image_type, DROP COLUMN image_state, DROP COLUMN image_attached;
