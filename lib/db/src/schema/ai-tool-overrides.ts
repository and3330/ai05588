import { pgTable, text, boolean, timestamp } from "drizzle-orm/pg-core";

export const aiToolOverridesTable = pgTable("ai_tool_overrides", {
  toolId: text("tool_id").primaryKey(),
  enabled: boolean("enabled").notNull().default(true),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export type AiToolOverride = typeof aiToolOverridesTable.$inferSelect;
