CREATE TABLE order_snapshots (
  store_id varchar(255) NOT NULL,
  order_id varchar(255) NOT NULL,
  revision char(36) NOT NULL,
  fingerprint varchar(255),
  display_id bigint,
  provider_status varchar(255) NOT NULL,
  payment_status varchar(255) NOT NULL,
  fulfillment_status varchar(255),
  currency varchar(255) NOT NULL,
  order_total bigint CHECK (order_total BETWEEN 0 AND 9007199254740991),
  paid_total bigint CHECK (paid_total BETWEEN 0 AND 9007199254740991),
  refunded_total bigint CHECK (refunded_total BETWEEN 0 AND 9007199254740991),
  provider_created_at datetime(6),
  imported_at datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  observed_at datetime(6),
  items json NOT NULL DEFAULT ('[]'),
  PRIMARY KEY(store_id,order_id)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin;
CREATE TABLE order_events (
  sequence bigint NOT NULL AUTO_INCREMENT PRIMARY KEY,
  store_id varchar(255) NOT NULL,
  order_id varchar(255) NOT NULL,
  event_key varchar(255) NOT NULL,
  kind varchar(255) NOT NULL,
  source varchar(255) NOT NULL CHECK (source IN ('provider','observation','admin','system','migration')),
  occurred_at datetime(6) NOT NULL,
  recorded_at datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  actor_id char(36),
  summary text NOT NULL CHECK (length(summary) BETWEEN 1 AND 2000),
  details json NOT NULL DEFAULT ('{}'),
  UNIQUE(store_id,order_id,event_key),
  FOREIGN KEY(store_id,order_id) REFERENCES order_snapshots(store_id,order_id),
  FOREIGN KEY (actor_id) REFERENCES admin_accounts(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin;
CREATE INDEX order_events_timeline ON order_events(store_id,order_id,occurred_at DESC,sequence DESC);
CREATE TRIGGER immutable_order_events_update BEFORE UPDATE ON order_events FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Order events are immutable';
CREATE TRIGGER immutable_order_events_delete BEFORE DELETE ON order_events FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Order events are immutable';

CREATE TABLE order_refund_cases (
  store_id varchar(255) NOT NULL,
  order_id varchar(255) NOT NULL,
  revision char(36) NOT NULL,
  state varchar(255) NOT NULL DEFAULT 'not_requested'
    CHECK (state IN ('not_requested','requested','processing','partially_refunded','refunded','failed','cancelled')),
  requested_amount bigint CHECK (requested_amount BETWEEN 1 AND 9007199254740991),
  provider_refund_baseline bigint NOT NULL DEFAULT 0 CHECK (provider_refund_baseline BETWEEN 0 AND 9007199254740991),
  recorded_amount bigint NOT NULL DEFAULT 0 CHECK (recorded_amount BETWEEN 0 AND 9007199254740991),
  reference varchar(255),
  reason text,
  updated_by char(36),
  updated_at datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  CHECK (recorded_amount=0 OR (requested_amount IS NOT NULL AND recorded_amount<=requested_amount)),
  PRIMARY KEY(store_id,order_id),
  FOREIGN KEY(store_id,order_id) REFERENCES order_snapshots(store_id,order_id),
  FOREIGN KEY (updated_by) REFERENCES admin_accounts(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin;
CREATE TABLE order_refund_requests (
  request_id char(36) PRIMARY KEY,
  store_id varchar(255) NOT NULL,
  order_id varchar(255) NOT NULL,
  input_hash varchar(255) NOT NULL,
  result_revision char(36) NOT NULL,
  created_at datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  FOREIGN KEY(store_id,order_id) REFERENCES order_refund_cases(store_id,order_id)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin;

-- Existing PostgreSQL history is preserved by database:transfer after schema creation.
-- Preserve known facts when upgrading a populated MySQL schema from 0010.
INSERT INTO order_snapshots(store_id,order_id,revision,provider_status,payment_status,currency,order_total,paid_total,imported_at,items)
 SELECT l.store_id,l.order_id,UUID(),min(l.order_status),min(l.payment_status),min(l.currency),
 max(l.provider_order_total),max(l.provider_paid_total),min(l.imported_at),
 JSON_ARRAYAGG(JSON_OBJECT('id',l.line_id,'variant_id',v.checkout_reference_id,'quantity',l.quantity,'unit_price',l.unit_price))
 FROM catalogue_order_lines l JOIN catalogue_variants v ON v.id=l.variant_id GROUP BY l.store_id,l.order_id;
INSERT INTO order_refund_cases(store_id,order_id,revision) SELECT store_id,order_id,UUID() FROM order_snapshots;
INSERT INTO order_events(store_id,order_id,event_key,kind,source,occurred_at,summary)
 SELECT store_id,order_id,'legacy-import','order_imported','migration',imported_at,'Historical order import; earlier provider transitions are not available.' FROM order_snapshots;
INSERT INTO order_events(store_id,order_id,event_key,kind,source,occurred_at,actor_id,summary,details)
 SELECT DISTINCT store_id,order_id,CONCAT('legacy-decision:',confirmation_state,':',CAST(decided_at AS CHAR)),
 CONCAT('order_',confirmation_state),'migration',decided_at,decision_by,
 CONCAT('Historical admin decision: ',confirmation_state),JSON_OBJECT('reason',decision_reason)
 FROM catalogue_order_lines WHERE decided_at IS NOT NULL;
INSERT INTO order_events(store_id,order_id,event_key,kind,source,occurred_at,actor_id,summary,details)
 SELECT l.store_id,l.order_id,CONCAT('legacy-allocation:',m.id),'inventory_allocated','migration',m.created_at,m.actor_id,
 'Historical inventory allocation',JSON_OBJECT('variantId',m.variant_id,'quantity',-m.delta,'reference',m.reference)
 FROM catalogue_order_lines l JOIN inventory_movements m ON m.reference=CONCAT('sale:',l.store_id,':',l.order_id,':',l.line_id);
