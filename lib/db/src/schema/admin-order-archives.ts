import { pgTable, text, integer, timestamp, primaryKey } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { usersTable } from "./users";

// Administrative visibility only. Payment rows and purchased rights remain untouched.
// The source is part of the key because orders/purchases have independent ID spaces.
export const adminOrderArchivesTable = pgTable("admin_order_archives", {
  source: text("source", { enum: ["order", "purchase"] }).notNull(),
  recordId: integer("record_id").notNull(),
  archivedAt: timestamp("archived_at", { withTimezone: true }).defaultNow().notNull(),
  archivedBy: integer("archived_by").references(() => usersTable.id, { onDelete: "set null" }),
}, t => [primaryKey({ columns: [t.source, t.recordId] })]);
export const insertAdminOrderArchiveSchema = createInsertSchema(adminOrderArchivesTable);
export type AdminOrderArchive = typeof adminOrderArchivesTable.$inferSelect;
