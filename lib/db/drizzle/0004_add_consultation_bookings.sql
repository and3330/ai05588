CREATE TABLE IF NOT EXISTS "consultation_bookings" (
  "id" serial PRIMARY KEY NOT NULL,
  "user_id" integer NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "plan_type" text NOT NULL,
  "amount" real NOT NULL DEFAULT 0,
  "currency" text NOT NULL DEFAULT 'TWD',
  "status" text NOT NULL DEFAULT 'pending',
  "stripe_checkout_session_id" text,
  "note" text,
  "created_at" timestamp DEFAULT now() NOT NULL,
  "updated_at" timestamp DEFAULT now() NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS "consultation_free_unique"
  ON "consultation_bookings" ("user_id")
  WHERE "plan_type" = 'free_30min';
