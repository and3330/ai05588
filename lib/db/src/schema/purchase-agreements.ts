import { pgTable, serial, integer, text, timestamp } from "drizzle-orm/pg-core";
import { usersTable } from "./users";
import { ordersTable } from "./orders";

export const purchaseAgreementsTable = pgTable("purchase_agreements", {
  id: serial("id").primaryKey(),
  userId: integer("user_id")
    .notNull()
    .references(() => usersTable.id, { onDelete: "cascade" }),
  contractVersion: text("contract_version").notNull(),
  agreedAt: timestamp("agreed_at").defaultNow().notNull(),
  ipAddress: text("ip_address"),
  signatureData: text("signature_data"),
  stripeCheckoutSessionId: text("stripe_checkout_session_id").unique(),
  orderId: integer("order_id").references(() => ordersTable.id, { onDelete: "restrict" }).unique(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export type PurchaseAgreement = typeof purchaseAgreementsTable.$inferSelect;
