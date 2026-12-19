-- Additive only: ad attribution captured when a SellCase registration handoff is verified
-- (AI 超級員工 / AI 創業家 / course seminars). Every column is nullable; existing rows stay as they are.
-- Values are cleaned by the API before they are written (≤255 chars, safe characters, no email/phone).
-- Not applied automatically. Run only after explicit authorization.
BEGIN;
ALTER TABLE sellcase_handoffs
  ADD COLUMN IF NOT EXISTS utm_source varchar(255),
  ADD COLUMN IF NOT EXISTS utm_medium varchar(255),
  ADD COLUMN IF NOT EXISTS utm_campaign varchar(255),
  ADD COLUMN IF NOT EXISTS utm_content varchar(255),
  ADD COLUMN IF NOT EXISTS utm_term varchar(255),
  ADD COLUMN IF NOT EXISTS fbclid varchar(255),
  ADD COLUMN IF NOT EXISTS fbc varchar(255),
  ADD COLUMN IF NOT EXISTS fbp varchar(255);
COMMIT;
-- Rollback (only after explicit authorization):
-- ALTER TABLE sellcase_handoffs DROP COLUMN IF EXISTS utm_source, DROP COLUMN IF EXISTS utm_medium,
--   DROP COLUMN IF EXISTS utm_campaign, DROP COLUMN IF EXISTS utm_content, DROP COLUMN IF EXISTS utm_term,
--   DROP COLUMN IF EXISTS fbclid, DROP COLUMN IF EXISTS fbc, DROP COLUMN IF EXISTS fbp;
