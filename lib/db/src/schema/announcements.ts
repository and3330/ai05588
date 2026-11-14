import { pgTable, text, serial, timestamp, boolean } from "drizzle-orm/pg-core";

export const announcementsTable = pgTable("announcements", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  content: text("content").notNull(),
  contentFormat: text("content_format").notNull().default("text"),
  category: text("category").notNull().default("announcement"),
  slug: text("slug").unique(),
  /** Cover picture for article cards; optional, an article without one falls back to its first picture. */
  coverImageUrl: text("cover_image_url"),
  shareable: boolean("shareable").notNull().default(false),
  pinned: boolean("pinned").notNull().default(false),
  published: boolean("published").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export type Announcement = typeof announcementsTable.$inferSelect;
