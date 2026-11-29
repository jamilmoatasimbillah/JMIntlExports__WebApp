CREATE TABLE order_snapshots (
  store_id text NOT NULL,
  order_id text NOT NULL,
  revision uuid NOT NULL,
  fingerprint text,
  display_id bigint,
  provider_status text NOT NULL,
  payment_status text NOT NULL,
  fulfillment_status text,
  currency text NOT NULL,
  order_total bigint CHECK (order_total BETWEEN 0 AND 9007199254740991),
  paid_total bigint CHECK (paid_total BETWEEN 0 AND 9007199254740991),
  refunded_total bigint CHECK (refunded_total BETWEEN 0 AND 9007199254740991),
  provider_created_at timestamptz,
  imported_at timestamptz NOT NULL DEFAULT now(),
  observed_at timestamptz,
  items jsonb NOT NULL DEFAULT '[]',
  PRIMARY KEY(store_id,order_id)
);
CREATE TABLE order_events (
  sequence bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  store_id text NOT NULL,
  order_id text NOT NULL,
  event_key text NOT NULL,
  kind text NOT NULL,
  source text NOT NULL CHECK (source IN ('provider','observation','admin','system','migration')),
  occurred_at timestamptz NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT now(),
  actor_id uuid REFERENCES admin_accounts(id),
  summary text NOT NULL CHECK (length(summary) BETWEEN 1 AND 2000),
  details jsonb NOT NULL DEFAULT '{}',
  UNIQUE(store_id,order_id,event_key),
  FOREIGN KEY(store_id,order_id) REFERENCES order_snapshots(store_id,order_id)
);
CREATE INDEX order_events_timeline ON order_events(store_id,order_id,occurred_at DESC,sequence DESC);
CREATE TRIGGER immutable_order_events BEFORE UPDATE OR DELETE ON order_events
  FOR EACH ROW EXECUTE FUNCTION reject_inventory_movement_rewrite();

CREATE TABLE order_refund_cases (
  store_id text NOT NULL,
  order_id text NOT NULL,
  revision uuid NOT NULL,
  state text NOT NULL DEFAULT 'not_requested'
    CHECK (state IN ('not_requested','requested','processing','partially_refunded','refunded','failed','cancelled')),
  requested_amount bigint CHECK (requested_amount BETWEEN 1 AND 9007199254740991),
  provider_refund_baseline bigint NOT NULL DEFAULT 0 CHECK (provider_refund_baseline BETWEEN 0 AND 9007199254740991),
  recorded_amount bigint NOT NULL DEFAULT 0 CHECK (recorded_amount BETWEEN 0 AND 9007199254740991),
  reference text,
  reason text,
  updated_by uuid REFERENCES admin_accounts(id),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (recorded_amount=0 OR (requested_amount IS NOT NULL AND recorded_amount<=requested_amount)),
  PRIMARY KEY(store_id,order_id),
  FOREIGN KEY(store_id,order_id) REFERENCES order_snapshots(store_id,order_id)
);
CREATE TABLE order_refund_requests (
  request_id uuid PRIMARY KEY,
  store_id text NOT NULL,
  order_id text NOT NULL,
  input_hash text NOT NULL,
  result_revision uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY(store_id,order_id) REFERENCES order_refund_cases(store_id,order_id)
);

-- Only known facts are reconstructed. Provider placement/transition times remain unknown.
INSERT INTO order_snapshots(store_id,order_id,revision,provider_status,payment_status,currency,order_total,paid_total,imported_at,items)
 SELECT l.store_id,l.order_id,gen_random_uuid(),min(l.order_status),min(l.payment_status),min(l.currency),
 max(l.provider_order_total),max(l.provider_paid_total),min(l.imported_at),
 jsonb_agg(jsonb_build_object('id',l.line_id,'variant_id',v.checkout_reference_id,'quantity',l.quantity,'unit_price',l.unit_price) ORDER BY l.line_id)
 FROM catalogue_order_lines l JOIN catalogue_variants v ON v.id=l.variant_id GROUP BY l.store_id,l.order_id;
INSERT INTO order_refund_cases(store_id,order_id,revision) SELECT store_id,order_id,gen_random_uuid() FROM order_snapshots;
INSERT INTO order_events(store_id,order_id,event_key,kind,source,occurred_at,summary)
 SELECT store_id,order_id,'legacy-import','order_imported','migration',imported_at,'Historical order import; earlier provider transitions are not available.' FROM order_snapshots;
INSERT INTO order_events(store_id,order_id,event_key,kind,source,occurred_at,actor_id,summary,details)
 SELECT DISTINCT store_id,order_id,'legacy-decision:'||confirmation_state||':'||decided_at::text,
 'order_'||confirmation_state,'migration',decided_at,decision_by,
 'Historical admin decision: '||confirmation_state,jsonb_build_object('reason',decision_reason)
 FROM catalogue_order_lines WHERE decided_at IS NOT NULL;
INSERT INTO order_events(store_id,order_id,event_key,kind,source,occurred_at,actor_id,summary,details)
 SELECT l.store_id,l.order_id,'legacy-allocation:'||m.id::text,'inventory_allocated','migration',m.created_at,m.actor_id,
 'Historical inventory allocation',jsonb_build_object('variantId',m.variant_id,'quantity',-m.delta,'reference',m.reference)
 FROM catalogue_order_lines l JOIN inventory_movements m ON m.reference='sale:'||l.store_id||':'||l.order_id||':'||l.line_id;
