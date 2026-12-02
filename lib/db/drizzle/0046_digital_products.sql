-- Digital products (e-books, skill packs). Additive only: five new tables, nothing existing is changed.
-- Mirrors lib/db/src/schema/digital-products.ts. Safe to run more than once.
-- Rollback (only when no sales exist):
-- DROP TABLE digital_download_logs, digital_purchases, digital_product_email_templates, digital_product_files, digital_products;
CREATE TABLE IF NOT EXISTS digital_products (
  id serial PRIMARY KEY,
  slug text NOT NULL CONSTRAINT digital_products_slug_unique UNIQUE,
  name text NOT NULL,
  name_en text,
  price_usd_cents integer NOT NULL,
  currency text NOT NULL DEFAULT 'USD',
  status text NOT NULL DEFAULT 'draft',
  lang_zh_enabled boolean NOT NULL DEFAULT true,
  lang_en_enabled boolean NOT NULL DEFAULT false,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS digital_product_files (
  id serial PRIMARY KEY,
  product_id integer NOT NULL CONSTRAINT digital_product_files_product_id_digital_products_id_fk REFERENCES digital_products(id) ON DELETE CASCADE,
  lang text NOT NULL,
  display_name text NOT NULL,
  storage_path text NOT NULL CONSTRAINT digital_product_files_storage_path_unique UNIQUE,
  file_name text NOT NULL,
  size_bytes integer NOT NULL,
  content_type text NOT NULL,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS digital_product_files_product_lang_idx ON digital_product_files(product_id, lang, sort_order);

CREATE TABLE IF NOT EXISTS digital_product_email_templates (
  id serial PRIMARY KEY,
  product_id integer NOT NULL CONSTRAINT digital_product_email_templates_product_id_digital_products_id_fk REFERENCES digital_products(id) ON DELETE CASCADE,
  lang text NOT NULL,
  subject text NOT NULL DEFAULT '',
  body text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS digital_product_email_templates_product_lang_uniq ON digital_product_email_templates(product_id, lang);

CREATE TABLE IF NOT EXISTS digital_purchases (
  id serial PRIMARY KEY,
  order_no text NOT NULL CONSTRAINT digital_purchases_order_no_unique UNIQUE,
  user_id integer CONSTRAINT digital_purchases_user_id_users_id_fk REFERENCES users(id) ON DELETE RESTRICT,
  product_id integer NOT NULL CONSTRAINT digital_purchases_product_id_digital_products_id_fk REFERENCES digital_products(id) ON DELETE RESTRICT,
  lang text NOT NULL,
  product_name text NOT NULL,
  price_usd_cents integer NOT NULL,
  currency text NOT NULL DEFAULT 'USD',
  gateway text NOT NULL,
  gateway_payment_id text CONSTRAINT digital_purchases_gateway_payment_id_unique UNIQUE,
  status text NOT NULL DEFAULT 'pending',
  buyer_name text NOT NULL,
  buyer_email text NOT NULL,
  buyer_password_hash text,
  account_existing boolean,
  attribution text,
  paid_at timestamptz,
  refunded_at timestamptz,
  email_notification_id text,
  email_queued_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
-- One paid copy of each language edition per account.
CREATE UNIQUE INDEX IF NOT EXISTS digital_purchases_owned_uniq ON digital_purchases(user_id, product_id, lang) WHERE status = 'paid';
CREATE INDEX IF NOT EXISTS digital_purchases_product_idx ON digital_purchases(product_id, status);
CREATE INDEX IF NOT EXISTS digital_purchases_user_idx ON digital_purchases(user_id);

CREATE TABLE IF NOT EXISTS digital_download_logs (
  id serial PRIMARY KEY,
  user_id integer NOT NULL CONSTRAINT digital_download_logs_user_id_users_id_fk REFERENCES users(id) ON DELETE CASCADE,
  purchase_id integer CONSTRAINT digital_download_logs_purchase_id_digital_purchases_id_fk REFERENCES digital_purchases(id) ON DELETE SET NULL,
  file_id integer CONSTRAINT digital_download_logs_file_id_digital_product_files_id_fk REFERENCES digital_product_files(id) ON DELETE SET NULL,
  file_name text NOT NULL,
  ip_address text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS digital_download_logs_user_idx ON digital_download_logs(user_id, created_at);
