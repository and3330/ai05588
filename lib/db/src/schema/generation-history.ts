import { pgTable, text, serial, integer, timestamp, real, jsonb } from "drizzle-orm/pg-core";
import { usersTable } from "./users";

export const generationHistoryTable = pgTable("generation_history", {
  id: serial("id").primaryKey(),
  userId: integer("user_id")
    .notNull()
    .references(() => usersTable.id, { onDelete: "cascade" }),
  toolType: text("tool_type", {
    enum: [
      "text-to-image",
      "text-to-multi-image",
      "ref-image-to-image",
      "image-expand-multi",
      "multi-image-fusion",
      "text-image-to-video",
    ],
  }).notNull(),
  prompt: text("prompt").notNull(),
  params: jsonb("params"),
  status: text("status", { enum: ["pending", "processing", "completed", "failed"] })
    .notNull()
    .default("pending"),
  resultUrls: jsonb("result_urls").$type<string[]>(),
  arkTaskId: text("ark_task_id"),
  creditsUsed: real("credits_used").notNull().default(0),
  errorMessage: text("error_message"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export type GenerationHistory = typeof generationHistoryTable.$inferSelect;
