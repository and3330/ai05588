import { pgTable, text, serial, integer, timestamp, boolean } from "drizzle-orm/pg-core";
import { usersTable } from "./users";

export const purchasesTable = pgTable("purchases", {
  id: serial("id").primaryKey(),
  userId: integer("user_id")
    .notNull()
    .references(() => usersTable.id, { onDelete: "cascade" }),
  stripeCheckoutSessionId: text("stripe_checkout_session_id").unique(),
  stripePaymentIntentId: text("stripe_payment_intent_id"),
  airwallexPaymentIntentId: text("airwallex_payment_intent_id"),
  gatewayTradeNo: text("gateway_trade_no"),
  paymentGateway: text("payment_gateway").default("stripe"),
  paymentChannel: text("payment_channel"),
  channelFeeRate: text("channel_fee_rate"),
  channelFeeAmount: integer("channel_fee_amount").default(0),
  invoiceRequired: boolean("invoice_required").default(false),
  taxAmount: integer("tax_amount").default(0),
  netAmount: integer("net_amount").default(0),
  productName: text("product_name").notNull(),
  amount: integer("amount").notNull(),
  currency: text("currency").notNull().default("usd"),
  status: text("status", { enum: ["pending", "completed", "failed", "refunded"] })
    .notNull()
    .default("pending"),
  tier: text("tier", { enum: ["starter", "full", "upgrade"] }),
  region: text("region", { enum: ["tw", "global"] }).default("tw"),
  ecpayInvoiceNo: text("ecpay_invoice_no"),
  ecpayInvoiceDate: text("ecpay_invoice_date"),
  ecpayInvoiceRandomNumber: text("ecpay_invoice_random_number"),
  ecpayInvoicedAt: timestamp("ecpay_invoiced_at"),
  customerIdentifier: text("customer_identifier"),
  planCode: text("plan_code"),
  source: text("source"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
  invoiceSentAt: timestamp("invoice_sent_at"),
});

export type Purchase = typeof purchasesTable.$inferSelect;
