import { pgTable, text, serial, integer, timestamp, boolean, uniqueIndex, jsonb, index, real } from "drizzle-orm/pg-core";
import { usersTable } from "./users";

export const COURSE_GRANT_SOURCES = [
  "stripe",
  "ecpay",
  "airwallex",
  "pay4u",
  "admin_manual",
  "seminar_walkin",
  "system_backfill",
  "import",
  "free_upsell",
] as const;
export type CourseGrantSource = (typeof COURSE_GRANT_SOURCES)[number];

export const COURSE_ENROLLMENT_EVENT_TYPES = ["grant", "revoke"] as const;
export type CourseEnrollmentEventType = (typeof COURSE_ENROLLMENT_EVENT_TYPES)[number];

export const coursesTable = pgTable("courses", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  subtitle: text("subtitle"),
  description: text("description"),
  coverImageUrl: text("cover_image_url"),
  landingUrl: text("landing_url"),
  comingSoon: boolean("coming_soon").notNull().default(false),
  comingSoonMessage: text("coming_soon_message"),
  sortOrder: integer("sort_order").notNull().default(0),
  isActive: boolean("is_active").notNull().default(true),
  upsellPriceUsd: real("upsell_price_usd"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const courseEnrollmentsTable = pgTable(
  "course_enrollments",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "cascade" }),
    courseId: integer("course_id")
      .notNull()
      .references(() => coursesTable.id, { onDelete: "cascade" }),
    tier: text("tier", { enum: ["starter", "full"] }).notNull().default("full"),
    source: text("source"),
    grantSource: text("grant_source", { enum: COURSE_GRANT_SOURCES }),
    grantReason: text("grant_reason"),
    grantedByActorId: integer("granted_by_actor_id").references(() => usersTable.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => ({
    userCourseUnique: uniqueIndex("course_enrollments_user_course_uniq").on(t.userId, t.courseId),
  }),
);

export const courseEnrollmentEventsTable = pgTable(
  "course_enrollment_events",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "cascade" }),
    courseId: integer("course_id").references(() => coursesTable.id, { onDelete: "set null" }),
    courseSlug: text("course_slug"),
    eventType: text("event_type", { enum: COURSE_ENROLLMENT_EVENT_TYPES }).notNull(),
    grantSource: text("grant_source", { enum: COURSE_GRANT_SOURCES }),
    grantReason: text("grant_reason"),
    tier: text("tier"),
    actorUserId: integer("actor_user_id").references(() => usersTable.id, { onDelete: "set null" }),
    payload: jsonb("payload").$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => ({
    userIdx: index("course_enrollment_events_user_idx").on(t.userId, t.createdAt),
    reasonIdx: index("course_enrollment_events_reason_idx").on(t.grantReason),
  }),
);

export type Course = typeof coursesTable.$inferSelect;
export type CourseEnrollment = typeof courseEnrollmentsTable.$inferSelect;
export type CourseEnrollmentEvent = typeof courseEnrollmentEventsTable.$inferSelect;
