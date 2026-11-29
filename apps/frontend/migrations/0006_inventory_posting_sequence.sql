-- A stable posting sequence keeps balances in posting order even when several
-- sale movements are recorded in the same transaction/timestamp.
ALTER TABLE inventory_movements ADD COLUMN posting_sequence bigint NOT NULL AUTO_INCREMENT UNIQUE;
CREATE UNIQUE INDEX inventory_movements_posting_sequence ON inventory_movements(posting_sequence);
ALTER TABLE inventory_movements MODIFY COLUMN created_at datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6);
