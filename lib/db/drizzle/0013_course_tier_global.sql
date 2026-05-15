-- Course tier (Starter / Full / none) for the international /global funnel.
ALTER TABLE users ADD COLUMN IF NOT EXISTS course_tier TEXT NOT NULL DEFAULT 'none';
ALTER TABLE lessons ADD COLUMN IF NOT EXISTS tier_required TEXT NOT NULL DEFAULT 'full';
ALTER TABLE purchases ADD COLUMN IF NOT EXISTS tier TEXT;
ALTER TABLE purchases ADD COLUMN IF NOT EXISTS region TEXT DEFAULT 'tw';

-- Backfill existing paying customers to the Full tier so legacy users keep
-- access to all lessons and consultation features.
UPDATE users
   SET course_tier = 'full'
 WHERE course_tier = 'none'
   AND id IN (
     SELECT DISTINCT user_id FROM purchases WHERE status = 'completed'
   );

-- Lessons 1-12 are part of the Starter plan; advanced lessons stay Full-only.
UPDATE lessons SET tier_required = 'starter' WHERE lesson_number <= 12;
UPDATE lessons SET tier_required = 'full'    WHERE lesson_number >  12;

-- Backfill region/tier on historical purchase rows so admin reporting works.
UPDATE purchases SET region = 'tw'   WHERE region IS NULL;
UPDATE purchases SET tier   = 'full' WHERE tier   IS NULL AND status = 'completed';
