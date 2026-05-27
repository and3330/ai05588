import { db } from "@workspace/db";
import { userEventsTable, type UserEventType } from "@workspace/db/schema";

export type RecordEventInput = {
  userId: number;
  eventType: UserEventType;
  payload?: Record<string, unknown>;
  actorUserId?: number | null;
};

/**
 * Append a row to user_events. Best-effort: errors are logged but never throw,
 * so a failed audit write can't break the underlying business operation.
 */
export async function recordUserEvent(input: RecordEventInput): Promise<void> {
  try {
    await db.insert(userEventsTable).values({
      userId: input.userId,
      eventType: input.eventType,
      payload: input.payload ?? {},
      actorUserId: input.actorUserId ?? null,
    });
  } catch (err) {
    console.error(`[userEvents] failed to record ${input.eventType} for user=${input.userId}`, err);
  }
}
