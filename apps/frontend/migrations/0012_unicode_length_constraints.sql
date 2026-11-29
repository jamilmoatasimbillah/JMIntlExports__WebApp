-- PostgreSQL length(text) counts characters; MySQL LENGTH counts bytes.
-- Preserve the existing business limits for non-ASCII catalogue/operator text.
ALTER TABLE product_categories DROP CHECK product_categories_chk_1,
  ADD CONSTRAINT product_category_name_length CHECK (CHAR_LENGTH(TRIM(name)) BETWEEN 1 AND 100);
ALTER TABLE catalogue_products DROP CHECK catalogue_products_chk_1,
  ADD CONSTRAINT catalogue_product_name_length CHECK (CHAR_LENGTH(TRIM(name)) BETWEEN 1 AND 200);
ALTER TABLE catalogue_variants DROP CHECK catalogue_variants_chk_1, DROP CHECK catalogue_variants_chk_2,
  ADD CONSTRAINT catalogue_sku_length CHECK (CHAR_LENGTH(TRIM(sku)) BETWEEN 1 AND 100),
  ADD CONSTRAINT catalogue_label_length CHECK (CHAR_LENGTH(TRIM(label)) BETWEEN 1 AND 150);
ALTER TABLE inventory_movements DROP CHECK inventory_movements_chk_3,
  ADD CONSTRAINT inventory_reason_length CHECK (CHAR_LENGTH(TRIM(reason)) BETWEEN 1 AND 500);
ALTER TABLE catalogue_sync_reviews DROP CHECK catalogue_sync_reviews_chk_1,
  ADD CONSTRAINT catalogue_review_reason_length CHECK (CHAR_LENGTH(TRIM(reason)) BETWEEN 1 AND 500);
ALTER TABLE order_events DROP CHECK order_events_chk_2,
  ADD CONSTRAINT order_event_summary_length CHECK (CHAR_LENGTH(summary) BETWEEN 1 AND 2000);
