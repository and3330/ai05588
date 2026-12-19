-- Additive only: per-course choice between direct purchase and a SellCase seminar. No existing table changes.
BEGIN;
CREATE TABLE IF NOT EXISTS course_seminars (
  course_slug text PRIMARY KEY,
  mode text NOT NULL DEFAULT 'purchase',
  webinar_id text,
  title text,
  updated_by integer,
  updated_at timestamptz NOT NULL DEFAULT now()
);
COMMIT;
