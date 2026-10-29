-- Preserve current behavior; only explicit admin opt-out stops NEW upsells.
ALTER TABLE courses ADD COLUMN IF NOT EXISTS cross_course_upsell_enabled boolean NOT NULL DEFAULT true;
