import { pgTable, text, serial, integer, timestamp, boolean } from "drizzle-orm/pg-core";

export const lessonsTable = pgTable("lessons", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  lessonNumber: integer("lesson_number").notNull().unique(),
  title: text("title").notNull(),
  summary: text("summary").notNull(),
  duration: text("duration").notNull(),
  unlocked: boolean("unlocked").notNull().default(false),
  vimeoUrl: text("vimeo_url"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const lessonContentsTable = pgTable("lesson_contents", {
  id: serial("id").primaryKey(),
  lessonId: integer("lesson_id")
    .notNull()
    .references(() => lessonsTable.id, { onDelete: "cascade" }),
  type: text("type", { enum: ["subtitle", "keypoint"] }).notNull(),
  orderIndex: integer("order_index").notNull(),
  title: text("title").notNull(),
  body: text("body").notNull(),
  icon: text("icon"),
});

export type Lesson = typeof lessonsTable.$inferSelect;
export type LessonContent = typeof lessonContentsTable.$inferSelect;
