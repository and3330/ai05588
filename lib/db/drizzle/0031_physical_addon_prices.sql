-- Additive development schema change. Managed production uses the Publish
-- schema diff; this file is not executed at startup or by deployment hooks.
-- The explicitly requested defaults apply to existing catalog rows too.
-- Historical orders and JSON booking/bundle snapshots are never updated.
BEGIN;
ALTER TABLE product_plans
  ADD COLUMN IF NOT EXISTS allow_physical_addon boolean NOT NULL DEFAULT true;
ALTER TABLE physical_cohorts
  ADD COLUMN IF NOT EXISTS new_student_price_twd integer NOT NULL DEFAULT 10000,
  ADD COLUMN IF NOT EXISTS alumni_price_twd integer NOT NULL DEFAULT 8000;
ALTER TABLE physical_cohorts ALTER COLUMN price_twd SET DEFAULT 10000;
COMMIT;