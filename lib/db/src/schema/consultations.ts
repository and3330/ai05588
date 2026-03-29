import { pgTable, text, serial, integer, timestamp, real } from "drizzle-orm/pg-core";
import { usersTable } from "./users";

export const consultationBookingsTable = pgTable("consultation_bookings", {
  id: serial("id").primaryKey(),
  userId: integer("user_id")
    .notNull()
    .references(() => usersTable.id, { onDelete: "cascade" }),
  planType: text("plan_type", {
    enum: ["free_30min", "single_hour", "package_3h", "package_5h", "package_10h", "monthly_retainer"],
  }).notNull(),
  amount: real("amount").notNull().default(0),
  currency: text("currency").notNull().default("TWD"),
  status: text("status", {
    enum: ["pending", "paid", "confirmed", "completed", "cancelled"],
  }).notNull().default("pending"),
  stripeCheckoutSessionId: text("stripe_checkout_session_id"),
  airwallexPaymentIntentId: text("airwallex_payment_intent_id"),
  paymentGateway: text("payment_gateway").default("stripe"),
  note: text("note"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export type ConsultationBooking = typeof consultationBookingsTable.$inferSelect;
