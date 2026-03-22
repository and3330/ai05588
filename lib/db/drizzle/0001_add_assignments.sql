CREATE TABLE "assignments" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"lesson_id" integer NOT NULL,
	"current_work" text DEFAULT '',
	"target_audience" text DEFAULT '',
	"pain_point" text DEFAULT '',
	"monetization" text DEFAULT '',
	"ai_skill_score" integer DEFAULT 0,
	"system_score" integer DEFAULT 0,
	"passive_income_score" integer DEFAULT 0,
	"status" text DEFAULT 'draft' NOT NULL,
	"submitted_at" timestamp,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "assignments_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE,
	CONSTRAINT "assignments_lesson_id_fkey" FOREIGN KEY ("lesson_id") REFERENCES "lessons"("id") ON DELETE CASCADE,
	CONSTRAINT "assignments_user_lesson_unique" UNIQUE ("user_id", "lesson_id")
);
