import { pgTable, text, serial, integer, timestamp, boolean, uniqueIndex, index, jsonb } from "drizzle-orm/pg-core";
import { usersTable } from "./users";
import { productPlansTable } from "./products";
import { ordersTable } from "./orders";

export const servicesTable = pgTable("services", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  description: text("description"),
  // Minor units. Course plans intentionally retain their legacy major-unit price.
  price: integer("price").notNull(),
  currency: text("currency").notNull(),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const productPlanServicesTable = pgTable(
  "product_plan_services",
  {
    id: serial("id").primaryKey(),
    productPlanId: integer("product_plan_id").notNull().references(() => productPlansTable.id, { onDelete: "cascade" }),
    serviceId: integer("service_id").notNull().references(() => servicesTable.id, { onDelete: "restrict" }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => ({
    planServiceUnique: uniqueIndex("product_plan_services_plan_service_uniq").on(t.productPlanId, t.serviceId),
  }),
);

export const orderLinesTable = pgTable(
  "order_lines",
  {
    id: serial("id").primaryKey(),
    orderId: integer("order_id").notNull().references(() => ordersTable.id, { onDelete: "restrict" }),
    lineType: text("line_type", { enum: ["course_plan", "service"] }).notNull(),
    productPlanId: integer("product_plan_id").references(() => productPlansTable.id, { onDelete: "set null" }),
    serviceId: integer("service_id").references(() => servicesTable.id, { onDelete: "set null" }),
    titleSnapshot: text("title_snapshot").notNull(),
    unitAmount: integer("unit_amount").notNull(),
    currency: text("currency").notNull(),
    quantity: integer("quantity").notNull().default(1),
    // Exact DB-plan access snapshot captured before Checkout opens.
    courseGrantSnapshot: jsonb("course_grant_snapshot").$type<Record<string, unknown>>(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => ({
    orderIdx: index("order_lines_order_idx").on(t.orderId),
  }),
);

export const servicePurchasesTable = pgTable(
  "service_purchases",
  {
    id: serial("id").primaryKey(),
    orderId: integer("order_id").notNull().references(() => ordersTable.id, { onDelete: "restrict" }),
    orderLineId: integer("order_line_id").notNull().references(() => orderLinesTable.id, { onDelete: "restrict" }),
    userId: integer("user_id").notNull().references(() => usersTable.id, { onDelete: "restrict" }),
    serviceId: integer("service_id").references(() => servicesTable.id, { onDelete: "set null" }),
    serviceNameSnapshot: text("service_name_snapshot").notNull(),
    status: text("status", { enum: ["paid", "in_progress", "fulfilled", "cancelled"] }).notNull().default("paid"),
    purchasedAt: timestamp("purchased_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (t) => ({
    orderLineUnique: uniqueIndex("service_purchases_order_line_uniq").on(t.orderLineId),
    userIdx: index("service_purchases_user_idx").on(t.userId, t.purchasedAt),
  }),
);

export type Service = typeof servicesTable.$inferSelect;
export type ServicePurchase = typeof servicePurchasesTable.$inferSelect;