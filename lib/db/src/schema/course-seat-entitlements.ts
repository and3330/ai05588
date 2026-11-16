import { pgTable, text, integer, timestamp, uniqueIndex, index } from "drizzle-orm/pg-core";
import { usersTable } from "./users";
import { coursesTable } from "./courses";
import { courseBundlesTable } from "./course-bundles";
import { cohortRegistrationsTable } from "./cohorts";

/** One paid, delivery-bound seat. It holds no cohort capacity until redeemed. */
export const courseSeatEntitlementsTable = pgTable("course_seat_entitlements", {
  id: text("id").primaryKey(),
  bundleId: text("bundle_id").references(() => courseBundlesTable.id, { onDelete: "restrict" }),
  source: text("source", { enum: ["purchase", "admin", "upsell"] }).notNull().default("purchase"),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
  issuedByActorId: integer("issued_by_actor_id").references(() => usersTable.id, { onDelete: "restrict" }),
  reason: text("reason"),
  requestKey: text("request_key"),
  planCode: text("plan_code").notNull(),
  userId: integer("user_id").notNull().references(() => usersTable.id, { onDelete: "restrict" }),
  courseId: integer("course_id").notNull().references(() => coursesTable.id, { onDelete: "restrict" }),
  courseSlug: text("course_slug").notNull(),
  courseTitle: text("course_title").notNull(),
  deliveryMode: text("delivery_mode", { enum: ["physical", "live", "any"] }).notNull(),
  registrationId: text("registration_id").references(() => cohortRegistrationsTable.id, { onDelete: "restrict" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  redeemedAt: timestamp("redeemed_at", { withTimezone: true }),
  revokedAt: timestamp("revoked_at", { withTimezone: true }),
  revokedByActorId: integer("revoked_by_actor_id").references(() => usersTable.id, { onDelete: "restrict" }),
  revokeReason: text("revoke_reason"),
}, t => ({
  // One seat per person per plan of an order; a party plan gives the buyer and each companion one.
  purchaseUnique: uniqueIndex("course_seat_purchase_uniq").on(t.bundleId, t.planCode, t.userId),
  registrationUnique: uniqueIndex("course_seat_registration_uniq").on(t.registrationId),
  userIdx: index("course_seat_user_idx").on(t.userId),
  requestUnique: uniqueIndex("course_seat_request_uniq").on(t.issuedByActorId, t.requestKey),
}));
