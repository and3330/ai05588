import { createHmac, timingSafeEqual } from "node:crypto";
import { pool } from "@workspace/db";
import { getBaseUrl } from "./base-url";
import { getResend } from "./newsletterSend";

/**
 * Automatic email sequences.
 *
 * A subscriber is enrolled in a sequence once. Each step is sent `delay_days`
 * after the one before it (the first step: after enrolment; 0 means at the
 * next scheduler pass). Only active sequences send, and a subscriber who is no
 * longer "subscribed" is taken out at their next step.
 *
 * A due enrolment is claimed by pushing next_send_at forward, so two workers
 * never send the same step; a step already logged as sent is not sent again.
 */

// Timestamps are stored without time zone, in UTC.
const NOW = "(now() AT TIME ZONE 'UTC')";
const CLAIM_MINUTES = 15;
const RETRY_HOURS = 1;
export const MAX_ATTEMPTS = 3;
const CLAIM_BATCH = 20;
const SEND_GAP_MS = 500;
const REPLY_TO = "Service@cms-edu.com";

export type SequenceMail = { to: string; subject: string; html: string; unsubscribeUrl: string };
/** Returns the provider's message id. Throws when the mail was not accepted. */
export type SequenceSender = (mail: SequenceMail) => Promise<string | null>;

function sleep(ms: number) { return new Promise(r => setTimeout(r, ms)); }

function unsubscribeSecret() {
  const secret = process.env.SESSION_SECRET;
  if (!secret) throw new Error("SESSION_SECRET is required for unsubscribe links");
  return secret;
}
export function unsubscribeToken(subscriberId: number) {
  return createHmac("sha256", unsubscribeSecret()).update(`newsletter-unsubscribe:${subscriberId}`).digest("base64url").slice(0, 32);
}
export function unsubscribeTokenMatches(subscriberId: number, presented: string | undefined) {
  if (!presented || !Number.isInteger(subscriberId) || subscriberId <= 0) return false;
  const expected = Buffer.from(unsubscribeToken(subscriberId));
  const given = Buffer.from(presented);
  return expected.length === given.length && timingSafeEqual(expected, given);
}
export function unsubscribeUrl(subscriberId: number) {
  return `${getBaseUrl()}/api/newsletter/unsubscribe?s=${subscriberId}&t=${unsubscribeToken(subscriberId)}`;
}

const HTML_ESCAPES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" };
export function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, ch => HTML_ESCAPES[ch]);
}

/** Fills {{name}} and {{email}}, and adds the unsubscribe footer every sequence mail carries. */
export function renderSequenceHtml(html: string, subscriber: { name: string | null; email: string }, link: string) {
  const name = escapeHtml(subscriber.name?.trim() || "朋友");
  const body = html.replace(/\{\{\s*name\s*\}\}/g, name).replace(/\{\{\s*email\s*\}\}/g, escapeHtml(subscriber.email));
  return `${body}
<div style="margin-top:32px;padding-top:16px;border-top:1px solid #e5e7eb;font-size:12px;color:#6b7280;text-align:center;">
  你收到這封信，是因為你訂閱了 AI大學 的電子報。<a href="${link}" style="color:#7c3aed;">取消訂閱</a>
</div>`;
}
export function renderSequenceSubject(subject: string, subscriber: { name: string | null }) {
  return subject.replace(/\{\{\s*name\s*\}\}/g, subscriber.name?.trim() || "朋友");
}

