import { pgTable, text, serial, integer, timestamp, real } from "drizzle-orm/pg-core";
import { ordersTable } from "./orders";
import { purchasesTable } from "./purchases";

export const expensesTable = pgTable("expenses", {
  id: serial("id").primaryKey(),
  category: text("category", {
    enum: ["ad_spend", "tool_cost", "service_fee", "salary", "other"],
  }).notNull(),
  description: text("description").notNull(),
  amount: real("amount").notNull(),
  currency: text("currency").notNull().default("TWD"),
  date: timestamp("date").notNull(),
  note: text("note"),
  projectCode: text("project_code"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const incomeRecordsTable = pgTable("income_records", {
  id: serial("id").primaryKey(),
  category: text("category", {
    enum: ["course_sale", "credit_topup", "other"],
  }).notNull(),
  description: text("description").notNull(),
  amount: real("amount").notNull(),
  currency: text("currency").notNull().default("TWD"),
  feeRate: real("fee_rate").default(0),
  orderId: integer("order_id").references(() => ordersTable.id, { onDelete: "set null" }),
  purchaseId: integer("purchase_id").references(() => purchasesTable.id, { onDelete: "set null" }),
  date: timestamp("date").notNull(),
  note: text("note"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export type Expense = typeof expensesTable.$inferSelect;
export type IncomeRecord = typeof incomeRecordsTable.$inferSelect;
