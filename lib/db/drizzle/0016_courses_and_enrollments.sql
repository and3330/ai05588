-- Multi-course support: courses, course_enrollments, lessons.course_id, plans.grants_course_codes

CREATE TABLE IF NOT EXISTS "courses" (
  "id" serial PRIMARY KEY NOT NULL,
  "slug" text NOT NULL UNIQUE,
  "title" text NOT NULL,
  "subtitle" text,
  "description" text,
  "cover_image_url" text,
  "landing_url" text,
  "coming_soon" boolean DEFAULT false NOT NULL,
  "coming_soon_message" text,
  "sort_order" integer DEFAULT 0 NOT NULL,
  "is_active" boolean DEFAULT true NOT NULL,
  "created_at" timestamp DEFAULT now() NOT NULL,
  "updated_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "course_enrollments" (
  "id" serial PRIMARY KEY NOT NULL,
  "user_id" integer NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "course_id" integer NOT NULL REFERENCES "courses"("id") ON DELETE CASCADE,
  "tier" text DEFAULT 'full' NOT NULL,
  "source" text,
  "created_at" timestamp DEFAULT now() NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS "course_enrollments_user_course_uniq"
  ON "course_enrollments" ("user_id", "course_id");

ALTER TABLE "lessons" ADD COLUMN IF NOT EXISTS "course_id" integer;

ALTER TABLE "crowdfunding_plans"
  ADD COLUMN IF NOT EXISTS "grants_course_codes" jsonb DEFAULT '[]'::jsonb NOT NULL;

-- Seed the two canonical courses. Existing 17 lessons are "創業家 Vibecoding".
-- AI 影音實戰 is an empty shell that admin will populate later.
INSERT INTO "courses" (slug, title, subtitle, description, coming_soon, coming_soon_message, sort_order, is_active)
VALUES
  ('vibecoding',
   'AI 創業家 Vibecoding',
   '用自然語言 + AI 工具打造你的第一個賺錢系統',
   '完整的 AI 創業實戰課程，從零到一帶你打造可變現的 AI 產品。',
   false, NULL, 1, true),
  ('ai-video',
   'AI 影音實戰',
   '從零打造高質感商業影片',
   '10 堂完整直播+錄播課程，學會用 AI 工具產出商業等級的影音作品。',
   true,
   '課程內容準備中，預計於 2026 年 7 月上線。已購買的學員將自動獲得觀看權限。',
   2, true)
ON CONFLICT (slug) DO NOTHING;

-- Backfill: all existing lessons belong to the vibecoding course.
UPDATE "lessons"
SET "course_id" = (SELECT id FROM "courses" WHERE slug = 'vibecoding')
WHERE "course_id" IS NULL;

-- Backfill enrollments: every user who currently has access (course_tier in
-- 'starter' or 'full') is a 創業家 student → enroll them in vibecoding.
INSERT INTO "course_enrollments" (user_id, course_id, tier, source)
SELECT u.id,
       (SELECT id FROM "courses" WHERE slug = 'vibecoding'),
       u.course_tier,
       'backfill_0016'
FROM "users" u
WHERE u.course_tier IN ('starter', 'full')
ON CONFLICT (user_id, course_id) DO NOTHING;

-- Drop the legacy lesson_number unique constraint so multiple courses can
-- each have their own lesson #1, #2, ... (uniqueness now scoped per course
-- via application logic / future composite index).
ALTER TABLE "lessons" DROP CONSTRAINT IF EXISTS "lessons_lesson_number_unique";

CREATE UNIQUE INDEX IF NOT EXISTS "lessons_course_lesson_number_uniq"
  ON "lessons" ("course_id", "lesson_number");
