import { pgTable, text, integer, timestamp } from "drizzle-orm/pg-core";

/**
 * How a course's public sales page takes sign-ups: "purchase" (buy buttons) or "seminar"
 * (a SellCase live room, one per course). A course with no row is "purchase".
 */
export const courseSeminarsTable = pgTable("course_seminars", {
  courseSlug: text("course_slug").primaryKey(),
  mode: text("mode").notNull().default("purchase"),
  webinarId: text("webinar_id"),
  title: text("title"),
  updatedBy: integer("updated_by"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
export type CourseSeminar = typeof courseSeminarsTable.$inferSelect;
