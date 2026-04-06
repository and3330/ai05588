import { pgTable, text, serial, integer, timestamp, boolean, real } from "drizzle-orm/pg-core";

export const resourcesTable = pgTable("resources", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  description: text("description"),
  category: text("category", {
    enum: ["template", "file", "link", "text"],
  }).notNull().default("file"),
  textContent: text("text_content"),
  fileUrl: text("file_url"),
  fileName: text("file_name"),
  fileSize: integer("file_size"),
  externalUrl: text("external_url"),
  creditCost: real("credit_cost").notNull().default(0),
  downloadCount: integer("download_count").notNull().default(0),
  published: boolean("published").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export type Resource = typeof resourcesTable.$inferSelect;
