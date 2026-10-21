-- Development-only schema change; managed production follows Publish schema diff.
-- Never invoke from application startup or deployment build.
BEGIN;
ALTER TABLE cohort_registrations DROP CONSTRAINT cohort_registrations_mode_check;
ALTER TABLE cohort_registrations ADD CONSTRAINT cohort_registrations_mode_check
  CHECK (mode IN ('existing', 'bundle', 'standalone'));
COMMIT;
