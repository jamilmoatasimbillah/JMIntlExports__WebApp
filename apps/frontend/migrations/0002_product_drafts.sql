CREATE TABLE product_drafts (
  id uuid PRIMARY KEY,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  price text NOT NULL,
  currency text NOT NULL,
  revision uuid NOT NULL,
  product_id text,
  image_bytes bytea,
  image_type text,
  image_state text NOT NULL DEFAULT 'ready' CHECK (image_state IN ('ready','uploading','uncertain','attached')),
  image_attached boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (image_bytes IS NULL OR octet_length(image_bytes) <= 15728640)
);
