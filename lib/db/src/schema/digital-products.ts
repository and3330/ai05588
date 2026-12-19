import { pgTable, text, serial, integer, timestamp, boolean, index, uniqueIndex } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { usersTable } from "./users";

/**
 * Digital products (e-books, skill packs): a product sold as a download.
 *
 * Deliberately separate from `courses` / `products` / `product_plans`: creating or buying
 * one never creates a course, a plan or an enrollment. Buyers get download rights only.
 */
export const DIGITAL_PRODUCT_LANGS = ["zh", "en"] as const;
export type DigitalProductLang = (typeof DIGITAL_PRODUCT_LANGS)[number];
export const DIGITAL_PRODUCT_STATUSES = ["draft", "active", "archived"] as const;
export type DigitalProductStatus = (typeof DIGITAL_PRODUCT_STATUSES)[number];
/** `duplicate`: money arrived for something the buyer already owns; needs a manual refund. */
export const DIGITAL_PURCHASE_STATUSES = ["pending", "paid", "refunded", "duplicate"] as const;
export type DigitalPurchaseStatus = (typeof DIGITAL_PURCHASE_STATUSES)[number];

export const digitalProductsTable = pgTable("digital_products", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  /** Optional name shown to buyers of the English edition. */
  nameEn: text("name_en"),
  /** Integer US cents. The only price the checkout trusts. */
  priceUsdCents: integer("price_usd_cents").notNull(),
  /** Optional independent TWD price, in whole dollars. */
  priceTwd: integer("price_twd"),
  currency: text("currency").notNull().default("USD"),
  status: text("status", { enum: DIGITAL_PRODUCT_STATUSES }).notNull().default("draft"),
  langZhEnabled: boolean("lang_zh_enabled").notNull().default(true),
  langEnEnabled: boolean("lang_en_enabled").notNull().default(false),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const digitalProductFilesTable = pgTable("digital_product_files", {
  id: serial("id").primaryKey(),
  productId: integer("product_id").notNull().references(() => digitalProductsTable.id, { onDelete: "cascade" }),
  lang: text("lang", { enum: DIGITAL_PRODUCT_LANGS }).notNull(),
  displayName: text("display_name").notNull(),
  /** Object name under PRIVATE_OBJECT_DIR (always `digital-products/<uuid>`). Never a public URL. */
  storagePath: text("storage_path").notNull().unique(),
  fileName: text("file_name").notNull(),
  sizeBytes: integer("size_bytes").notNull(),
  contentType: text("content_type").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, t => ({
  productLangIdx: index("digital_product_files_product_lang_idx").on(t.productId, t.lang, t.sortOrder),
}));

export const digitalProductEmailTemplatesTable = pgTable("digital_product_email_templates", {
  id: serial("id").primaryKey(),
  productId: integer("product_id").notNull().references(() => digitalProductsTable.id, { onDelete: "cascade" }),
  lang: text("lang", { enum: DIGITAL_PRODUCT_LANGS }).notNull(),
  subject: text("subject").notNull().default(""),
  /** Plain text with {{name}} {{product_name}} {{download_url}} {{order_id}}. */
  body: text("body").notNull().default(""),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, t => ({
  productLangUnique: uniqueIndex("digital_product_email_templates_product_lang_uniq").on(t.productId, t.lang),
}));

export const digitalPurchasesTable = pgTable("digital_purchases", {
  id: serial("id").primaryKey(),
  /** Public order number shown to the buyer; random, not guessable. */
  orderNo: text("order_no").notNull().unique(),
  /** Null until payment is confirmed: the account is bound (or created) only then. */
  userId: integer("user_id").references(() => usersTable.id, { onDelete: "restrict" }),
  productId: integer("product_id").notNull().references(() => digitalProductsTable.id, { onDelete: "restrict" }),
  lang: text("lang", { enum: DIGITAL_PRODUCT_LANGS }).notNull(),
  productName: text("product_name").notNull(),
  priceUsdCents: integer("price_usd_cents").notNull(),
  /** Immutable amount charged for a TWD order; USD orders leave this null. */
  priceTwd: integer("price_twd"),
  currency: text("currency").notNull().default("USD"),
  gateway: text("gateway", { enum: ["airwallex", "stripe", "ecpay", "newebpay"] }).notNull(),
  /** Provider payment id. Unique so a replayed callback always lands on the same row. */
  gatewayPaymentId: text("gateway_payment_id").unique(),
  status: text("status", { enum: DIGITAL_PURCHASE_STATUSES }).notNull().default("pending"),
  buyerName: text("buyer_name").notNull(),
  buyerEmail: text("buyer_email").notNull(),
  /** bcrypt hash kept only while pending, for buyers without an account. Cleared on payment. */
  buyerPasswordHash: text("buyer_password_hash"),
  /** True when the purchase was bound to an account that already existed (password untouched). */
  accountExisting: boolean("account_existing"),
  /** JSON string of the utm_* values present at checkout. */
  attribution: text("attribution"),
  paidAt: timestamp("paid_at", { withTimezone: true }),
  refundedAt: timestamp("refunded_at", { withTimezone: true }),
  /** Row in notification_emails. That table owns delivery state (queued / sent / failed). */
  emailNotificationId: text("email_notification_id"),
  emailQueuedAt: timestamp("email_queued_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, t => ({
  /** One paid copy of each language edition per account. */
  ownedUnique: uniqueIndex("digital_purchases_owned_uniq").on(t.userId, t.productId, t.lang).where(sql`status = 'paid'`),
  productIdx: index("digital_purchases_product_idx").on(t.productId, t.status),
  userIdx: index("digital_purchases_user_idx").on(t.userId),
}));

export const digitalDownloadLogsTable = pgTable("digital_download_logs", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  purchaseId: integer("purchase_id").references(() => digitalPurchasesTable.id, { onDelete: "set null" }),
  fileId: integer("file_id").references(() => digitalProductFilesTable.id, { onDelete: "set null" }),
  fileName: text("file_name").notNull(),
  ipAddress: text("ip_address"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, t => ({
  userIdx: index("digital_download_logs_user_idx").on(t.userId, t.createdAt),
}));

export type DigitalProduct = typeof digitalProductsTable.$inferSelect;
export type DigitalProductFile = typeof digitalProductFilesTable.$inferSelect;
export type DigitalProductEmailTemplate = typeof digitalProductEmailTemplatesTable.$inferSelect;
export type DigitalPurchase = typeof digitalPurchasesTable.$inferSelect;
