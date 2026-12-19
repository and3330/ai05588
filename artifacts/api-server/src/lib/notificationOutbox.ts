import crypto from "node:crypto";
import { and, eq, sql } from "drizzle-orm";
import { db } from "@workspace/db";
import { notificationEmailsTable as emails, usersTable } from "@workspace/db/schema";
import { encryptSecret, decryptSecret } from "./secret-crypto";

export type MailTx = Parameters<Parameters<typeof db.transaction>[0]>[0];
export type NotificationPayload = {
  from: string; to: string; subject: string; html: string; replyTo?: string; headers?: Record<string, string>;
};
export const IDEMPOTENCY_WINDOW_MS = 23 * 60 * 60_000; // Resend retains keys for 24h; fail closed with a margin.
export const NOTIFICATION_STATUSES = ["pending", "processing", "retry", "sent", "failed", "needs_review"] as const;

/** This must use the business transaction, so a rollback never leaves a false notification. */
export async function enqueueNotification(tx: MailTx, input: {
  eventKey: string; kind: string; reference?: string; userId?: number; payload: NotificationPayload;
}) {
  if (!["from", "to", "subject", "html"].every(k => typeof input.payload[k as keyof NotificationPayload] === "string"
    && String(input.payload[k as keyof NotificationPayload]).trim().length > 0)) throw new Error("MAIL_PAYLOAD_INVALID");
  const [owner] = input.userId ? [] : await tx.select({ id: usersTable.id }).from(usersTable)
    .where(sql`lower(${usersTable.email}) = lower(${input.payload.to})`).limit(1);
  const [row] = await tx.insert(emails).values({
    id: crypto.randomUUID(), eventKey: input.eventKey, kind: input.kind,
    reference: input.reference, userId: input.userId ?? owner?.id,
    recipient: input.payload.to, subject: input.payload.subject,
    payloadEncrypted: encryptSecret(JSON.stringify(input.payload)),
  }).onConflictDoNothing({ target: emails.eventKey }).returning({ id: emails.id });
  if (row) return row.id;
  const [existing] = await tx.select({ id: emails.id }).from(emails).where(eq(emails.eventKey, input.eventKey));
  if (!existing) throw new Error("Notification could not be persisted");
  return existing.id;
}

export function readNotificationPayload(encrypted: string | null): NotificationPayload {
  if (!encrypted) throw new Error("MAIL_PAYLOAD_UNAVAILABLE");
  const data = JSON.parse(decryptSecret(encrypted));
  if (!data || !["from", "to", "subject", "html"].every(k => typeof data[k] === "string")) {
    throw new Error("MAIL_PAYLOAD_INVALID");
  }
  return data;
}

export function insideRetryWindow(firstAttemptAt: Date | null, now = new Date()) {
  return !firstAttemptAt || now.getTime() - firstAttemptAt.getTime() < IDEMPOTENCY_WINDOW_MS;
}

export async function retryNotification(id: string) {
  return db.transaction(async tx => {
    await tx.execute(sql`SELECT id FROM notification_emails WHERE id = ${id} FOR UPDATE`);
    const [row] = await tx.select().from(emails).where(eq(emails.id, id));
    if (!row) return { status: 404, message: "找不到通知信紀錄" };
    if (row.status !== "failed" || !row.payloadEncrypted || !insideRetryWindow(row.firstAttemptAt) || row.attempts >= 12) {
      return { status: 409, message: "此信件無法安全重試：可能已寄出、仍在處理或超過去重保護期；請先人工核對，勿重複補寄。" };
    }
    await tx.update(emails).set({
      status: "pending", maxAttempts: row.attempts + 1, nextAttemptAt: new Date(),
      errorCode: null, lockToken: null, lockedUntil: null, updatedAt: new Date(),
    }).where(and(eq(emails.id, id), eq(emails.status, "failed")));
    return { status: 200, message: "已加入重試佇列；收件者與內容不變。" };
  });
}
