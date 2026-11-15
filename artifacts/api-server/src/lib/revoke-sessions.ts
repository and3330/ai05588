import { pool } from "@workspace/db";

/**
 * Signs a user out everywhere by deleting their stored sessions
 * (connect-pg-simple keeps them in the "session" table as JSON).
 * Pass `exceptSid` to keep the session making the request.
 * Never throws: a failed cleanup must not undo the password or status change.
 */
export async function revokeUserSessions(userIds: number | number[], exceptSid?: string): Promise<number> {
  const ids = (Array.isArray(userIds) ? userIds : [userIds]).filter((id) => Number.isInteger(id));
  if (!ids.length) return 0;
  try {
    const result = await pool.query(
      `DELETE FROM "session" WHERE (sess->>'userId')::int = ANY($1::int[]) AND ($2::text IS NULL OR sid <> $2)`,
      [ids, exceptSid ?? null],
    );
    return result.rowCount ?? 0;
  } catch (err) {
    console.error("Session revocation failed:", err);
    return 0;
  }
}
