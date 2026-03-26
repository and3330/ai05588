import { pgTable, text, serial, integer, timestamp, jsonb, real } from "drizzle-orm/pg-core";
import { usersTable } from "./users";

export const sharedAiToolsTable = pgTable("shared_ai_tools", {
  id: serial("id").primaryKey(),
  creatorId: integer("creator_id")
    .notNull()
    .references(() => usersTable.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  description: text("description").notNull(),
  systemPrompt: text("system_prompt").notNull(),
  fields: jsonb("fields").notNull().$type<Array<{ name: string; label: string; placeholder: string }>>(),
  pricePerUse: real("price_per_use").notNull().default(5),
  status: text("status", { enum: ["draft", "pending", "approved", "rejected"] }).notNull().default("draft"),
  rejectionReason: text("rejection_reason"),
  usageCount: integer("usage_count").notNull().default(0),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const sharedToolEarningsTable = pgTable("shared_tool_earnings", {
  id: serial("id").primaryKey(),
  toolId: integer("tool_id")
    .notNull()
    .references(() => sharedAiToolsTable.id, { onDelete: "cascade" }),
  userId: integer("user_id")
    .notNull()
    .references(() => usersTable.id, { onDelete: "cascade" }),
  creatorId: integer("creator_id")
    .notNull()
    .references(() => usersTable.id, { onDelete: "cascade" }),
  totalAmount: real("total_amount").notNull(),
  creatorShare: real("creator_share").notNull(),
  platformShare: real("platform_share").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export type SharedAiTool = typeof sharedAiToolsTable.$inferSelect;
export type SharedToolEarning = typeof sharedToolEarningsTable.$inferSelect;
