import { pgTable, text, serial, integer, timestamp } from "drizzle-orm/pg-core";
import { usersTable } from "./users";
import { lessonsTable } from "./lessons";

export const assignmentsTable = pgTable("assignments", {
  id: serial("id").primaryKey(),
  userId: integer("user_id")
    .notNull()
    .references(() => usersTable.id, { onDelete: "cascade" }),
  lessonId: integer("lesson_id")
    .notNull()
    .references(() => lessonsTable.id, { onDelete: "cascade" }),
  currentWork: text("current_work").default(""),
  targetAudience: text("target_audience").default(""),
  painPoint: text("pain_point").default(""),
  monetization: text("monetization").default(""),
  aiSkillScore: integer("ai_skill_score").default(0),
  systemScore: integer("system_score").default(0),
  passiveIncomeScore: integer("passive_income_score").default(0),
  status: text("status", { enum: ["draft", "submitted"] }).notNull().default("draft"),
  submittedAt: timestamp("submitted_at"),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export type Assignment = typeof assignmentsTable.$inferSelect;
