import { createHash, timingSafeEqual } from "node:crypto";
import { db, pool } from "@workspace/db";
import { newsletterSubscribersTable, newsletterCampaignsTable, newsletterSendLogsTable } from "@workspace/db/schema";
import { eq, and, sql } from "drizzle-orm";
import { Resend } from "resend";
import { unsubscribeHeaders, unsubscribeUrl, withUnsubscribeLink } from "./newsletterUnsubscribe";
import { courseAudienceMembers, splitCourseAudience } from "./newsletterCourseAudience";

/**
 * Newsletter delivery.
 *
 * Sending is resumable: recipients who already have a log row for the campaign
 * are skipped, so a send cut short by a restart (or by a time budget on a cron
 * request) carries on where it stopped. A lease on the campaign row keeps two
 * workers from sending the same campaign at once.
 *
 * Scheduled campaigns are sent only after an admin approved them in the back
 * office (approved_at). Agents can draft and schedule over MCP, never approve.
 */

const BATCH_SIZE = 2;
const BATCH_DELAY_MS = 1000;
const LEASE_MS = 120_000;
// Timestamps are stored without time zone, in UTC.
const NOW = "(now() AT TIME ZONE 'UTC')";

let resendClient: Resend | null = null;
export function getResend(): Resend | null {
  if (!process.env.RESEND_API_KEY) return null;
  if (!resendClient) resendClient = new Resend(process.env.RESEND_API_KEY);
  return resendClient;
}

function sleep(ms: number) { return new Promise(r => setTimeout(r, ms)); }

type Campaign = typeof newsletterCampaignsTable.$inferSelect;

type Recipient = { id: number | null; email: string };

/**
 * Who the campaign goes to, and those not yet attempted. With courses chosen it
 * is the current owners of those courses (read at send time); otherwise the
 * subscribed audience for the campaign's tags.
 */
export async function campaignAudience(c: Pick<Campaign, "id" | "targetTags" | "targetCourseIds">) {
  const courseIds = (c.targetCourseIds as number[] | null) ?? [];
  let subscribers: Recipient[];
  if (courseIds.length > 0) {
    const { recipients } = splitCourseAudience(await courseAudienceMembers(courseIds));
    subscribers = recipients.map(m => ({ id: m.subscriberId, email: m.email }));
  } else {
    const rows = await db.select({
      id: newsletterSubscribersTable.id,
      email: newsletterSubscribersTable.email,
      tags: newsletterSubscribersTable.tags,
    }).from(newsletterSubscribersTable).where(eq(newsletterSubscribersTable.status, "subscribed"));
    const tags = (c.targetTags as string[] | null) ?? [];
    subscribers = tags.length > 0
      ? rows.filter(s => tags.some(t => ((s.tags as string[] | null) ?? []).includes(t)))
      : rows;
  }
  const logged = await db.select({ email: newsletterSendLogsTable.email }).from(newsletterSendLogsTable)
    .where(eq(newsletterSendLogsTable.campaignId, c.id));
  const done = new Set(logged.map(l => l.email.toLowerCase()));
  return { total: subscribers.length, pending: subscribers.filter(s => !done.has(s.email.toLowerCase())) };
}

async function acquireLease(id: number) {
  const r = await pool.query(`UPDATE newsletter_campaigns SET locked_until = ${NOW} + ($2::int * interval '1 millisecond')
    WHERE id=$1 AND status='sending' AND (locked_until IS NULL OR locked_until < ${NOW}) RETURNING id`, [id, LEASE_MS]);
  return r.rowCount === 1;
}
async function renewLease(id: number) {
  await pool.query(`UPDATE newsletter_campaigns SET locked_until = ${NOW} + ($2::int * interval '1 millisecond') WHERE id=$1`, [id, LEASE_MS]);
}
async function releaseLease(id: number) {
  await pool.query(`UPDATE newsletter_campaigns SET locked_until = NULL WHERE id=$1`, [id]);
}

async function logCounts(id: number) {
  const [row] = await db.select({
    sent: sql<number>`count(*) filter (where ${newsletterSendLogsTable.status} = 'sent')`,
    failed: sql<number>`count(*) filter (where ${newsletterSendLogsTable.status} = 'failed')`,
  }).from(newsletterSendLogsTable).where(eq(newsletterSendLogsTable.campaignId, id));
  return { sent: Number(row?.sent ?? 0), failed: Number(row?.failed ?? 0) };
}

export type DriveOutcome = "sent" | "cancelled" | "paused" | "busy";

/**
 * Send a campaign that is in status "sending" until it is finished, cancelled,
 * or the deadline passes (then it stays "sending" and the next run resumes it).
 */
