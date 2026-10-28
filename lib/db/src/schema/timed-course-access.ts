import { pgTable, text, integer, timestamp, jsonb, uniqueIndex, index } from "drizzle-orm/pg-core";
import { usersTable } from "./users";
import { coursesTable } from "./courses";

export type StaffContentConfig = {
  staffAccessLevelId: number | null;
  entrepreneurAccessLevelId: number | null;
  monthlyLiveEnabled: boolean;
};
export const staffContentSettingsTable = pgTable("staff_content_settings", {
  key: text("key").primaryKey(),
  value: jsonb("value").$type<StaffContentConfig>().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
/** Additional rights, never a replacement for independently-owned permanent access. */
export const timedCourseAccessTable = pgTable("timed_course_access", {
  id: text("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => usersTable.id, { onDelete: "restrict" }),
  courseId: integer("course_id").notNull().references(() => coursesTable.id, { onDelete: "restrict" }),
  kind: text("kind", { enum: ["recordings", "monthly_live"] }).notNull(),
  lessonIds: jsonb("lesson_ids").$type<number[] | null>(),
  sourceKey: text("source_key").notNull(),
  planCode: text("plan_code").notNull(),
  startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, t => ({
  sourceUnique: uniqueIndex("timed_course_access_source_uniq").on(t.userId, t.courseId, t.sourceKey),
  userIdx: index("timed_course_access_user_idx").on(t.userId, t.expiresAt),
}));
