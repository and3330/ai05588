import { pgTable, serial, text, integer, boolean, timestamp, uniqueIndex, jsonb } from "drizzle-orm/pg-core";

export const partnerCodesTable = pgTable("partner_codes", {
  id: serial("id").primaryKey(),
  code: text("code").notNull(),
  partnerName: text("partner_name"),
  discountType: text("discount_type").notNull().default("fixed"),
  discountValue: integer("discount_value").notNull(),
  active: boolean("active").notNull().default(true),
  maxUses: integer("max_uses"),
  usedCount: integer("used_count").notNull().default(0),
  startsAt: timestamp("starts_at"),
  expiresAt: timestamp("expires_at"),
  applicableAmount: integer("applicable_amount"),
  applicablePlanCodes: jsonb("applicable_plan_codes").$type<string[]>(),
  note: text("note"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (t) => [uniqueIndex("partner_codes_code_idx").on(t.code)]);

export type PartnerCode = typeof partnerCodesTable.$inferSelect;