export const resendSender: SequenceSender = async (mail) => {
  const resend = getResend();
  if (!resend) throw new Error("郵件服務未設定");
  const result = await resend.emails.send({
    from: process.env.RESEND_FROM_EMAIL || "AI大學|AI University <onboarding@resend.dev>",
    to: [mail.to], replyTo: REPLY_TO, subject: mail.subject, html: mail.html,
    headers: { "List-Unsubscribe": `<${mail.unsubscribeUrl}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
  });
  if (result.error) throw new Error(result.error.message);
  return result.data?.id ?? null;
};

async function refreshTotals(sequenceIds: number[]) {
  if (!sequenceIds.length) return;
  await pool.query(`UPDATE newsletter_sequences q SET
      total_enrolled = (SELECT count(*) FROM newsletter_sequence_enrollments e WHERE e.sequence_id = q.id),
      total_completed = (SELECT count(*) FROM newsletter_sequence_enrollments e WHERE e.sequence_id = q.id AND e.status = 'completed')
    WHERE q.id = ANY($1::int[])`, [sequenceIds]);
}

async function firstStepDelay(sequenceId: number): Promise<number | null> {
  const { rows } = await pool.query(`SELECT delay_days FROM newsletter_sequence_steps WHERE sequence_id=$1 ORDER BY step_order, id LIMIT 1`, [sequenceId]);
  return rows.length ? Number(rows[0].delay_days) : null;
}

export type EnrollTarget = { subscriberIds: number[] } | { tags: string[] } | { all: true };

/**
 * Put subscribed people into a sequence. Anyone already in it (in any state) is
 * left as they are, so nobody gets the sequence twice.
 */
export async function enrollSubscribers(sequenceId: number, target: EnrollTarget) {
  const delay = await firstStepDelay(sequenceId);
  if (delay === null) throw new Error("序列還沒有任何步驟");
  // $1 is the audience filter value in both statements.
  let filter = "$1::int IS NULL"; let value: unknown = null;
  if ("subscriberIds" in target) { filter = "s.id = ANY($1::int[])"; value = target.subscriberIds; }
  else if ("tags" in target) { filter = "s.tags && $1::text[]"; value = target.tags; }
  const matched = await pool.query(`SELECT count(*)::int AS n FROM newsletter_subscribers s WHERE s.status='subscribed' AND ${filter}`, [value]);
  const inserted = await pool.query(`INSERT INTO newsletter_sequence_enrollments (sequence_id, subscriber_id, current_step, status, next_send_at)
    SELECT $2, s.id, 0, 'active', ${NOW} + ($3::int * interval '1 day')
    FROM newsletter_subscribers s WHERE s.status='subscribed' AND ${filter}
    ON CONFLICT (sequence_id, subscriber_id) DO NOTHING RETURNING id`, [value, sequenceId, delay]);
  await refreshTotals([sequenceId]);
  const enrolled = inserted.rowCount ?? 0;
  return { enrolled, skipped: Number(matched.rows[0].n) - enrolled };
}

/** Enrol subscribers created since auto-enrolment was switched on, for every active sequence that asks for it. */
export async function autoEnroll() {
  const { rows } = await pool.query(`SELECT q.id, q.auto_enroll_tags AS tags, q.auto_enroll_since AS since,
      (SELECT delay_days FROM newsletter_sequence_steps p WHERE p.sequence_id=q.id ORDER BY step_order, id LIMIT 1) AS delay
    FROM newsletter_sequences q WHERE q.is_active AND q.auto_enroll AND q.auto_enroll_since IS NOT NULL`);
  const touched: number[] = []; let enrolled = 0;
  for (const q of rows) {
    if (q.delay === null) continue;
    const tags: string[] = q.tags ?? [];
    const r = await pool.query(`INSERT INTO newsletter_sequence_enrollments (sequence_id, subscriber_id, current_step, status, next_send_at)
      SELECT $1, s.id, 0, 'active', ${NOW} + ($2::int * interval '1 day')
      FROM newsletter_subscribers s
      WHERE s.status='subscribed' AND s.created_at >= $3 AND (cardinality($4::text[]) = 0 OR s.tags && $4::text[])
      ON CONFLICT (sequence_id, subscriber_id) DO NOTHING RETURNING id`, [q.id, Number(q.delay), q.since, tags]);
    if (r.rowCount) { enrolled += r.rowCount; touched.push(q.id); }
  }
  await refreshTotals(touched);
  return enrolled;
}

type Claimed = { id: number; sequence_id: number; subscriber_id: number; current_step: number; attempts: number };
export type StepOutcome = "sent" | "completed" | "cancelled" | "failed" | "paused";

async function processEnrollment(e: Claimed, send: SequenceSender): Promise<StepOutcome> {
  const { rows: [sub] } = await pool.query(`SELECT id, email, name, status FROM newsletter_subscribers WHERE id=$1`, [e.subscriber_id]);
  if (!sub || sub.status !== "subscribed") {
    await pool.query(`UPDATE newsletter_sequence_enrollments SET status='cancelled', next_send_at=NULL WHERE id=$1`, [e.id]);
    return "cancelled";
  }
  const { rows: steps } = await pool.query(`SELECT id, delay_days, subject, html_content FROM newsletter_sequence_steps WHERE sequence_id=$1 ORDER BY step_order, id`, [e.sequence_id]);
  const step = steps[e.current_step];
  const complete = (reached: number) => pool.query(`UPDATE newsletter_sequence_enrollments SET status='completed', current_step=$2,
    next_send_at=NULL, completed_at=${NOW}, attempts=0, last_error=NULL WHERE id=$1`, [e.id, reached]);
  if (!step) { await complete(steps.length); return "completed"; }

  const already = await pool.query(`SELECT 1 FROM newsletter_send_logs WHERE sequence_step_id=$1 AND subscriber_id=$2 AND status='sent' LIMIT 1`, [step.id, sub.id]);
  if (!already.rowCount) {
    try {
      const link = unsubscribeUrl(sub.id);
      const resendId = await send({ to: sub.email, subject: renderSequenceSubject(step.subject, sub), html: renderSequenceHtml(step.html_content, sub, link), unsubscribeUrl: link });
      await pool.query(`INSERT INTO newsletter_send_logs (sequence_step_id, subscriber_id, email, status, resend_id) VALUES ($1,$2,$3,'sent',$4)`, [step.id, sub.id, sub.email, resendId]);
    } catch (err: any) {
      const message = String(err?.message || "Unknown error").slice(0, 500);
      await pool.query(`INSERT INTO newsletter_send_logs (sequence_step_id, subscriber_id, email, status, error_message) VALUES ($1,$2,$3,'failed',$4)`, [step.id, sub.id, sub.email, message]);
      const giveUp = e.attempts + 1 >= MAX_ATTEMPTS;
      await pool.query(`UPDATE newsletter_sequence_enrollments SET attempts=attempts+1, last_error=$2,
        status=CASE WHEN $3::boolean THEN 'paused' ELSE status END,
        next_send_at=CASE WHEN $3::boolean THEN NULL ELSE ${NOW} + interval '${RETRY_HOURS} hour' END WHERE id=$1`, [e.id, message, giveUp]);
      return giveUp ? "paused" : "failed";
    }
  }
  const next = steps[e.current_step + 1];
  if (!next) { await complete(e.current_step + 1); return "sent"; }
  await pool.query(`UPDATE newsletter_sequence_enrollments SET current_step=$2, attempts=0, last_error=NULL,
    next_send_at=${NOW} + ($3::int * interval '1 day') WHERE id=$1`, [e.id, e.current_step + 1, Number(next.delay_days)]);
  return "sent";
}

/** Send every step that is due, until none are left or the deadline passes. */
export async function sendDueSteps(deadline: number, send: SequenceSender = resendSender, gapMs = SEND_GAP_MS) {
  const counts: Record<StepOutcome, number> = { sent: 0, completed: 0, cancelled: 0, failed: 0, paused: 0 };
  const touched = new Set<number>();
  while (Date.now() < deadline) {
    const { rows } = await pool.query<Claimed>(`UPDATE newsletter_sequence_enrollments SET next_send_at = ${NOW} + interval '${CLAIM_MINUTES} minutes'
      WHERE id IN (SELECT e.id FROM newsletter_sequence_enrollments e JOIN newsletter_sequences q ON q.id = e.sequence_id
        WHERE e.status='active' AND q.is_active AND e.next_send_at <= ${NOW}
        ORDER BY e.next_send_at, e.id LIMIT ${CLAIM_BATCH} FOR UPDATE OF e SKIP LOCKED)
      RETURNING id, sequence_id, subscriber_id, current_step, attempts`);
    if (!rows.length) break;
    for (let i = 0; i < rows.length; i++) {
      if (Date.now() >= deadline) {
        // Out of time: hand the rest back so the next pass takes them straight away.
        await pool.query(`UPDATE newsletter_sequence_enrollments SET next_send_at=${NOW} WHERE id = ANY($1::int[]) AND status='active'`, [rows.slice(i).map(r => r.id)]);
        break;
      }
      const outcome = await processEnrollment(rows[i], send);
      counts[outcome]++; touched.add(rows[i].sequence_id);
      if (gapMs && outcome !== "cancelled" && outcome !== "completed") await sleep(gapMs);
    }
  }
  await refreshTotals([...touched]);
  return counts;
}

/** One scheduler pass for sequences. Sends nothing (and claims nothing) while the mail service is not configured. */
export async function runSequenceTick(deadline: number, send?: SequenceSender) {
  const enrolled = await autoEnroll();
  if (!send && !getResend()) return { enrolled, skipped: "mail service not configured" as const };
  return { enrolled, ...(await sendDueSteps(deadline, send)) };
}

/** Development only (production schema changes go through managed publishing): additive and idempotent. */
export async function migrateNewsletterSequences() {
  await pool.query(`ALTER TABLE newsletter_sequences ADD COLUMN IF NOT EXISTS auto_enroll_since timestamp`);
  await pool.query(`ALTER TABLE newsletter_sequence_enrollments
    ADD COLUMN IF NOT EXISTS attempts integer NOT NULL DEFAULT 0, ADD COLUMN IF NOT EXISTS last_error text`);
  await pool.query(`CREATE UNIQUE INDEX IF NOT EXISTS newsletter_sequence_enrollment_uniq
    ON newsletter_sequence_enrollments (sequence_id, subscriber_id)`);
}
