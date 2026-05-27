import { pgTable, text, serial, integer, timestamp, jsonb, index } from "drizzle-orm/pg-core";
import { usersTable } from "./users";

export const LIFECYCLE_STAGES = [
  "prospect",
  "paid",
  "active",
  "completed",
  "refunded",
  "blacklist",
] as const;
export type LifecycleStage = (typeof LIFECYCLE_STAGES)[number];

export const USER_EVENT_TYPES = [
  "registered",
  "course_granted",
  "course_revoked",
  "purchase_completed",
  "purchase_refunded",
  "purchase_failed",
  "lifecycle_changed",
  "note_added",
  "role_changed",
  "active_toggled",
] as const;
export type UserEventType = (typeof USER_EVENT_TYPES)[number];

export const userEventsTable = pgTable(
  "user_events",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "cascade" }),
    eventType: text("event_type").notNull(),
    payload: jsonb("payload").$type<Record<string, unknown>>().notNull().default({}),
    actorUserId: integer("actor_user_id").references(() => usersTable.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => ({
    userIdx: index("user_events_user_idx").on(t.userId, t.createdAt),
    typeIdx: index("user_events_type_idx").on(t.eventType),
  }),
);

export const userNotesTable = pgTable(
  "user_notes",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "cascade" }),
    body: text("body").notNull(),
    authorId: integer("author_id").references(() => usersTable.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => ({
    userIdx: index("user_notes_user_idx").on(t.userId, t.createdAt),
  }),
);

export type UserEvent = typeof userEventsTable.$inferSelect;
export type UserNote = typeof userNotesTable.$inferSelect;
