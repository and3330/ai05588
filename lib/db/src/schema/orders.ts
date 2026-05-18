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
  airwallexPaymentIntentId: text("airwallex_payment_intent_id"),
  note: text("note"),
  crowdfundingPlanCode: text("crowdfunding_plan_code"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
  invoiceSentAt: timestamp("invoice_sent_at"),
});

export type Order = typeof ordersTable.$inferSelect;
