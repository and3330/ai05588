import { index, integer, pgTable, serial, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import { usersTable } from "./users";

/** A Google or LINE account that may sign in as a user. `subject` is the provider's own permanent id. */
export const userIdentitiesTable = pgTable("user_identities", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  provider: text("provider", { enum: ["google", "line"] }).notNull(),
  subject: text("subject").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  lastLoginAt: timestamp("last_login_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  uniqueIndex("user_identities_provider_subject_uniq").on(t.provider, t.subject),
  index("user_identities_user_idx").on(t.userId),
]);

/** Six-digit codes that prove someone owns an email address. Only a hash of the code is kept. */
export const loginEmailCodesTable = pgTable("login_email_codes", {
  id: serial("id").primaryKey(),
  email: text("email").notNull(),
  codeHash: text("code_hash").notNull(),
  attempts: integer("attempts").notNull().default(0),
  usedAt: timestamp("used_at", { withTimezone: true }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("login_email_codes_email_idx").on(t.email, t.createdAt)]);
