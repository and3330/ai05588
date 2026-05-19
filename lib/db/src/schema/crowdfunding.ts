import { pgTable, text, serial, integer, timestamp, boolean, real, jsonb } from "drizzle-orm/pg-core";

export const crowdfundingCampaignsTable = pgTable("crowdfunding_campaigns", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  subtitle: text("subtitle"),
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

export const crowdfundingPlansTable = pgTable("crowdfunding_plans", {
  id: serial("id").primaryKey(),
  campaignId: integer("campaign_id")
    .notNull()
    .references(() => crowdfundingCampaignsTable.id, { onDelete: "cascade" }),
  code: text("code").notNull().unique(),
  title: text("title").notNull(),
  description: text("description"),
  price: real("price").notNull(),
  originalPrice: real("original_price"),
  badge: text("badge"),
  features: jsonb("features").$type<string[]>().notNull().default([]),
  grantsCourseCodes: jsonb("grants_course_codes").$type<string[]>().notNull().default([]),
  sortOrder: integer("sort_order").notNull().default(0),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export type CrowdfundingCampaign = typeof crowdfundingCampaignsTable.$inferSelect;
export type CrowdfundingPlan = typeof crowdfundingPlansTable.$inferSelect;
