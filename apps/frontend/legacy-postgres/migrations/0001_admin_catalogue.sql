CREATE TABLE IF NOT EXISTS admin_accounts (
  id uuid PRIMARY KEY,
  email text NOT NULL UNIQUE CHECK (email = lower(trim(email))),
  password_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS admin_sessions (
  token_hash text PRIMARY KEY,
  account_id uuid NOT NULL REFERENCES admin_accounts(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS admin_sessions_expiry ON admin_sessions(expires_at);
CREATE TABLE IF NOT EXISTS admin_login_attempts (
  key_hash text PRIMARY KEY,
  attempts integer NOT NULL DEFAULT 1,
  window_start timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS product_categories (
  id uuid PRIMARY KEY,
  name text NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 100),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS product_category_links (
  category_id uuid NOT NULL REFERENCES product_categories(id) ON DELETE CASCADE,
  product_id text NOT NULL,
  PRIMARY KEY(category_id, product_id)
);
CREATE INDEX IF NOT EXISTS product_category_links_product ON product_category_links(product_id);
-- Durable mutation receipts prevent double creation after a lost browser response.
CREATE TABLE IF NOT EXISTS admin_product_creations (
  request_id uuid PRIMARY KEY,
  account_id uuid NOT NULL REFERENCES admin_accounts(id),
  state text NOT NULL CHECK (state IN ('pending', 'complete', 'uncertain')),
  product_id text,
  created_at timestamptz NOT NULL DEFAULT now()
);
