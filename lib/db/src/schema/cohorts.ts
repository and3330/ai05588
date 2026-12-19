import { pgTable, text, serial, integer, timestamp, jsonb, boolean, index, uniqueIndex, check } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { coursesTable } from "./courses";
import { usersTable } from "./users";
import { ordersTable } from "./orders";

export type CohortSession = { startsAt: string; endsAt: string };
export type CohortBookingSnapshot = {
  courseId: number;
  courseSlug: string;
  courseTitle: string;
  cohortName: string;
  location: string;
  deliveryMode?: "physical" | "live";
  sessions: CohortSession[];
  timezone: "Asia/Taipei";
  priceTwd: number;
  /** Absent on historical snapshots; never backfilled or repriced. */
  newStudentPriceTwd?: number;
  alumniPriceTwd?: number;
  isAlumni?: boolean;
  /** Absent on historical bookings; new reservations snapshot this explicitly. */
  includesPhysicalClass?: boolean;
  signupDeadline: string;
  version: number;
};

export const physicalCohortsTable = pgTable("physical_cohorts", {
  id: serial("id").primaryKey(),
  courseId: integer("course_id").notNull().references(() => coursesTable.id, { onDelete: "restrict" }),
  name: text("name").notNull(),
  location: text("location").notNull(),
  deliveryMode: text("delivery_mode", { enum: ["physical", "live"] }).notNull().default("physical"),
  priceTwd: integer("price_twd").notNull().default(10000),
  newStudentPriceTwd: integer("new_student_price_twd").notNull().default(10000),
  alumniPriceTwd: integer("alumni_price_twd").notNull().default(8000),
  capacity: integer("capacity").notNull(),
  signupDeadline: timestamp("signup_deadline", { withTimezone: true }).notNull(),
  status: text("status", { enum: ["draft", "open", "closed", "cancelled"] }).notNull().default("draft"),
  sessions: jsonb("sessions").$type<CohortSession[]>().notNull().default([]),
  notes: text("notes"),
  version: integer("version").notNull().default(1),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  courseIdx: index("physical_cohorts_course_idx").on(t.courseId, t.status),
}));

// One durable intent is also the booking. No payment endpoint creates a hold
// outside the cohort row lock. Historical snapshots never follow catalog edits.
export const cohortRegistrationsTable = pgTable("cohort_registrations", {
  id: text("id").primaryKey(),
  cohortId: integer("cohort_id").notNull().references(() => physicalCohortsTable.id, { onDelete: "restrict" }),
  userId: integer("user_id").notNull().references(() => usersTable.id, { onDelete: "restrict" }),
  mode: text("mode", { enum: ["existing", "bundle", "standalone"] }).notNull(),
  gateway: text("gateway", { enum: ["stripe", "ecpay", "newebpay", "airwallex", "pay4u", "admin"] }).notNull(),
  reference: text("reference").notNull(),
  providerId: text("provider_id"),
  providerPaymentId: text("provider_payment_id"),
  amountTwd: integer("amount_twd").notNull(),
  currency: text("currency").notNull().default("TWD"),
  status: text("status", { enum: ["held", "confirmed", "expired", "cancelled", "needs_review"] }).notNull().default("held"),
  paymentStatus: text("payment_status", { enum: ["pending", "paid", "failed"] }).notNull().default("pending"),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  snapshot: jsonb("snapshot").$type<CohortBookingSnapshot>().notNull(),
  courseGrantSnapshot: jsonb("course_grant_snapshot").$type<Record<string, unknown>>(),
  checkoutData: jsonb("checkout_data").$type<Record<string, unknown>>().notNull().default({}),
  planCode: text("plan_code"),
  orderId: integer("order_id").references(() => ordersTable.id, { onDelete: "restrict" }),
  name: text("name").notNull(),
  email: text("email").notNull(),
  phone: text("phone"),
  statusTokenHash: text("status_token_hash"),
  needsReview: boolean("needs_review").notNull().default(false),
  reviewReason: text("review_reason"),
  paidAt: timestamp("paid_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  modeCheck: check("cohort_registrations_mode_check", sql`${t.mode} IN ('existing', 'bundle', 'standalone')`),
  gatewayCheck: check("cohort_registrations_gateway_check", sql`${t.gateway} IN ('stripe','ecpay','newebpay','airwallex','pay4u','admin')`),
  amountCheck: check("cohort_registrations_amount_twd_check", sql`(${t.gateway} = 'admin' AND ${t.amountTwd} = 0) OR (${t.gateway} <> 'admin' AND ${t.amountTwd} > 0)`),
  referenceUnique: uniqueIndex("cohort_registrations_reference_uniq").on(t.gateway, t.reference),
  providerUnique: uniqueIndex("cohort_registrations_provider_uniq").on(t.gateway, t.providerId),
  cohortIdx: index("cohort_registrations_capacity_idx").on(t.cohortId, t.status, t.expiresAt),
  userIdx: index("cohort_registrations_user_idx").on(t.userId, t.createdAt),
}));

export type PhysicalCohort = typeof physicalCohortsTable.$inferSelect;
export type CohortRegistration = typeof cohortRegistrationsTable.$inferSelect;
// Class recordings shown only to learners with a confirmed seat in that cohort.
// Only the Vimeo link is stored; the video itself stays on Vimeo.
export const cohortReplaysTable = pgTable("cohort_replays", {
  id: serial("id").primaryKey(),
  cohortId: integer("cohort_id").notNull().references(() => physicalCohortsTable.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  vimeoUrl: text("vimeo_url").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
  isPublished: boolean("is_published").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  cohortIdx: index("cohort_replays_cohort_idx").on(t.cohortId, t.sortOrder),
}));

export type CohortReplay = typeof cohortReplaysTable.$inferSelect;
