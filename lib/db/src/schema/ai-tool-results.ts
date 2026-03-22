import { pgTable, text, serial, integer, timestamp, jsonb } from "drizzle-orm/pg-core";
import { usersTable } from "./users";

export const aiToolResultsTable = pgTable("ai_tool_results", {
  id: serial("id").primaryKey(),
  userId: integer("user_id")
    .notNull()
    .references(() => usersTable.id, { onDelete: "cascade" }),
  toolId: text("tool_id").notNull(),
  inputs: jsonb("inputs").notNull(),
  result: text("result").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export type AiToolResult = typeof aiToolResultsTable.$inferSelect;
