import crypto from "node:crypto";
import { and, eq, sql } from "drizzle-orm";
import { db, pool } from "@workspace/db";
import { notificationEmailsTable as emails, courseBundlesTable } from "@workspace/db/schema";
import { insideRetryWindow, readNotificationPayload, type NotificationPayload } from "./notificationOutbox";

export type MailResult = { ok: true; providerId: string } | { ok: false; code: string; retryable: boolean; retryAfterMs?: number };
export type MailTransport = (payload: NotificationPayload, idempotencyKey: string) => Promise<MailResult>;
const BACKOFF_MS = [30_000, 120_000, 600_000, 1_800_000, 7_200_000, 21_600_000];
const LEASE_MS = 5 * 60_000;
const DISPATCH_LOCK = 734591;
const WAIT_MS = 1_000;
export const notificationDeliveryEnabled = () => process.env.NODE_ENV === "production";

export async function resendNotification(payload: NotificationPayload, idempotencyKey: string,
  adapter?: { apiKey?: string; request: typeof fetch }): Promise<MailResult> {
  const apiKey = adapter ? adapter.apiKey : process.env.RESEND_API_KEY;
  if (!apiKey) return { ok: false, code: "PROVIDER_NOT_CONFIGURED", retryable: true };
  try {
    // Native fetch provides an abort timeout and authoritative HTTP status / Retry-After.
    // Never persist or log this authorization header, a provider error body, or message HTML.
    const response = await (adapter?.request ?? fetch)("https://api.resend.com/emails", {
      method: "POST", redirect: "error", signal: AbortSignal.timeout(30_000),
      headers: { Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json", "Idempotency-Key": idempotencyKey },
      body: JSON.stringify({ ...payload, to: [payload.to] }),
    });
    if (!response.ok) {
      const raw = response.headers.get("retry-after");
      const numeric = raw ? Number(raw) : NaN;
      const retryAfterMs = Number.isFinite(numeric) ? numeric * 1_000 : raw ? Date.parse(raw) - Date.now() : NaN;
      return { ok: false, code: `PROVIDER_${response.status}`,
        retryable: response.status === 429 || response.status === 408 || response.status >= 500,
        ...(Number.isFinite(retryAfterMs) && retryAfterMs > 0 ? { retryAfterMs } : {}) };
    }
    const result = await response.json() as { id?: unknown };
    if (typeof result.id !== "string" || !result.id) return { ok: false, code: "PROVIDER_RESPONSE_UNKNOWN", retryable: true };
    return { ok: true, providerId: result.id };
  } catch {
    return { ok: false, code: "NETWORK_RESPONSE_UNKNOWN", retryable: true };
  }
}

/** SKIP LOCKED + leases survive restarts. A separate global lock also bounds account traffic
 * across app replicas. Tests must inject a transport; the development scheduler never sends. */
export async function dispatchNotifications(options: {
  transport: MailTransport; limit?: number; onlyIds?: string[];
  now?: Date; wait?: (ms: number) => Promise<void>;
}) {
  if (options.onlyIds?.length === 0) return 0;
  const client = await pool.connect();
  let acquired = false, processed = 0;
  try {
    acquired = (await client.query("SELECT pg_try_advisory_lock($1) AS acquired", [DISPATCH_LOCK])).rows[0].acquired;
    if (!acquired) return 0;
    const nowAtStart = options.now ?? new Date();
    const cooldown = await client.query("SELECT 1 FROM notification_emails WHERE rate_limited_until > $1 LIMIT 1", [nowAtStart]);
    if (cooldown.rowCount) return 0;
    for (let i = 0; i < Math.min(options.limit ?? 10, 25); i++) {
      const now = options.now ?? new Date();
      const token = crypto.randomUUID();
      const row = await db.transaction(async tx => {
        const scope = options.onlyIds ? sql`AND id IN (${sql.join(options.onlyIds.map(id => sql`${id}`), sql`, `)})` : sql``;
        const result = await tx.execute(sql`SELECT id FROM notification_emails
          WHERE ((status IN ('pending','retry') AND next_attempt_at <= ${now})
            OR (status = 'processing' AND locked_until <= ${now})) ${scope}
          ORDER BY next_attempt_at, created_at FOR UPDATE SKIP LOCKED LIMIT 1`);
        const id = (result.rows[0] as { id: string } | undefined)?.id;
        if (!id) return null;
        const [claimed] = await tx.update(emails).set({
          status: "processing", lockToken: token, lockedUntil: new Date(now.getTime() + LEASE_MS),
          attempts: sql`${emails.attempts} + 1`, firstAttemptAt: sql`coalesce(${emails.firstAttemptAt}, ${now})`,
          updatedAt: now,
        }).where(eq(emails.id, id)).returning();
        return claimed;
      });
      if (!row) break;
      processed++;
      const guard = and(eq(emails.id, row.id), eq(emails.lockToken, token), eq(emails.status, "processing"));
      if (!insideRetryWindow(row.firstAttemptAt, now) || row.attempts > row.maxAttempts) {
        await db.update(emails).set({ status: "needs_review", errorCode: "RETRY_SAFETY_LIMIT",
          lockedUntil: null, lockToken: null, updatedAt: now }).where(guard);
        continue;
      }
      let result: MailResult;
      try {
        result = await options.transport(readNotificationPayload(row.payloadEncrypted), `notification/${row.id}`);
      } catch {
        result = { ok: false, code: "PAYLOAD_OR_NETWORK_ERROR", retryable: true };
      }
      // Retry-After starts when the response arrives, not before a slow request.
      const completedAt = options.now ?? new Date();
      if (result.ok) {
        const providerId = result.providerId;
        await db.transaction(async tx => {
          // Keep the same lock order as party payment fulfillment (bundle, then outbox).
          if (row.kind === "party_invite" && row.reference && row.userId) {
            await tx.execute(sql`SELECT id FROM course_bundles WHERE id = ${row.reference} FOR UPDATE`);
          }
          const updated = await tx.update(emails).set({
            status: "sent", providerId, payloadEncrypted: null, sentAt: completedAt, updatedAt: completedAt,
            errorCode: null, lockToken: null, lockedUntil: null,
          }).where(guard).returning({ id: emails.id });
          if (updated.length && row.kind === "party_invite" && row.reference && row.userId) {
            const [bundle] = await tx.select().from(courseBundlesTable).where(eq(courseBundlesTable.id, row.reference));
            if (bundle) {
              const members = (bundle.checkoutData.partyMembers ?? []) as { userId: number; invitedAt?: string }[];
              await tx.update(courseBundlesTable).set({
                checkoutData: { ...bundle.checkoutData, partyMembers: members.map(m =>
                  m.userId === row.userId ? { ...m, invitedAt: m.invitedAt ?? completedAt.toISOString() } : m) },
                updatedAt: completedAt,
              }).where(eq(courseBundlesTable.id, bundle.id));
            }
          }
        });
      } else {
        const delay = Math.min(24 * 60 * 60_000,
          Math.max(BACKOFF_MS[Math.min(row.attempts - 1, BACKOFF_MS.length - 1)], result.retryAfterMs ?? 0));
        const next = new Date(completedAt.getTime() + delay);
        const status = !insideRetryWindow(row.firstAttemptAt, next) ? "needs_review"
          : result.retryable && row.attempts < row.maxAttempts ? "retry" : "failed";
        await db.update(emails).set({
          status, nextAttemptAt: next, errorCode: result.code,
          rateLimitedUntil: result.code === "PROVIDER_429" ? new Date(completedAt.getTime() +
            Math.min(24 * 60 * 60_000, Math.max(30_000, result.retryAfterMs ?? 30_000))) : null,
          lockToken: null, lockedUntil: null, updatedAt: completedAt,
        }).where(guard);
        // A rate limit is shared with other site mail. Stop this batch, do not hammer it.
        if (result.code === "PROVIDER_429") break;
      }
      await (options.wait ?? (ms => new Promise(resolve => setTimeout(resolve, ms))))(WAIT_MS);
    }
    return processed;
  } finally {
    let broken = false;
    if (acquired) {
      try { await client.query("SELECT pg_advisory_unlock($1)", [DISPATCH_LOCK]); }
      catch { broken = true; }
    }
    client.release(broken);
  }
}

let started = false;
export function startNotificationWorker() {
  if (started || !notificationDeliveryEnabled()) return;
  started = true;
  const tick = () => dispatchNotifications({ transport: resendNotification })
    .catch(() => console.error("Notification worker failed; queued mail retained"));
  void tick();
  setInterval(() => void tick(), 10_000).unref();
}
