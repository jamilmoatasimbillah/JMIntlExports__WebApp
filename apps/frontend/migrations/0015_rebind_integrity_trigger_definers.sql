-- Rebind existing guards after a remote-access account was replaced.
-- Keep the same rules; no users, permissions, or application records are changed.
-- Run with the supported database owner. DDL commits implicitly.

DROP TRIGGER IF EXISTS immutable_catalogue_environment;
CREATE DEFINER=CURRENT_USER TRIGGER immutable_catalogue_environment BEFORE UPDATE ON catalogue_products
FOR EACH ROW SET NEW.is_test=OLD.is_test;

DROP TRIGGER IF EXISTS immutable_variant_environment;
CREATE DEFINER=CURRENT_USER TRIGGER immutable_variant_environment BEFORE UPDATE ON catalogue_variants
FOR EACH ROW SET NEW.is_test=OLD.is_test;

DROP TRIGGER IF EXISTS immutable_draft_environment;
CREATE DEFINER=CURRENT_USER TRIGGER immutable_draft_environment BEFORE UPDATE ON product_drafts
FOR EACH ROW SET NEW.is_test=OLD.is_test;

DROP TRIGGER IF EXISTS immutable_category_environment;
CREATE DEFINER=CURRENT_USER TRIGGER immutable_category_environment BEFORE UPDATE ON product_categories
FOR EACH ROW SET NEW.is_test=OLD.is_test;

DROP TRIGGER IF EXISTS immutable_inventory_movements_update;
CREATE DEFINER=CURRENT_USER TRIGGER immutable_inventory_movements_update BEFORE UPDATE ON inventory_movements
FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Inventory movements are immutable';

DROP TRIGGER IF EXISTS immutable_inventory_movements_delete;
CREATE DEFINER=CURRENT_USER TRIGGER immutable_inventory_movements_delete BEFORE DELETE ON inventory_movements
FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Inventory movements are immutable';

DROP TRIGGER IF EXISTS immutable_order_events_update;
CREATE DEFINER=CURRENT_USER TRIGGER immutable_order_events_update BEFORE UPDATE ON order_events
FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Order events are immutable';

DROP TRIGGER IF EXISTS immutable_order_events_delete;
CREATE DEFINER=CURRENT_USER TRIGGER immutable_order_events_delete BEFORE DELETE ON order_events
FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Order events are immutable';
