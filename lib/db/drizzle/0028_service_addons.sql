-- Additive service-commerce schema. This migration is for development schema
-- application only; production schema publishing is handled separately.
ALTER TABLE orders ADD COLUMN IF NOT EXISTS order_kind text;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS amount_minor integer;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS currency text;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS stripe_checkout_session_id text;
ALTER TABLE purchase_agreements ADD COLUMN IF NOT EXISTS order_id integer REFERENCES orders(id) ON DELETE RESTRICT;
CREATE UNIQUE INDEX IF NOT EXISTS purchase_agreements_order_id_uniq ON purchase_agreements (order_id) WHERE order_id IS NOT NULL;
-- Case-insensitive email uniqueness is intentionally deferred: existing
-- production accounts may differ only by casing. Resolve identity collisions
-- separately before adding that constraint; preserve exact-email uniqueness.
CREATE UNIQUE INDEX IF NOT EXISTS orders_stripe_checkout_session_id_uniq ON orders (stripe_checkout_session_id) WHERE stripe_checkout_session_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS services (
  id serial PRIMARY KEY,
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  description text,
  price integer NOT NULL CHECK (price >= 0),
  currency text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamp NOT NULL DEFAULT now(),
  updated_at timestamp NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS product_plan_services (
  id serial PRIMARY KEY,
  product_plan_id integer NOT NULL REFERENCES product_plans(id) ON DELETE CASCADE,
  service_id integer NOT NULL REFERENCES services(id) ON DELETE RESTRICT,
  created_at timestamp NOT NULL DEFAULT now(),
  CONSTRAINT product_plan_services_plan_service_uniq UNIQUE (product_plan_id, service_id)
);
CREATE TABLE IF NOT EXISTS order_lines (
  id serial PRIMARY KEY,
  order_id integer NOT NULL REFERENCES orders(id) ON DELETE RESTRICT,
  line_type text NOT NULL CHECK (line_type IN ('course_plan', 'service')),
  product_plan_id integer REFERENCES product_plans(id) ON DELETE SET NULL,
  service_id integer REFERENCES services(id) ON DELETE SET NULL,
  title_snapshot text NOT NULL,
  unit_amount integer NOT NULL CHECK (unit_amount >= 0),
  currency text NOT NULL,
  quantity integer NOT NULL DEFAULT 1 CHECK (quantity > 0),
  course_grant_snapshot jsonb,
  created_at timestamp NOT NULL DEFAULT now(),
  CHECK ((line_type = 'course_plan' AND product_plan_id IS NOT NULL AND service_id IS NULL)
      OR (line_type = 'service' AND service_id IS NOT NULL AND product_plan_id IS NULL))
);
CREATE INDEX IF NOT EXISTS order_lines_order_idx ON order_lines(order_id);
CREATE TABLE IF NOT EXISTS service_purchases (
  id serial PRIMARY KEY,
  order_id integer NOT NULL REFERENCES orders(id) ON DELETE RESTRICT,
  order_line_id integer NOT NULL REFERENCES order_lines(id) ON DELETE RESTRICT UNIQUE,
  user_id integer NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  service_id integer REFERENCES services(id) ON DELETE SET NULL,
  service_name_snapshot text NOT NULL,
  status text NOT NULL DEFAULT 'paid' CHECK (status IN ('paid', 'in_progress', 'fulfilled', 'cancelled')),
  purchased_at timestamp NOT NULL DEFAULT now(),
  updated_at timestamp NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS service_purchases_user_idx ON service_purchases(user_id, purchased_at);