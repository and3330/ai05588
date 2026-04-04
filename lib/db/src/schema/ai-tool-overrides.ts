import { pgTable, text, boolean, timestamp, jsonb } from "drizzle-orm/pg-core";

export const aiToolOverridesTable = pgTable("ai_tool_overrides", {
  toolId: text("tool_id").primaryKey(),
  enabled: boolean("enabled").notNull().default(true),
  systemPrompt: text("system_prompt"),
  name: text("name"),
  description: text("description"),
  fields: jsonb("fields").$type<Array<{ name: string; label: string; placeholder: string }>>(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export type AiToolOverride = typeof aiToolOverridesTable.$inferSelect;
