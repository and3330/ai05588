import { pgTable, text, integer, timestamp, index, uniqueIndex } from "drizzle-orm/pg-core";
import { usersTable } from "./users";

/** Transactional outbox. Bodies may contain account links, so only ciphertext is persisted.
 * "sent" means provider acceptance, not inbox delivery. No historical backfill. */
export const notificationEmailsTable = pgTable("notification_emails", {
  id: text("id").primaryKey(),
  eventKey: text("event_key").notNull(),
  kind: text("kind").notNull(),
  reference: text("reference"),
  userId: integer("user_id").references(() => usersTable.id, { onDelete: "cascade" }),
  recipient: text("recipient").notNull(),
  subject: text("subject").notNull(),
  payloadEncrypted: text("payload_encrypted"),
  status: text("status", { enum: ["pending", "processing", "retry", "sent", "failed", "needs_review"] }).notNull().default("pending"),
  attempts: integer("attempts").notNull().default(0),
  maxAttempts: integer("max_attempts").notNull().default(7),
  nextAttemptAt: timestamp("next_attempt_at", { withTimezone: true }).notNull().defaultNow(),
  rateLimitedUntil: timestamp("rate_limited_until", { withTimezone: true }),
  firstAttemptAt: timestamp("first_attempt_at", { withTimezone: true }),
  lockedUntil: timestamp("locked_until", { withTimezone: true }),
  lockToken: text("lock_token"),
  providerId: text("provider_id"),
  errorCode: text("error_code"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  sentAt: timestamp("sent_at", { withTimezone: true }),
}, t => ({
  eventUnique: uniqueIndex("notification_emails_event_uniq").on(t.eventKey),
  dueIndex: index("notification_emails_due_idx").on(t.status, t.nextAttemptAt),
}));
