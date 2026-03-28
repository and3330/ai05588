import { pgTable, serial, integer, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import { usersTable } from "./users";

export const referralRewardsTable = pgTable("referral_rewards", {
  id: serial("id").primaryKey(),
  referrerId: integer("referrer_id").notNull().references(() => usersTable.id),
  refereeId: integer("referee_id").notNull().references(() => usersTable.id),
  referrerPoints: integer("referrer_points").notNull().default(20),
  refereePoints: integer("referee_points").notNull().default(10),
  createdAt: timestamp("created_at").defaultNow(),
});

export type ReferralReward = typeof referralRewardsTable.$inferSelect;

export const referralCommissionsTable = pgTable("referral_commissions", {
  id: serial("id").primaryKey(),
  referrerId: integer("referrer_id").notNull().references(() => usersTable.id),
  refereeId: integer("referee_id").notNull().references(() => usersTable.id),
  orderType: text("order_type").notNull(),
  orderId: integer("order_id"),
  orderAmount: integer("order_amount").notNull(),
  commissionAmount: integer("commission_amount").notNull(),
  description: text("description"),
  status: text("status").notNull().default("pending"),
  confirmedAt: timestamp("confirmed_at"),
  createdAt: timestamp("created_at").defaultNow(),
});

export type ReferralCommission = typeof referralCommissionsTable.$inferSelect;

export const referralWithdrawalsTable = pgTable("referral_withdrawals", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => usersTable.id),
  amount: integer("amount").notNull(),
  fee: integer("fee").notNull().default(30),
  bankName: text("bank_name"),
  bankAccount: text("bank_account"),
  status: text("status").notNull().default("pending"),
  adminNote: text("admin_note"),
  processedAt: timestamp("processed_at"),
  createdAt: timestamp("created_at").defaultNow(),
});

export type ReferralWithdrawal = typeof referralWithdrawalsTable.$inferSelect;

export const referralTrackingTable = pgTable("referral_tracking", {
  id: serial("id").primaryKey(),
  email: text("email").notNull(),
  referralCode: text("referral_code").notNull(),
  source: text("source").notNull().default("unknown"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => [
  uniqueIndex("referral_tracking_email_idx").on(table.email),
]);

export type ReferralTracking = typeof referralTrackingTable.$inferSelect;
