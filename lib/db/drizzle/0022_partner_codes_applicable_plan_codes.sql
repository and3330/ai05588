-- Per-plan scoping for promo codes. NULL or empty array = applies to any plan.

ALTER TABLE "partner_codes"
  ADD COLUMN IF NOT EXISTS "applicable_plan_codes" jsonb;
