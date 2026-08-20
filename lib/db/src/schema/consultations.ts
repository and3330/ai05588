import { pgTable, text, serial, integer, timestamp, real, index } from "drizzle-orm/pg-core";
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
  // New fields
  officialWebsiteUrl: text("official_website_url").notNull().default(""),
  confirmedStartAt: timestamp("confirmed_start_at", { withTimezone: true }),
  confirmedDurationMinutes: integer("confirmed_duration_minutes"),
  confirmedTimezone: text("confirmed_timezone"),
  meetingUrl: text("meeting_url"),
  confirmedByUserId: integer("confirmed_by_user_id").references(() => usersTable.id, { onDelete: "set null" }),
  confirmedAt: timestamp("confirmed_at", { withTimezone: true }),
  communicationStatus: text("communication_status", {
    enum: ["waiting_staff", "waiting_student", "scheduled", "closed"],
  }).notNull().default("waiting_staff"),
  lastStudentReadAt: timestamp("last_student_read_at", { withTimezone: true }),
  lastStaffReadAt: timestamp("last_staff_read_at", { withTimezone: true }),
  version: integer("version").notNull().default(1),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const consultationMessagesTable = pgTable(
  "consultation_messages",
  {
    id: serial("id").primaryKey(),
    bookingId: integer("booking_id")
      .notNull()
      .references(() => consultationBookingsTable.id, { onDelete: "cascade" }),
    senderUserId: integer("sender_user_id").references(() => usersTable.id, { onDelete: "set null" }),
    senderType: text("sender_type", {
      enum: ["student", "staff", "system"],
    }).notNull(),
    body: text("body").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("consultation_messages_booking_created_idx").on(t.bookingId, t.createdAt),
  ],
);

export type ConsultationBooking = typeof consultationBookingsTable.$inferSelect;
export type ConsultationMessage = typeof consultationMessagesTable.$inferSelect;
