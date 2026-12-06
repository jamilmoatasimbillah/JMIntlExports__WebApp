CREATE TABLE IF NOT EXISTS admin_accounts (
  id char(36) PRIMARY KEY,
  email varchar(255) NOT NULL UNIQUE CHECK (email = lower(trim(email))),
  password_hash text NOT NULL,
  created_at datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin;
CREATE TABLE IF NOT EXISTS admin_sessions (
  token_hash varchar(255) PRIMARY KEY,
  account_id char(36) NOT NULL,
  expires_at datetime(6) NOT NULL,
  FOREIGN KEY (account_id) REFERENCES admin_accounts(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin;
CREATE INDEX admin_sessions_expiry ON admin_sessions(expires_at);
CREATE TABLE IF NOT EXISTS admin_login_attempts (
  key_hash varchar(255) PRIMARY KEY,
  attempts integer NOT NULL DEFAULT 1,
  window_start datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin;
CREATE TABLE IF NOT EXISTS product_categories (
  id char(36) PRIMARY KEY,
  name varchar(255) NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 100),
  slug varchar(255) NOT NULL UNIQUE CHECK (REGEXP_LIKE(slug, '^[a-z0-9]+(-[a-z0-9]+)*$')),
  created_at datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin;
CREATE TABLE IF NOT EXISTS product_category_links (
  category_id char(36) NOT NULL,
  product_id varchar(255) NOT NULL,
  PRIMARY KEY(category_id, product_id),
  FOREIGN KEY (category_id) REFERENCES product_categories(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin;
CREATE INDEX product_category_links_product ON product_category_links(product_id);
-- Durable mutation receipts prevent double creation after a lost browser response.
CREATE TABLE IF NOT EXISTS admin_product_creations (
  request_id char(36) PRIMARY KEY,
  account_id char(36) NOT NULL,
  state varchar(255) NOT NULL CHECK (state IN ('pending', 'complete', 'uncertain')),
  product_id varchar(255),
  created_at datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  FOREIGN KEY (account_id) REFERENCES admin_accounts(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin;
