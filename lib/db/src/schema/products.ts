import { pgTable, text, serial, integer, timestamp, boolean, real, jsonb, index } from "drizzle-orm/pg-core";

export const productsTable = pgTable("products", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  subtitle: text("subtitle"),
  brandColor: text("brand_color"),
  targetCount: integer("target_count").notNull().default(100),
  baseCount: integer("base_count").notNull().default(0),
  deadline: timestamp("deadline").notNull(),
  originalPrice: real("original_price").notNull(),
  currency: text("currency").notNull().default("TWD"),
  productMatch: text("product_match"),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const productPlansTable = pgTable("product_plans", {
  id: serial("id").primaryKey(),
  productId: integer("product_id")
    .notNull()
    .references(() => productsTable.id, { onDelete: "cascade" }),
  code: text("code").notNull().unique(),
  title: text("title").notNull(),
  description: text("description"),
  price: real("price").notNull(),
  originalPrice: real("original_price"),
  badge: text("badge"),
  features: jsonb("features").$type<string[]>().notNull().default([]),
  grantsCourseCodes: jsonb("grants_course_codes").$type<string[]>().notNull().default([]),
  includesPhysicalClass: boolean("includes_physical_class").notNull().default(false),
  seatDeliveryMode: text("seat_delivery_mode", { enum: ["physical", "live"] }),
  alumniPriceTwd: integer("alumni_price_twd"),
  allowPhysicalAddon: boolean("allow_physical_addon").notNull().default(true),
  /** How many people one purchase covers (e.g. 3 for 三人同行). The buyer names the others at checkout. */
  partySize: integer("party_size").notNull().default(1),
  welcomeEmailTemplateCode: text("welcome_email_template_code"),
  sortOrder: integer("sort_order").notNull().default(0),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const salesPagesTable = pgTable(
  "sales_pages",
  {
    id: serial("id").primaryKey(),
    path: text("path").notNull().unique(),
    label: text("label").notNull(),
    productId: integer("product_id").references(() => productsTable.id, { onDelete: "set null" }),
    defaultPlanCode: text("default_plan_code"),
    matchPlanCodes: text("match_plan_codes"),
    notes: text("notes"),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (t) => ({
    pathIdx: index("sales_pages_path_idx").on(t.path),
  }),
);

export type Product = typeof productsTable.$inferSelect;
export type ProductPlan = typeof productPlansTable.$inferSelect;
export type SalesPage = typeof salesPagesTable.$inferSelect;
