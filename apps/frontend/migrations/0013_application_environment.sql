-- Existing unmarked records retain production ownership. Only recognized test
-- names/SKUs are backfilled; changing APP_ENV never promotes stored records.
ALTER TABLE catalogue_products ADD COLUMN is_test boolean NOT NULL DEFAULT false;
ALTER TABLE catalogue_variants ADD COLUMN is_test boolean NOT NULL DEFAULT false;
ALTER TABLE product_drafts ADD COLUMN is_test boolean NOT NULL DEFAULT false;
ALTER TABLE product_categories ADD COLUMN is_test boolean NOT NULL DEFAULT false;
ALTER TABLE checkout_requests ADD COLUMN is_test boolean NOT NULL DEFAULT false;
ALTER TABLE order_snapshots ADD COLUMN app_environment varchar(20) NOT NULL DEFAULT 'production'
 CHECK (app_environment IN ('test','production','mixed'));
UPDATE catalogue_products p SET is_test=true WHERE UPPER(LEFT(TRIM(p.name),6))='[TEST]' OR EXISTS(SELECT 1 FROM catalogue_variants v WHERE v.product_id=p.id AND UPPER(LEFT(v.sku,5))='TEST-');
UPDATE catalogue_products SET name=CONCAT('[TEST] ',TRIM(SUBSTRING(TRIM(name),7))) WHERE is_test AND UPPER(LEFT(TRIM(name),6))='[TEST]';
UPDATE catalogue_products SET name=CONCAT('[TEST] ',name) WHERE is_test AND LEFT(name,7)<>'[TEST] ';
UPDATE catalogue_variants v JOIN catalogue_products p ON p.id=v.product_id SET v.is_test=p.is_test;
UPDATE catalogue_variants SET sku=CONCAT('TEST-',SUBSTRING(sku,6)) WHERE is_test AND UPPER(LEFT(sku,5))='TEST-';
-- Preserve already marked SKUs. Unmarked historical test SKUs receive a unique,
-- bounded suffix; synchronization must be reviewed before using their checkout.
UPDATE catalogue_variants SET sku=CONCAT('TEST-',LEFT(sku,58),'-',id),sync_state='pending',checkout_checked_revision=NULL WHERE is_test AND UPPER(LEFT(sku,5))<>'TEST-';
UPDATE product_drafts SET is_test=true WHERE UPPER(LEFT(TRIM(name),6))='[TEST]';
UPDATE product_drafts SET name=CONCAT('[TEST] ',TRIM(SUBSTRING(TRIM(name),7))) WHERE is_test;
UPDATE product_categories SET is_test=true WHERE UPPER(LEFT(TRIM(name),6))='[TEST]';
UPDATE product_categories SET name=CONCAT('[TEST] ',TRIM(SUBSTRING(TRIM(name),7))) WHERE is_test;
UPDATE order_snapshots s JOIN (
 SELECT l.store_id,l.order_id,CASE WHEN MIN(v.is_test)<>MAX(v.is_test) THEN 'mixed' WHEN MAX(v.is_test)=1 THEN 'test' ELSE 'production' END AS scope
 FROM catalogue_order_lines l JOIN catalogue_variants v ON v.id=l.variant_id GROUP BY l.store_id,l.order_id
) x ON x.store_id=s.store_id AND x.order_id=s.order_id SET s.app_environment=x.scope;
UPDATE order_snapshots s LEFT JOIN (SELECT store_id,order_id,COUNT(*) AS item_count FROM catalogue_order_lines GROUP BY store_id,order_id) x ON x.store_id=s.store_id AND x.order_id=s.order_id SET s.app_environment='mixed' WHERE JSON_LENGTH(s.items)<>COALESCE(x.item_count,0);
UPDATE order_snapshots SET app_environment='mixed' WHERE app_environment='production' AND LOWER(payment_status) LIKE '%test%';
ALTER TABLE catalogue_products ADD UNIQUE KEY catalogue_environment_owner(id,is_test), ADD CONSTRAINT catalogue_test_name CHECK (NOT is_test OR LEFT(name,7)='[TEST] ');
ALTER TABLE catalogue_variants ADD CONSTRAINT catalogue_test_sku CHECK (NOT is_test OR LEFT(sku,5)='TEST-'), ADD FOREIGN KEY(product_id,is_test) REFERENCES catalogue_products(id,is_test);
ALTER TABLE product_drafts ADD CONSTRAINT draft_test_name CHECK (NOT is_test OR LEFT(name,7)='[TEST] ');
ALTER TABLE product_categories ADD CONSTRAINT category_test_name CHECK (NOT is_test OR LEFT(name,7)='[TEST] ');
-- Standalone SET triggers retain the original ownership in every SQL mode,
-- without requiring client DELIMITER commands or stored-program parsing.
CREATE TRIGGER immutable_catalogue_environment BEFORE UPDATE ON catalogue_products FOR EACH ROW SET NEW.is_test=OLD.is_test;
CREATE TRIGGER immutable_variant_environment BEFORE UPDATE ON catalogue_variants FOR EACH ROW SET NEW.is_test=OLD.is_test;
CREATE TRIGGER immutable_draft_environment BEFORE UPDATE ON product_drafts FOR EACH ROW SET NEW.is_test=OLD.is_test;
CREATE TRIGGER immutable_category_environment BEFORE UPDATE ON product_categories FOR EACH ROW SET NEW.is_test=OLD.is_test;
