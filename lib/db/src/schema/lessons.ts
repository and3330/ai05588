import { pgTable, text, serial, integer, timestamp, boolean } from "drizzle-orm/pg-core";

export const lessonsTable = pgTable("lessons", {
  id: serial("id").primaryKey(),
  courseId: integer("course_id"),
  slug: text("slug").notNull().unique(),
  lessonNumber: integer("lesson_number").notNull(),
  title: text("title").notNull(),
  summary: text("summary").notNull(),
  duration: text("duration").notNull(),
  unlocked: boolean("unlocked").notNull().default(false),
  requireAssignment: boolean("require_assignment").notNull().default(false),
  tierRequired: text("tier_required", { enum: ["starter", "full"] }).notNull().default("full"),
  aiToolId: text("ai_tool_id"),
  releaseDate: timestamp("release_date"),
  vimeoUrl: text("vimeo_url"),
  googleSlidesUrl: text("google_slides_url"),
  gammaUrl: text("gamma_url"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const lessonContentsTable = pgTable("lesson_contents", {
  id: serial("id").primaryKey(),
  lessonId: integer("lesson_id")
    .notNull()
    .references(() => lessonsTable.id, { onDelete: "cascade" }),
  type: text("type", { enum: ["subtitle", "keypoint", "image"] }).notNull(),
  orderIndex: integer("order_index").notNull(),
  title: text("title").notNull(),
  body: text("body").notNull(),
  icon: text("icon"),
});

export const lessonSlidesTable = pgTable("lesson_slides", {
  id: serial("id").primaryKey(),
  lessonId: integer("lesson_id")
    .notNull()
    .references(() => lessonsTable.id, { onDelete: "cascade" }),
  orderIndex: integer("order_index").notNull().default(0),
  imageUrl: text("image_url").notNull(),
  caption: text("caption"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export type Lesson = typeof lessonsTable.$inferSelect;
export type LessonContent = typeof lessonContentsTable.$inferSelect;
export type LessonSlide = typeof lessonSlidesTable.$inferSelect;
