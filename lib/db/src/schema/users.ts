import { pgTable, text, serial, timestamp, real, integer, boolean } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const usersTable = pgTable("users", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  role: text("role", { enum: ["student", "admin", "sub_admin"] }).notNull().default("student"),
  credits: real("credits").notNull().default(0),
  stripeCustomerId: text("stripe_customer_id"),
  referralCode: text("referral_code").unique(),
  referredBy: integer("referred_by"),
  referralBalance: integer("referral_balance").default(0),
  isActive: boolean("is_active").notNull().default(false),
  phone: text("phone"),
  lineUserId: text("line_user_id"),
  country: text("country"),
  courseTier: text("course_tier", { enum: ["none", "starter", "full"] }).notNull().default("none"),
  membershipExpiresAt: timestamp("membership_expires_at"),
  lifecycleStage: text("lifecycle_stage", {
    enum: ["prospect", "paid", "active", "completed", "refunded", "blacklist"],
  }).notNull().default("prospect"),
  resetToken: text("reset_token"),
  resetTokenExpiresAt: timestamp("reset_token_expires_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertUserSchema = createInsertSchema(usersTable).omit({
  id: true,
  createdAt: true,
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof usersTable.$inferSelect;
