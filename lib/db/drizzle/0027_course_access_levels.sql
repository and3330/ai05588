-- Additive, opt-in course-scoped access levels.  No existing enrollment,
-- lesson, user tier, progress, or product plan is changed by this migration.

ALTER TABLE course_enrollments
  ADD COLUMN IF NOT EXISTS access_mode text NOT NULL DEFAULT 'legacy';

CREATE TABLE IF NOT EXISTS course_access_levels (
  id serial PRIMARY KEY,
  course_id integer NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  code text NOT NULL,
  title text NOT NULL,
  description text,
  lesson_ids jsonb NOT NULL DEFAULT '[]'::jsonb,
  is_active boolean NOT NULL DEFAULT true,
  archived_at timestamp,
  created_at timestamp NOT NULL DEFAULT now(),
  updated_at timestamp NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS course_access_levels_course_code_uniq
  ON course_access_levels(course_id, code);
CREATE INDEX IF NOT EXISTS course_access_levels_course_idx
  ON course_access_levels(course_id);

CREATE TABLE IF NOT EXISTS product_plan_course_access_levels (
  id serial PRIMARY KEY,
  product_plan_id integer NOT NULL REFERENCES product_plans(id) ON DELETE CASCADE,
  course_id integer NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  access_level_id integer NOT NULL REFERENCES course_access_levels(id) ON DELETE RESTRICT,
  created_at timestamp NOT NULL DEFAULT now(),
  updated_at timestamp NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS product_plan_course_access_levels_plan_course_uniq
  ON product_plan_course_access_levels(product_plan_id, course_id);

CREATE TABLE IF NOT EXISTS course_access_entitlements (
  id serial PRIMARY KEY,
  user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  course_id integer NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  access_level_id integer REFERENCES course_access_levels(id) ON DELETE SET NULL,
  level_code text NOT NULL,
  level_title text NOT NULL,
  lesson_ids jsonb NOT NULL DEFAULT '[]'::jsonb,
  plan_code text NOT NULL,
  source_key text NOT NULL,
  created_at timestamp NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS course_access_entitlements_replay_uniq
  ON course_access_entitlements(user_id, course_id, source_key);
CREATE INDEX IF NOT EXISTS course_access_entitlements_user_course_idx
  ON course_access_entitlements(user_id, course_id);