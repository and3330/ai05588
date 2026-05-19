-- Multi-course support fix: lesson slug and lesson_number should be unique
-- per course, not globally. Without this, the second course cannot have a
-- "lesson-1" or 第 1 堂.

ALTER TABLE "lessons" DROP CONSTRAINT IF EXISTS "lessons_lesson_number_key";
ALTER TABLE "lessons" DROP CONSTRAINT IF EXISTS "lessons_slug_key";

CREATE UNIQUE INDEX IF NOT EXISTS "lessons_course_lesson_number_uniq"
  ON "lessons" ("course_id", "lesson_number");

CREATE UNIQUE INDEX IF NOT EXISTS "lessons_course_slug_uniq"
  ON "lessons" ("course_id", "slug");
