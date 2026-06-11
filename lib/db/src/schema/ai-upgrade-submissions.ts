import { pgTable, text, serial, integer, timestamp, jsonb, index } from "drizzle-orm/pg-core";
import { usersTable } from "./users";

export const aiUpgradeSubmissionsTable = pgTable(
  "ai_upgrade_submissions",
  {
    id: serial("id").primaryKey(),
    industry: text("industry").notNull(),
    result: jsonb("result").notNull(),
    userId: integer("user_id").references(() => usersTable.id, { onDelete: "set null" }),
    ipAddress: text("ip_address"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => ({
    createdAtIdx: index("ai_upgrade_submissions_created_at_idx").on(table.createdAt),
  }),
);

export type AiUpgradeSubmission = typeof aiUpgradeSubmissionsTable.$inferSelect;
