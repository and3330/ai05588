-- Isolated additive DEVELOPMENT migration. No catalog changes; no startup/deploy hook.
BEGIN;
ALTER TABLE course_enrollments ADD COLUMN IF NOT EXISTS snapshot_tier text;
CREATE TABLE IF NOT EXISTS course_bundles (
  id text PRIMARY KEY,
  user_id integer NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  order_id integer NOT NULL REFERENCES orders(id) ON DELETE RESTRICT,
  gateway text NOT NULL,
  reference text NOT NULL,
  provider_id text,
  provider_payment_id text,
  amount_twd integer NOT NULL,
  discount_twd integer NOT NULL DEFAULT 0,
  currency text NOT NULL DEFAULT 'TWD',
  items jsonb NOT NULL,
  request_key text NOT NULL,
  status text NOT NULL DEFAULT 'held',
  payment_status text NOT NULL DEFAULT 'pending',
  checkout_data jsonb NOT NULL DEFAULT '{}',
  name text NOT NULL,
  email text NOT NULL,
  phone text,
  status_token_hash text,
  needs_review boolean NOT NULL DEFAULT false,
  review_reason text,
  expires_at timestamptz NOT NULL,
  paid_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS course_bundles_reference_uniq ON course_bundles(gateway,reference);
CREATE UNIQUE INDEX IF NOT EXISTS course_bundles_provider_uniq ON course_bundles(gateway,provider_id);
CREATE INDEX IF NOT EXISTS course_bundles_user_idx ON course_bundles(user_id,created_at);
CREATE TABLE IF NOT EXISTS commerce_settings (
  key text PRIMARY KEY,
  value jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
COMMIT;