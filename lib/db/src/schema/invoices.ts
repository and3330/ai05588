import { pgTable, text, serial, integer, timestamp } from "drizzle-orm/pg-core";

export const invoicesTable = pgTable("invoices", {
  id: serial("id").primaryKey(),
  invoiceNo: text("invoice_no").notNull(),
  invoiceDate: text("invoice_date"),
  randomNumber: text("random_number"),
  buyerName: text("buyer_name"),
  buyerEmail: text("buyer_email"),
  buyerIdentifier: text("buyer_identifier"),
  itemName: text("item_name").notNull(),
  amount: integer("amount").notNull(),
  currency: text("currency").notNull().default("TWD"),
  source: text("source", { enum: ["ecpay", "manual"] }).notNull().default("manual"),
  purchaseId: integer("purchase_id"),
  note: text("note"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export type Invoice = typeof invoicesTable.$inferSelect;
