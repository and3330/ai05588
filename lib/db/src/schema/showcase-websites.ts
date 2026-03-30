import { pgTable, text, serial, integer, timestamp, boolean } from "drizzle-orm/pg-core";
import { usersTable } from "./users";

export const showcaseWebsitesTable = pgTable("showcase_websites", {
  id: serial("id").primaryKey(),
  url: text("url").notNull(),
  title: text("title").notNull(),
  description: text("description"),
  screenshotUrl: text("screenshot_url"),
  type: text("type", { enum: ["official", "student"] }).notNull().default("student"),
  userId: integer("user_id").references(() => usersTable.id),
  userName: text("user_name"),
  approved: boolean("approved").notNull().default(false),
  featured: boolean("featured").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export type ShowcaseWebsite = typeof showcaseWebsitesTable.$inferSelect;
