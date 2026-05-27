-- Add starts_at column to partner_codes so promo codes can be scheduled
-- (limited-time campaigns). NULL means "valid from now".

ALTER TABLE "partner_codes" ADD COLUMN IF NOT EXISTS "starts_at" timestamp;
