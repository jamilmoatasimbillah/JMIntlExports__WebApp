CREATE TABLE draft_product_images (
  id uuid PRIMARY KEY,
  draft_id uuid NOT NULL REFERENCES product_drafts(id) ON DELETE CASCADE,
  image_bytes bytea,
  image_type text NOT NULL CHECK (image_type IN ('image/jpeg','image/png','image/gif','image/webp')),
  position integer NOT NULL,
  is_primary boolean NOT NULL DEFAULT false,
  state text NOT NULL DEFAULT 'ready' CHECK (state IN ('ready','uploading','uncertain','attached')),
  CHECK (image_bytes IS NULL OR octet_length(image_bytes) BETWEEN 1 AND 15728640),
  UNIQUE(draft_id,position)
);
CREATE UNIQUE INDEX draft_product_images_primary ON draft_product_images(draft_id) WHERE is_primary;
INSERT INTO draft_product_images(id,draft_id,image_bytes,image_type,position,is_primary,state)
SELECT id,id,image_bytes,image_type,0,true,image_state FROM product_drafts WHERE image_bytes IS NOT NULL;
ALTER TABLE product_drafts DROP COLUMN image_bytes, DROP COLUMN image_type, DROP COLUMN image_state, DROP COLUMN image_attached;
