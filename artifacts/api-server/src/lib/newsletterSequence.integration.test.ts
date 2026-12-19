import assert from "node:assert/strict";
import crypto from "node:crypto";
import test, { after, before } from "node:test";
import { pool } from "@workspace/db";
import {
  autoEnroll, enrollSubscribers, MAX_ATTEMPTS, migrateNewsletterSequences, renderSequenceHtml, sendDueSteps,
  type SequenceMail,
} from "./newsletterSequence";
import { unsubscribeToken, verifyUnsubscribeToken } from "./newsletterUnsubscribe";

const key = `seq-test-${crypto.randomUUID()}`;
const sequenceIds: number[] = [];

before(async () => {
  assert.notEqual(process.env.NODE_ENV, "production");
  assert.notEqual(process.env.REPLIT_DEPLOYMENT, "1");
  await migrateNewsletterSequences();
});
after(async () => {
  await pool.query(`DELETE FROM newsletter_sequences WHERE id = ANY($1::int[])`, [sequenceIds]);
  await pool.query(`DELETE FROM newsletter_subscribers WHERE email LIKE $1`, [`${key}%`]);
  await pool.end();
});

async function sequence(name: string, delays: number[], options: { active?: boolean; autoTags?: string[] } = {}) {
  const { rows: [q] } = await pool.query(
    `INSERT INTO newsletter_sequences (name, is_active, auto_enroll, auto_enroll_tags, auto_enroll_since)
     VALUES ($1, $2, $3, $4, CASE WHEN $3 THEN now() END) RETURNING id`,
    [`${key}-${name}`, options.active ?? true, Boolean(options.autoTags), options.autoTags ?? []]);
  sequenceIds.push(q.id);
  for (const [i, delay] of delays.entries()) {
    await pool.query(`INSERT INTO newsletter_sequence_steps (sequence_id, step_order, delay_days, subject, html_content) VALUES ($1,$2,$3,$4,$5)`,
      [q.id, i + 1, delay, `第 ${i + 1} 封 {{name}}`, `<p>嗨 {{name}}，這是第 ${i + 1} 封</p>`]);
  }
  return q.id as number;
}
async function subscriber(name: string, tags: string[], status = "subscribed") {
  const { rows: [s] } = await pool.query(`INSERT INTO newsletter_subscribers (email, name, tags, status) VALUES ($1,$2,$3,$4) RETURNING id, email`,
    [`${key}-${name}@example.invalid`, name, tags, status]);
  return s as { id: number; email: string };
}
async function enrollment(sequenceId: number, subscriberId: number) {
  const { rows: [e] } = await pool.query(`SELECT * FROM newsletter_sequence_enrollments WHERE sequence_id=$1 AND subscriber_id=$2`, [sequenceId, subscriberId]);
  return e;
}
const makeDue = (sequenceId: number) => pool.query(
  `UPDATE newsletter_sequence_enrollments SET next_send_at=(now() AT TIME ZONE 'UTC') - interval '1 minute' WHERE sequence_id=$1 AND status='active'`, [sequenceId]);
function outbox(failFor?: string) {
  const sent: SequenceMail[] = [];
  const send = async (mail: SequenceMail) => {
    if (failFor && mail.to === failFor) throw new Error("mailbox unavailable");
    sent.push(mail); return `fake-${sent.length}`;
  };
  return { sent, send };
}
const run = (send: (mail: SequenceMail) => Promise<string | null>) => sendDueSteps(Date.now() + 30_000, send, 0);

test("unsubscribe links are tied to one subscriber", () => {
  const token = unsubscribeToken(42);
  assert.equal(verifyUnsubscribeToken(token), 42);
  assert.equal(verifyUnsubscribeToken(token.replace(/^42/, "43")), null);
  assert.equal(verifyUnsubscribeToken(`${token}x`), null);
  assert.equal(verifyUnsubscribeToken(unsubscribeToken(0)), null, "the link in a test mail unsubscribes nobody");
  assert.equal(verifyUnsubscribeToken(undefined), null);
});

test("names are escaped and every mail carries the unsubscribe link", () => {
  const html = renderSequenceHtml("<p>嗨 {{ name }} ({{email}})</p>", { name: "<b>王</b>", email: "a@example.invalid" }, "https://example.invalid/u");
  assert.ok(html.includes("嗨 &lt;b&gt;王&lt;/b&gt; (a@example.invalid)"));
  assert.ok(html.includes('href="https://example.invalid/u"'));
  assert.ok(renderSequenceHtml("{{name}}", { name: null, email: "a@example.invalid" }, "x").startsWith("朋友"));
});

