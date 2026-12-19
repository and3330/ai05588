import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { pool } from "@workspace/db";
import { courseAudienceMembers, parseCourseIds, splitCourseAudience, listAudienceCourses } from "./newsletterCourseAudience";
import { campaignAudience, migrateNewsletterApproval } from "./newsletterSend";

const tag = `nlca${Date.now()}`;
const mail = (n: string) => `${tag}-${n}@example.test`;
let courseA = 0, courseB = 0, campaignId = 0;
const users: Record<string, number> = {};

async function user(key: string, stage = "paid") {
  const { rows: [r] } = await pool.query(
    `INSERT INTO users(name,email,password_hash,lifecycle_stage) VALUES($1,$2,'x',$3) RETURNING id`,
    [`學員${key}`, key === "upper" ? mail(key).toUpperCase() : mail(key), stage]);
  users[key] = r.id;
  return r.id as number;
}
const enroll = (userId: number, courseId: number) =>
  pool.query(`INSERT INTO course_enrollments(user_id,course_id) VALUES($1,$2)`, [userId, courseId]);
const timed = (userId: number, courseId: number, kind: string, from: string, to: string) =>
  pool.query(`INSERT INTO timed_course_access(id,user_id,course_id,kind,source_key,plan_code,starts_at,expires_at)
    VALUES($1,$2,$3,$4,$1,'test',now() + $5::interval, now() + $6::interval)`,
    [`${tag}-${userId}-${kind}-${from}`, userId, courseId, kind, from, to]);

before(async () => {
  await migrateNewsletterApproval();
  const c = async (s: string) => (await pool.query(
    `INSERT INTO courses(slug,title) VALUES($1,$2) RETURNING id`, [`${tag}-${s}`, `測試課 ${s}`])).rows[0].id as number;
  courseA = await c("a"); courseB = await c("b");
  await enroll(await user("owner"), courseA);
  await enroll(await user("upper"), courseA);
  await enroll(await user("both"), courseA); await enroll(users.both, courseB);
  await enroll(await user("other"), courseB);
  await timed(await user("recordings"), courseA, "recordings", "-1 day", "1 day");
  await timed(await user("expired"), courseA, "recordings", "-2 days", "-1 day");
  await timed(await user("gift"), courseA, "monthly_live", "-1 day", "1 day");
  await enroll(await user("blocked", "blacklist"), courseA);
  await enroll(await user("unsub"), courseA);
  await enroll(await user("subscribed"), courseA);
  await user("nobody");
  await pool.query(`INSERT INTO newsletter_subscribers(email,status) VALUES($1,'unsubscribed'),($2,'subscribed')`,
    [mail("unsub"), mail("subscribed")]);
  campaignId = (await pool.query(
    `INSERT INTO newsletter_campaigns(name,subject,target_course_ids) VALUES($1,'s',$2) RETURNING id`, [tag, [courseA]])).rows[0].id;
});

after(async () => {
  const ids = Object.values(users);
  await pool.query(`DELETE FROM newsletter_campaigns WHERE id=$1`, [campaignId]);
  await pool.query(`DELETE FROM newsletter_subscribers WHERE email LIKE $1`, [`${tag}-%`]);
  await pool.query(`DELETE FROM timed_course_access WHERE user_id = ANY($1::int[])`, [ids]);
  await pool.query(`DELETE FROM course_enrollments WHERE user_id = ANY($1::int[])`, [ids]);
  await pool.query(`DELETE FROM users WHERE id = ANY($1::int[])`, [ids]);
  await pool.query(`DELETE FROM courses WHERE id = ANY($1::int[])`, [[courseA, courseB]]);
  await pool.end();
});

const emails = (list: { email: string }[]) => list.map(m => m.email).sort();

test("course ids are positive integers, de-duplicated", () => {
  assert.deepEqual(parseCourseIds("3,3,5"), [3, 5]);
  assert.deepEqual(parseCourseIds([2, "4"]), [2, 4]);
  assert.deepEqual(parseCourseIds(undefined), []);
  assert.equal(parseCourseIds("1,x"), null);
  assert.equal(parseCourseIds([0]), null);
  assert.equal(parseCourseIds({}), null);
});

test("audience is the current owners of the course", async () => {
  const members = await courseAudienceMembers([courseA]);
  assert.deepEqual(emails(members), ["both", "owner", "recordings", "subscribed", "unsub", "upper"].map(mail).sort());
  const { recipients, optedOut } = splitCourseAudience(members);
  assert.deepEqual(emails(optedOut), [mail("unsub")]);
  assert.equal(recipients.length, 5);
  assert.ok(recipients.find(m => m.email === mail("subscribed"))?.subscriberId);
  assert.equal(recipients.find(m => m.email === mail("owner"))?.subscriberId, null);
});

test("several courses reach each member once", async () => {
  const members = await courseAudienceMembers([courseA, courseB]);
  assert.equal(members.filter(m => m.email === mail("both")).length, 1);
  assert.ok(members.some(m => m.email === mail("other")));
  assert.deepEqual(await courseAudienceMembers([]), []);
});

test("course list counts owners", async () => {
  const list = await listAudienceCourses();
  assert.equal(list.find(c => c.id === courseA)?.students, 6);
  assert.equal(list.find(c => c.id === courseB)?.students, 2);
});

test("a course campaign sends to owners, skips opted-out and already-sent", async () => {
  const campaign = { id: campaignId, targetTags: ["ignored"], targetCourseIds: [courseA] };
  const first = await campaignAudience(campaign);
  assert.equal(first.total, 5);
  assert.deepEqual(emails(first.pending), ["both", "owner", "recordings", "subscribed", "upper"].map(mail).sort());
  await pool.query(`INSERT INTO newsletter_send_logs(campaign_id,email,status) VALUES($1,$2,'sent')`, [campaignId, mail("owner")]);
  const second = await campaignAudience(campaign);
  assert.equal(second.total, 5);
  assert.equal(second.pending.length, 4);
  assert.ok(!second.pending.some(m => m.email === mail("owner")));
});
