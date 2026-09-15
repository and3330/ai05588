import { pgTable, text, serial, integer, timestamp, real } from "drizzle-orm/pg-core";
import { usersTable } from "./users";

export const ordersTable = pgTable("orders", {
  id: serial("id").primaryKey(),
  userId: integer("user_id")
    .notNull()
    .references(() => usersTable.id, { onDelete: "cascade" }),
  orderNumber: text("order_number").notNull().unique(),
  productName: text("product_name").notNull(),
  amount: real("amount").notNull(),
  status: text("status", { enum: ["pending", "paid", "failed", "refunded"] }).notNull().default("pending"),
  paymentMethod: text("payment_method"),
  paymentGateway: text("payment_gateway").default("stripe"),
  // Additive commerce fields; old course/credit orders retain their old shape.
  orderKind: text("order_kind", { enum: ["credit", "course", "service", "course_with_addons"] }),
  // New service-commerce total in integer minor units. `amount` is retained
  // untouched because legacy orders use a mixture of major/minor conventions.
  amountMinor: integer("amount_minor"),
  currency: text("currency"),
  stripeCheckoutSessionId: text("stripe_checkout_session_id").unique(),
  airwallexPaymentIntentId: text("airwallex_payment_intent_id"),
  note: text("note"),
  planCode: text("plan_code"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
  invoiceSentAt: timestamp("invoice_sent_at"),
});

export type Order = typeof ordersTable.$inferSelect;