export async function driveCampaign(id: number, deadline = Number.POSITIVE_INFINITY): Promise<DriveOutcome> {
  if (!(await acquireLease(id))) return "busy";
  try {
    const resend = getResend();
    if (!resend) { console.error(`Newsletter ${id}: RESEND_API_KEY missing, will retry`); return "paused"; }
    const [campaign] = await db.select().from(newsletterCampaignsTable).where(eq(newsletterCampaignsTable.id, id));
    if (!campaign || campaign.status !== "sending") return "cancelled";

    const { total, pending } = await campaignAudience(campaign);
    await db.update(newsletterCampaignsTable).set({ totalRecipients: total, updatedAt: new Date() })
      .where(eq(newsletterCampaignsTable.id, id));

    const fromStr = `${campaign.fromName} <${campaign.fromEmail}>`;
    for (let i = 0; i < pending.length; i += BATCH_SIZE) {
      if (Date.now() >= deadline) return "paused";
      const [check] = await db.select({ status: newsletterCampaignsTable.status })
        .from(newsletterCampaignsTable).where(eq(newsletterCampaignsTable.id, id));
      if (!check || check.status !== "sending") {
        console.log(`Newsletter ${id} stopped mid-flight (status ${check?.status ?? "deleted"})`);
        return "cancelled";
      }
      await renewLease(id);
      await Promise.allSettled(pending.slice(i, i + BATCH_SIZE).map(async (sub) => {
        try {
          // Every subscriber gets their own unsubscribe link. A course member who was never on
          // the subscriber list has no record to unsubscribe, so their letter goes out without one.
          const unsubscribe = sub.id === null ? null : unsubscribeUrl(sub.id);
          const result = await resend.emails.send({
            from: fromStr, to: [sub.email], replyTo: campaign.replyTo || undefined,
            subject: campaign.subject,
            html: unsubscribe ? withUnsubscribeLink(campaign.htmlContent, unsubscribe) : campaign.htmlContent,
            ...(unsubscribe ? { headers: unsubscribeHeaders(unsubscribe) } : {}),
          });
          if (result.error) throw new Error(result.error.message);
          await db.insert(newsletterSendLogsTable).values({
            campaignId: id, subscriberId: sub.id, email: sub.email, status: "sent",
            resendId: result.data?.id ?? null,
          });
        } catch (err: any) {
          await db.insert(newsletterSendLogsTable).values({
            campaignId: id, subscriberId: sub.id, email: sub.email, status: "failed",
            errorMessage: err?.message || "Unknown error",
          });
        }
      }));
      if (i + BATCH_SIZE < pending.length) await sleep(BATCH_DELAY_MS);
    }

    const counts = await logCounts(id);
    await db.update(newsletterCampaignsTable).set({
      status: "sent", totalSent: counts.sent, totalFailed: counts.failed,
      sentAt: new Date(), updatedAt: new Date(),
    }).where(and(eq(newsletterCampaignsTable.id, id), eq(newsletterCampaignsTable.status, "sending")));
    console.log(`Newsletter ${id} sent: ${counts.sent} success, ${counts.failed} failed`);
    return "sent";
  } finally {
    await releaseLease(id).catch(err => console.error(`Newsletter ${id}: lease release failed`, err));
  }
}

/** Development only (production schema changes go through managed publishing): additive and idempotent. */
export async function migrateNewsletterApproval() {
  await pool.query(`ALTER TABLE newsletter_campaigns
    ADD COLUMN IF NOT EXISTS approved_at timestamp, ADD COLUMN IF NOT EXISTS approved_by integer,
    ADD COLUMN IF NOT EXISTS drafted_by text, ADD COLUMN IF NOT EXISTS locked_until timestamp,
    ADD COLUMN IF NOT EXISTS target_course_ids integer[] DEFAULT '{}'`);
}

/**
 * One scheduler pass: start approved campaigns whose time has come, then send
 * (or resume) every campaign in "sending" until the budget runs out.
 */
export async function runNewsletterTick(budgetMs: number) {
  const deadline = Date.now() + budgetMs;
  const started = await pool.query(`UPDATE newsletter_campaigns SET status='sending', updated_at=${NOW}
    WHERE status='scheduled' AND approved_at IS NOT NULL AND scheduled_at <= ${NOW} RETURNING id`);
  const { rows } = await pool.query(`SELECT id FROM newsletter_campaigns
    WHERE status='sending' AND (locked_until IS NULL OR locked_until < ${NOW}) ORDER BY id`);
  const results: Array<{ id: number; outcome: DriveOutcome }> = [];
  for (const row of rows) {
    if (Date.now() >= deadline) break;
    results.push({ id: row.id, outcome: await driveCampaign(row.id, deadline) });
  }
  // Sequences take whatever time the campaigns left over.
  const { runSequenceTick } = await import("./newsletterSequence");
  const sequences = await runSequenceTick(deadline).catch(err => { console.error("Newsletter sequence error:", err); return null; });
  return { started: started.rows.map(r => r.id as number), results, sequences };
}

let ticking = false;
/** In-process scheduler. On autoscale hosting it only runs while an instance is awake, so pair it with the cron endpoint. */
export function startNewsletterScheduler(intervalMs = 60_000) {
  const tick = async () => {
    if (ticking) return;
    ticking = true;
    try { await runNewsletterTick(intervalMs - 5_000); }
    catch (err) { console.error("Newsletter scheduler error:", err); }
    finally { ticking = false; }
  };
  setTimeout(tick, 10_000);
  return setInterval(tick, intervalMs);
}

/** Constant-time check of the cron secret (at least 32 characters). */
export function cronSecretMatches(presented: string | undefined) {
  const secret = process.env.NEWSLETTER_CRON_SECRET;
  if (!presented || !secret || secret.length < 32) return false;
  const h = (v: string) => createHash("sha256").update(v).digest();
  return timingSafeEqual(h(presented), h(secret));
}
