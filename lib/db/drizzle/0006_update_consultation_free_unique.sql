DROP INDEX IF EXISTS "consultation_free_unique";

CREATE UNIQUE INDEX "consultation_free_unique"
  ON "consultation_bookings" ("user_id")
  WHERE "plan_type" = 'free_30min' AND "status" != 'cancelled';
