CREATE TABLE variant_stock_snapshots (
  store_id varchar(255) NOT NULL,
  variant_id varchar(255) NOT NULL,
  product_id varchar(255) NOT NULL,
  manage_inventory boolean NOT NULL,
  available_quantity integer CHECK (available_quantity >= 0),
  provider_available boolean NOT NULL,
  checked_at datetime(6),
  attempted_at datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  refresh_outcome varchar(255) NOT NULL CHECK (refresh_outcome IN ('confirmed', 'failed')),
  PRIMARY KEY (store_id, variant_id)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin;
CREATE INDEX variant_stock_product ON variant_stock_snapshots(store_id, product_id);
CREATE TABLE public_request_limits (
  scope varchar(255) PRIMARY KEY,
  window_start datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  attempts integer NOT NULL DEFAULT 1) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin;
CREATE TABLE checkout_requests (
  request_id char(36) PRIMARY KEY,
  input_hash varchar(255) NOT NULL,
  state varchar(255) NOT NULL CHECK (state IN ('pending', 'complete', 'rejected', 'uncertain')),
  checkout_url text,
  created_at datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin;
