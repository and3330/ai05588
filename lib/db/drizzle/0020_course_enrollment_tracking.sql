-- Task #43: course grant source tracking + enrollment events history.

ALTER TABLE course_enrollments
  ADD COLUMN IF NOT EXISTS grant_source text;
ALTER TABLE course_enrollments
  ADD COLUMN IF NOT EXISTS grant_reason text;
ALTER TABLE course_enrollments
  ADD COLUMN IF NOT EXISTS granted_by_actor_id integer REFERENCES users(id) ON DELETE SET NULL;

CREATE TABLE IF NOT EXISTS course_enrollment_events (
  id serial PRIMARY KEY,
  user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  course_id integer REFERENCES courses(id) ON DELETE SET NULL,
  course_slug text,
  event_type text NOT NULL,
  grant_source text,
  grant_reason text,
  tier text,
  actor_user_id integer REFERENCES users(id) ON DELETE SET NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamp NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS course_enrollment_events_user_idx
  ON course_enrollment_events(user_id, created_at);
CREATE INDEX IF NOT EXISTS course_enrollment_events_reason_idx
  ON course_enrollment_events(grant_reason);
