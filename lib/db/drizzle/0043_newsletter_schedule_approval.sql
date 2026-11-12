-- Rollback: ALTER TABLE public.newsletter_campaigns DROP COLUMN approved_at, DROP COLUMN approved_by, DROP COLUMN drafted_by, DROP COLUMN locked_until;
ALTER TABLE public.newsletter_campaigns
  ADD COLUMN IF NOT EXISTS approved_at timestamp,
  ADD COLUMN IF NOT EXISTS approved_by integer,
  ADD COLUMN IF NOT EXISTS drafted_by text,
  ADD COLUMN IF NOT EXISTS locked_until timestamp;
