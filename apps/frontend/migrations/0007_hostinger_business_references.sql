ALTER TABLE catalogue_products ADD COLUMN hostinger_catalog_id varchar(255);
ALTER TABLE catalogue_products ADD COLUMN hostinger_store_id varchar(255);
ALTER TABLE catalogue_products ADD CONSTRAINT catalogue_hostinger_reference_pair
  CHECK ((hostinger_catalog_id IS NULL) = (hostinger_store_id IS NULL));
ALTER TABLE catalogue_products ADD CONSTRAINT catalogue_hostinger_catalog_identifier
  CHECK (hostinger_catalog_id IS NULL OR REGEXP_LIKE(hostinger_catalog_id, '^[a-zA-Z0-9_-]{1,128}$'));
CREATE UNIQUE INDEX catalogue_hostinger_catalog_reference
  ON catalogue_products(hostinger_store_id,hostinger_catalog_id);
ALTER TABLE catalogue_variants DROP CHECK catalogue_mapping_pair;
ALTER TABLE catalogue_variants RENAME COLUMN remote_product_id TO hostinger_product_id;
ALTER TABLE catalogue_variants RENAME COLUMN remote_variant_id TO checkout_reference_id;

ALTER TABLE catalogue_variants ADD CONSTRAINT catalogue_mapping_pair CHECK ((checkout_reference_id IS NULL) = (hostinger_product_id IS NULL));