test("a sequence sends each step once, in order, after its delay, and stops for people who unsubscribe", async () => {
  const tag = `${key}-drip`;
  const id = await sequence("drip", [0, 2, 0], { active: false });
  const a = await subscriber("a", [tag]);
  const b = await subscriber("b", [tag]);
  await subscriber("gone", [tag], "unsubscribed");

  assert.deepEqual(await enrollSubscribers(id, { tags: [tag] }), { enrolled: 2, skipped: 0 });
  assert.deepEqual(await enrollSubscribers(id, { tags: [tag] }), { enrolled: 0, skipped: 2 }, "nobody is enrolled twice");

  const box = outbox();
  await run(box.send);
  assert.equal(box.sent.length, 0, "a switched-off sequence sends nothing");

  await pool.query(`UPDATE newsletter_sequences SET is_active=true WHERE id=$1`, [id]);
  await run(box.send);
  assert.deepEqual(box.sent.map(m => m.to).sort(), [a.email, b.email].sort());
  assert.equal(box.sent[0].subject, `第 1 封 ${box.sent[0].to === a.email ? "a" : "b"}`);
  assert.ok(box.sent[0].html.includes("/api/newsletter/unsubscribe?t="));
  let ea = await enrollment(id, a.id);
  assert.equal(ea.current_step, 1);
  const { rows: [wait] } = await pool.query(
    `SELECT extract(epoch FROM next_send_at - (now() AT TIME ZONE 'UTC')) / 3600 AS hours FROM newsletter_sequence_enrollments WHERE id=$1`, [ea.id]);
  assert.ok(Number(wait.hours) > 47 && Number(wait.hours) <= 48, "the next step is two days away");

  await run(box.send);
  assert.equal(box.sent.length, 2, "the second step waits for its delay");

  await pool.query(`UPDATE newsletter_subscribers SET status='unsubscribed' WHERE id=$1`, [b.id]);
  await makeDue(id);
  const counts = await run(box.send);
  assert.equal(counts.cancelled, 1);
  assert.deepEqual(box.sent.slice(2).map(m => m.subject), ["第 2 封 a", "第 3 封 a"], "a zero-day step follows in the same pass");
  ea = await enrollment(id, a.id);
  assert.equal(ea.status, "completed");
  assert.equal(ea.current_step, 3);
  assert.ok(ea.completed_at);
  assert.equal((await enrollment(id, b.id)).status, "cancelled");

  const { rows: [totals] } = await pool.query(`SELECT total_enrolled, total_completed FROM newsletter_sequences WHERE id=$1`, [id]);
  assert.deepEqual([totals.total_enrolled, totals.total_completed], [2, 1]);
  const { rows: [logs] } = await pool.query(
    `SELECT count(*)::int AS n FROM newsletter_send_logs WHERE subscriber_id=$1 AND status='sent' AND sequence_step_id IS NOT NULL`, [a.id]);
  assert.equal(logs.n, 3);

  await makeDue(id);
  await run(box.send);
  assert.equal(box.sent.length, 4, "a finished sequence sends nothing more");
});

test("a step already logged as sent is not sent again", async () => {
  const id = await sequence("resume", [0, 1]);
  const s = await subscriber("resume", []);
  await enrollSubscribers(id, { subscriberIds: [s.id] });
  const { rows: [step] } = await pool.query(`SELECT id FROM newsletter_sequence_steps WHERE sequence_id=$1 ORDER BY step_order LIMIT 1`, [id]);
  // As if the worker stopped right after the mail went out.
  await pool.query(`INSERT INTO newsletter_send_logs (sequence_step_id, subscriber_id, email, status) VALUES ($1,$2,$3,'sent')`, [step.id, s.id, s.email]);
  const box = outbox();
  await run(box.send);
  assert.equal(box.sent.length, 0);
  assert.equal((await enrollment(id, s.id)).current_step, 1);
});

test("a failing address is retried, then paused, without holding up the others", async () => {
  const id = await sequence("fail", [0]);
  const bad = await subscriber("bad", []);
  const good = await subscriber("good", []);
  await enrollSubscribers(id, { subscriberIds: [bad.id, good.id] });
  const box = outbox(bad.email);
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    await makeDue(id);
    await run(box.send);
    const e = await enrollment(id, bad.id);
    assert.equal(e.attempts, attempt);
    assert.equal(e.last_error, "mailbox unavailable");
    assert.equal(e.status, attempt < MAX_ATTEMPTS ? "active" : "paused");
  }
  assert.deepEqual(box.sent.map(m => m.to), [good.email]);
  assert.equal((await enrollment(id, good.id)).status, "completed");
  await makeDue(id);
  await run(box.send);
  assert.equal((await enrollment(id, bad.id)).attempts, MAX_ATTEMPTS, "a paused enrolment is left alone");
});

test("auto-enrolment takes new subscribers with a matching tag, not the existing list", async () => {
  const tag = `${key}-auto`;
  const old = await subscriber("old", [tag]);
  await pool.query(`UPDATE newsletter_subscribers SET created_at = now() - interval '1 day' WHERE id=$1`, [old.id]);
  const id = await sequence("auto", [0], { autoTags: [tag] });
  const empty = await sequence("auto-no-steps", [], { autoTags: [tag] });
  const fresh = await subscriber("fresh", [tag, "其他"]);
  const other = await subscriber("other", ["其他"]);

  await autoEnroll();
  assert.ok(await enrollment(id, fresh.id));
  assert.equal(await enrollment(id, old.id), undefined, "people who were already on the list are added by hand");
  assert.equal(await enrollment(id, other.id), undefined);
  assert.equal(await enrollment(empty, fresh.id), undefined, "a sequence with no steps enrols nobody");
  await autoEnroll();
  const { rows: [n] } = await pool.query(`SELECT count(*)::int AS n FROM newsletter_sequence_enrollments WHERE sequence_id=$1`, [id]);
  assert.equal(n.n, 1);
  await assert.rejects(enrollSubscribers(empty, { all: true }), /還沒有任何步驟/);
});
