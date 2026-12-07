-- Additive only: one new table for class recordings per cohort. No existing table changes.
BEGIN;
CREATE TABLE IF NOT EXISTS cohort_replays (
  id serial PRIMARY KEY,
  cohort_id integer NOT NULL REFERENCES physical_cohorts(id) ON DELETE CASCADE,
  title text NOT NULL,
  vimeo_url text NOT NULL,
  sort_order integer NOT NULL DEFAULT 0,
  is_published boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS cohort_replays_cohort_idx ON cohort_replays (cohort_id, sort_order);
COMMIT;
