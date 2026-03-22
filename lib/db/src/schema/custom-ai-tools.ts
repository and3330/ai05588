import { pgTable, text, serial, integer, timestamp, jsonb, boolean } from "drizzle-orm/pg-core";

export const customAiToolsTable = pgTable("custom_ai_tools", {
  id: serial("id").primaryKey(),
  toolId: text("tool_id").notNull().unique(),
  name: text("name").notNull(),
  description: text("description").notNull(),
  systemPrompt: text("system_prompt").notNull(),
  fields: jsonb("fields").notNull().$type<Array<{ name: string; label: string; placeholder: string }>>(),
  lessonNumber: integer("lesson_number"),
  enabled: boolean("enabled").notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export type CustomAiTool = typeof customAiToolsTable.$inferSelect;
