-- Additive, operator-reviewed migration. Never run from application startup.
BEGIN;
CREATE TABLE IF NOT EXISTS physical_cohorts (
  id serial PRIMARY KEY,
  course_id integer NOT NULL REFERENCES courses(id) ON DELETE RESTRICT,
  name text NOT NULL,
  location text NOT NULL,
  price_twd integer NOT NULL CHECK (price_twd > 0),
  capacity integer NOT NULL CHECK (capacity > 0),
  signup_deadline timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','open','closed','cancelled')),
  sessions jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(sessions) = 'array'),
  notes text,
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (status <> 'open' OR jsonb_array_length(sessions) > 0)
);
CREATE INDEX IF NOT EXISTS physical_cohorts_course_idx ON physical_cohorts(course_id, status);

CREATE TABLE IF NOT EXISTS cohort_registrations (
  id text PRIMARY KEY,
  cohort_id integer NOT NULL REFERENCES physical_cohorts(id) ON DELETE RESTRICT,
  user_id integer NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  mode text NOT NULL CHECK (mode IN ('existing','bundle')),
  gateway text NOT NULL CHECK (gateway IN ('stripe','ecpay','newebpay','airwallex','pay4u')),
  reference text NOT NULL,
  provider_id text,
  provider_payment_id text,
  amount_twd integer NOT NULL CHECK (amount_twd > 0),
  currency text NOT NULL DEFAULT 'TWD' CHECK (currency = 'TWD'),
  status text NOT NULL DEFAULT 'held' CHECK (status IN ('held','confirmed','expired','cancelled','needs_review')),
  payment_status text NOT NULL DEFAULT 'pending' CHECK (payment_status IN ('pending','paid','failed')),
  expires_at timestamptz NOT NULL,
  snapshot jsonb NOT NULL,
  course_grant_snapshot jsonb,
  checkout_data jsonb NOT NULL DEFAULT '{}'::jsonb,
  plan_code text,
  order_id integer REFERENCES orders(id) ON DELETE RESTRICT,
  name text NOT NULL,
  email text NOT NULL,
  phone text,
  status_token_hash text,
  needs_review boolean NOT NULL DEFAULT false,
  review_reason text,
  paid_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (status <> 'confirmed' OR payment_status = 'paid')
);
CREATE UNIQUE INDEX IF NOT EXISTS cohort_registrations_reference_uniq ON cohort_registrations(gateway, reference);
CREATE UNIQUE INDEX IF NOT EXISTS cohort_registrations_provider_uniq ON cohort_registrations(gateway, provider_id);
CREATE INDEX IF NOT EXISTS cohort_registrations_capacity_idx ON cohort_registrations(cohort_id, status, expires_at);
CREATE INDEX IF NOT EXISTS cohort_registrations_user_idx ON cohort_registrations(user_id, created_at);
COMMIT;