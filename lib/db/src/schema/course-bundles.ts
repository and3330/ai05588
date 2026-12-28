import { pgTable, text, integer, timestamp, jsonb, boolean, uniqueIndex, index } from "drizzle-orm/pg-core";
import { usersTable } from "./users";
import { ordersTable } from "./orders";
import type { CohortBookingSnapshot } from "./cohorts";

export type CourseBundleItem = {
  planId: number; planCode: string; planTitle: string; courseSlug: string; courseTitle: string;
  onlineAmountTwd: number; physicalAmountTwd: number; addonAmountTwd: number;
  includesPhysicalClass: boolean; cohortId: number | null; cohort: CohortBookingSnapshot | null;
  registrationId: string | null; grant: Record<string, unknown>;
  seatDeliveryMode?: "physical" | "live" | "any";
  /** New checkouts only. Absent keeps previously purchased seat validity unchanged. */
  seatValidityMonths?: 12;
  isAlumni?: boolean;
  contentAccessKind?: "recordings" | "monthly_live";
  contentValidityMonths?: number;
  addons: { id: number; name: string; amountMinor: number; currency: string }[];
  /** Party plans only: how many people the price covers, and the others the buyer named. */
  partySize?: number;
  companions?: { name: string; email: string }[];
};
/** Who a party order covered besides the buyer, written when the payment is fulfilled. */
export type PartyMember = { name: string; email: string; userId: number; created: boolean; planCode: string; invitedAt?: string | null };
export const courseBundlesTable = pgTable("course_bundles", {
  id: text("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => usersTable.id, { onDelete: "restrict" }),
  orderId: integer("order_id").notNull().references(() => ordersTable.id, { onDelete: "restrict" }),
  gateway: text("gateway", { enum: ["stripe", "ecpay", "newebpay", "airwallex", "pay4u"] }).notNull(),
  reference: text("reference").notNull(),
  providerId: text("provider_id"),
  providerPaymentId: text("provider_payment_id"),
  amountTwd: integer("amount_twd").notNull(),
  discountTwd: integer("discount_twd").notNull().default(0),
  currency: text("currency").notNull().default("TWD"),
  items: jsonb("items").$type<CourseBundleItem[]>().notNull(),
  requestKey: text("request_key").notNull(),
  status: text("status", { enum: ["held", "confirmed", "expired", "cancelled", "needs_review"] }).notNull().default("held"),
  paymentStatus: text("payment_status", { enum: ["pending", "paid", "failed"] }).notNull().default("pending"),
  checkoutData: jsonb("checkout_data").$type<Record<string, unknown>>().notNull().default({}),
  name: text("name").notNull(), email: text("email").notNull(), phone: text("phone"),
  statusTokenHash: text("status_token_hash"),
  needsReview: boolean("needs_review").notNull().default(false),
  reviewReason: text("review_reason"),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  paidAt: timestamp("paid_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, t => ({
  referenceUnique: uniqueIndex("course_bundles_reference_uniq").on(t.gateway, t.reference),
  providerUnique: uniqueIndex("course_bundles_provider_uniq").on(t.gateway, t.providerId),
  userIdx: index("course_bundles_user_idx").on(t.userId, t.createdAt),
}));
export const commerceSettingsTable = pgTable("commerce_settings", {
  key: text("key").primaryKey(),
  value: jsonb("value").$type<{ enabled: boolean; discountTwd: number }>().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});