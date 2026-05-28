import { db } from "@workspace/db";
import { userEventsTable, type UserEventType } from "@workspace/db/schema";

export type RecordEventInput = {
  userId: number;
  eventType: UserEventType;
  payload?: Record<string, unknown>;
  actorUserId?: number | null;
};

// Drizzle's `tx` callback param and the module-level `db` share the same query
// API surface (.insert/.select/.update/.delete). Use a loose type so callers
// can thread either through this helper without type gymnastics.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type DbExecutor = any;

/**
 * Append a row to user_events.
 *
 * - Without `executor`: best-effort. Errors are logged but never thrown so a
 *   failed audit write can't break an unrelated business operation.
 * - With `executor` (caller is inside a transaction): the caller has opted into
 *   atomicity, so failures DO throw and roll the outer tx back.
 */
export async function recordUserEvent(
  input: RecordEventInput,
  executor?: DbExecutor,
): Promise<void> {
  const exec = executor ?? db;
  try {
    await exec.insert(userEventsTable).values({
      userId: input.userId,
      eventType: input.eventType,
      payload: input.payload ?? {},
      actorUserId: input.actorUserId ?? null,
    });
  } catch (err) {
    if (executor) {
      throw err;
    }
    console.error(`[userEvents] failed to record ${input.eventType} for user=${input.userId}`, err);
  }
}
