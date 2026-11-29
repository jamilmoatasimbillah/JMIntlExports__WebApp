-- A stable posting sequence keeps balances in posting order even when several
-- sale movements are recorded in the same transaction/timestamp.
ALTER TABLE inventory_movements ADD COLUMN posting_sequence bigint GENERATED ALWAYS AS IDENTITY;
CREATE UNIQUE INDEX inventory_movements_posting_sequence ON inventory_movements(posting_sequence);
ALTER TABLE inventory_movements ALTER COLUMN created_at SET DEFAULT clock_timestamp();
