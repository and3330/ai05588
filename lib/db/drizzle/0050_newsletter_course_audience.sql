-- Additive only: a campaign can target the students of chosen courses instead of subscriber tags.
BEGIN;
ALTER TABLE newsletter_campaigns ADD COLUMN IF NOT EXISTS target_course_ids integer[] DEFAULT '{}';
COMMIT;
