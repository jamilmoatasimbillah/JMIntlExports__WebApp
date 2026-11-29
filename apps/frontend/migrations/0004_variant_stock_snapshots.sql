CREATE TABLE variant_stock_snapshots (
  store_id text NOT NULL,
  variant_id text NOT NULL,
  product_id text NOT NULL,
  manage_inventory boolean NOT NULL,
  available_quantity integer CHECK (available_quantity >= 0),
  provider_available boolean NOT NULL,
  checked_at timestamptz,
  attempted_at timestamptz NOT NULL DEFAULT now(),
  refresh_outcome text NOT NULL CHECK (refresh_outcome IN ('confirmed', 'failed')),
  PRIMARY KEY (store_id, variant_id)
);
CREATE INDEX variant_stock_product ON variant_stock_snapshots(store_id, product_id);
CREATE TABLE public_request_limits (
  scope text PRIMARY KEY,
  window_start timestamptz NOT NULL DEFAULT now(),
  attempts integer NOT NULL DEFAULT 1
);
CREATE TABLE checkout_requests (
  request_id uuid PRIMARY KEY,
  input_hash text NOT NULL,
  state text NOT NULL CHECK (state IN ('pending', 'complete', 'rejected', 'uncertain')),
  checkout_url text,
  created_at timestamptz NOT NULL DEFAULT now()
);
