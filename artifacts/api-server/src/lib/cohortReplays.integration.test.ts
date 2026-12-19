import test, { after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { AddressInfo } from "node:net";
import express from "express";

const hasDb = Boolean(process.env.DATABASE_URL);
const cleanup: Array<() => Promise<unknown>> = [];
after(async () => { for (const fn of cleanup.reverse()) await fn().catch(() => undefined); });

test("class recordings reach only learners with a confirmed seat in that cohort", async (t) => {
  if (!hasDb || process.env.NODE_ENV === "production") { t.skip("DATABASE_URL (development) is required for integration coverage"); return; }
  process.env.CORS_ORIGIN = "http://replay.test";
  const [{ db, pool }, s, { eq, inArray }, { default: router }] = await Promise.all([
    import("@workspace/db"), import("@workspace/db/schema"), import("drizzle-orm"), import("../routes/cohortReplays"),
  ]);
  cleanup.push(() => pool.end());

  // ---------- fixtures ----------
  const tag = randomUUID();
  const person = async (label: string, role: "student" | "admin" | "sub_admin" = "student") => (await db.insert(s.usersTable)
    .values({ name: label, email: `${label}-${tag}@example.invalid`, passwordHash: "not-login", role }).returning())[0];
  const [admin, subAdmin, amy, ben, cat, dan, eve, fay] = await Promise.all([
    person("admin", "admin"), person("sub", "sub_admin"), person("amy"), person("ben"), person("cat"), person("dan"), person("eve"), person("fay"),
  ]);
  const users = [admin, subAdmin, amy, ben, cat, dan, eve, fay];
  const [course, otherCourse] = await db.insert(s.coursesTable).values([
    { slug: `replay-${tag}`, title: "Replay fixture" }, { slug: `replay-other-${tag}`, title: "Other fixture" },
  ]).returning();
  const base = { courseId: course.id, name: "A 梯", location: "Venue", capacity: 30, status: "closed" as const,
    signupDeadline: new Date("2020-01-01"), sessions: [{ startsAt: "2020-02-01T01:00:00.000Z", endsAt: "2020-02-01T09:00:00.000Z" }] };
  const [a, b, other] = await db.insert(s.physicalCohortsTable).values([
    base, { ...base, name: "B 梯" }, { ...base, name: "別門課的梯次", courseId: otherCourse.id },
  ]).returning();
  const seat = async (user: typeof amy, cohort: typeof a, extra: Record<string, unknown> = {}) => {
    const id = randomUUID();
    await db.insert(s.cohortRegistrationsTable).values({
      id, reference: id, cohortId: cohort.id, userId: user.id, mode: "existing", gateway: "ecpay", amountTwd: 1500,
      expiresAt: new Date("2099-01-01"), status: "confirmed", paymentStatus: "paid", name: user.name, email: user.email,
      snapshot: { courseId: cohort.courseId, courseSlug: "x", courseTitle: "x", cohortName: cohort.name, location: cohort.location,
        sessions: cohort.sessions, priceTwd: 1500, signupDeadline: cohort.signupDeadline.toISOString(), version: 1, timezone: "Asia/Taipei" },
      ...extra,
    });
    return id;
  };
  cleanup.push(async () => {
    await db.delete(s.cohortRegistrationsTable).where(inArray(s.cohortRegistrationsTable.userId, users.map(u => u.id)));
    await db.delete(s.physicalCohortsTable).where(inArray(s.physicalCohortsTable.id, [a.id, b.id, other.id])); // recordings go with them
    await db.delete(s.coursesTable).where(inArray(s.coursesTable.id, [course.id, otherCourse.id]));
    await db.delete(s.usersTable).where(inArray(s.usersTable.id, users.map(u => u.id)));
  });
  const amySeat = await seat(amy, a);                                                    // confirmed in A
  await seat(ben, b);                                                                    // confirmed in B
  await seat(cat, a, { status: "held", paymentStatus: "pending" });                      // has not paid
  await seat(dan, a, { status: "needs_review", needsReview: true });                     // waiting for manual review
  await seat(eve, a, { status: "cancelled" });                                           // cancelled
  await seat(fay, a, { status: "expired", paymentStatus: "pending" });                   // hold ran out
  await seat(amy, other);                                                                // Amy also sat in another course's class

  // ---------- app with a stand-in for the login session ----------
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    const id = Number(req.get("x-test-user"));
    (req as unknown as { session: { userId?: number } }).session = id ? { userId: id } : {};
    next();
  });
  app.use("/api", router);
  const server = app.listen(0);
  cleanup.push(() => new Promise(resolve => server.close(resolve)));
  const origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const call = async (user: { id: number } | null, method: string, path: string, body?: unknown, sameOrigin = true) => {
    const res = await fetch(`${origin}/api${path}`, {
      method,
      headers: { ...(user ? { "x-test-user": String(user.id) } : {}), ...(sameOrigin ? { origin: "http://replay.test" } : {}),
        ...(body !== undefined ? { "content-type": "application/json" } : {}) },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    return { status: res.status, body: text ? JSON.parse(text) : null };
  };
  const mine = async (user: { id: number }, slug?: string) =>
    (await call(user, "GET", `/cohort-replays/me${slug ? `?courseSlug=${encodeURIComponent(slug)}` : ""}`)).body.cohorts as Array<{ cohortId: number; cohortName: string; replays: Array<{ id: number; title: string; vimeoUrl: string }> }>;

  // ---------- who may manage ----------
  const link = (n: number) => `https://vimeo.com/90000000${n}`;
  assert.equal((await call(null, "POST", `/admin/cohorts/${a.id}/replays`, { title: "x", vimeoUrl: link(1) })).status, 401);
  assert.equal((await call(amy, "POST", `/admin/cohorts/${a.id}/replays`, { title: "x", vimeoUrl: link(1) })).status, 403);
  assert.equal((await call(amy, "GET", `/admin/cohorts/${a.id}/replays`)).status, 403);
  assert.equal((await call(amy, "GET", "/admin/cohort-replay-counts")).status, 403);
  assert.equal((await call(admin, "POST", `/admin/cohorts/${a.id}/replays`, { title: "x", vimeoUrl: link(1) }, false)).status, 403, "cross-site write");
  assert.equal((await db.select().from(s.cohortReplaysTable).where(eq(s.cohortReplaysTable.cohortId, a.id))).length, 0);

  // ---------- admin adds recordings ----------
  const add = async (cohort: typeof a, title: string, vimeoUrl: string, by = admin) => {
    const res = await call(by, "POST", `/admin/cohorts/${cohort.id}/replays`, { title, vimeoUrl });
    assert.equal(res.status, 201, JSON.stringify(res.body));
    return res.body.replay as { id: number; sortOrder: number; vimeoUrl: string; isPublished: boolean };
  };
  const a1 = await add(a, "A 第一天", "https://player.vimeo.com/video/900000001?h=abcdef0123");
  const a2 = await add(a, "A 第二天", link(2), subAdmin);
  const b1 = await add(b, "B 第一天", link(3));
  await add(other, "別門課", link(4));
  assert.equal(a1.vimeoUrl, "https://vimeo.com/900000001/abcdef0123");
  assert.deepEqual([a1.sortOrder, a2.sortOrder, a1.isPublished], [1, 2, true]);
  assert.equal((await call(admin, "POST", `/admin/cohorts/${a.id}/replays`, { title: "重複", vimeoUrl: link(2) })).status, 409);
  assert.equal((await call(admin, "POST", `/admin/cohorts/${a.id}/replays`, { title: "不是 Vimeo", vimeoUrl: "https://example.com/v" })).status, 400);
  assert.equal((await call(admin, "POST", `/admin/cohorts/999999999/replays`, { title: "x", vimeoUrl: link(5) })).status, 404);
  assert.equal((await call(admin, "GET", `/admin/cohorts/abc/replays`)).status, 400);
  const counts = (await call(admin, "GET", "/admin/cohort-replay-counts")).body.counts;
  assert.deepEqual([counts[a.id], counts[b.id]], [2, 1]);

  // ---------- what each learner gets ----------
  assert.equal((await call(null, "GET", "/cohort-replays/me")).status, 401);
  const amyAll = await mine(amy);
  assert.deepEqual(amyAll.map(c => c.cohortName).sort(), ["A 梯", "別門課的梯次"].sort());
  const amyCourse = await mine(amy, course.slug);
  assert.deepEqual(amyCourse.map(c => c.cohortId), [a.id]);
  assert.deepEqual(amyCourse[0].replays.map(r => r.title), ["A 第一天", "A 第二天"]);
  assert.deepEqual((await mine(ben)).map(c => [c.cohortId, c.replays.map(r => r.id)]), [[b.id, [b1.id]]], "Ben sees only cohort B");
  for (const outsider of [cat, dan, eve, fay]) assert.deepEqual(await mine(outsider), [], outsider.name);
  const benSeen = JSON.stringify(await mine(ben));
  assert.ok(!benSeen.includes("900000001") && !benSeen.includes("900000002"), "no link of cohort A leaks to cohort B");

  // ---------- order, hide, edit ----------
  assert.equal((await call(admin, "POST", `/admin/cohorts/${a.id}/replays/order`, { ids: [a2.id, b1.id] })).status, 400, "another cohort's recording");
  const reordered = await call(admin, "POST", `/admin/cohorts/${a.id}/replays/order`, { ids: [a2.id, a1.id] });
  assert.deepEqual(reordered.body.replays.map((r: { id: number }) => r.id), [a2.id, a1.id]);
  assert.deepEqual((await mine(amy, course.slug))[0].replays.map(r => r.id), [a2.id, a1.id]);

  assert.equal((await call(amy, "PATCH", `/admin/cohort-replays/${a1.id}`, { isPublished: false })).status, 403);
  assert.equal((await call(admin, "PATCH", `/admin/cohort-replays/${a1.id}`, { isPublished: false })).status, 200);
  assert.deepEqual((await mine(amy, course.slug))[0].replays.map(r => r.id), [a2.id], "a hidden recording is not sent to learners");
  assert.equal((await call(admin, "GET", `/admin/cohorts/${a.id}/replays`)).body.replays.length, 2, "cohort management still lists it");
  assert.equal((await call(admin, "PATCH", `/admin/cohort-replays/${a1.id}`, { vimeoUrl: link(2) })).status, 409);
  assert.equal((await call(admin, "PATCH", `/admin/cohort-replays/${a1.id}`, {})).status, 400);
  const edited = await call(admin, "PATCH", `/admin/cohort-replays/${a2.id}`, { title: "A 第二天（下午）", vimeoUrl: "https://vimeo.com/manage/videos/900000009" });
  assert.deepEqual([edited.body.replay.title, edited.body.replay.vimeoUrl], ["A 第二天（下午）", "https://vimeo.com/900000009"]);

  // ---------- a moved or cancelled seat ----------
  await db.update(s.cohortRegistrationsTable).set({ cohortId: b.id }).where(eq(s.cohortRegistrationsTable.id, amySeat));
  assert.deepEqual((await mine(amy, course.slug)).map(c => c.cohortId), [b.id], "after a transfer the learner follows the new cohort");
  await db.update(s.cohortRegistrationsTable).set({ status: "cancelled" }).where(eq(s.cohortRegistrationsTable.id, amySeat));
  assert.deepEqual(await mine(amy, course.slug), []);

  // ---------- delete ----------
  assert.equal((await call(amy, "DELETE", `/admin/cohort-replays/${b1.id}`)).status, 403);
  assert.equal((await call(admin, "DELETE", `/admin/cohort-replays/${b1.id}`, undefined, false)).status, 403);
  assert.equal((await call(admin, "DELETE", `/admin/cohort-replays/${b1.id}`)).status, 204);
  assert.equal((await call(admin, "DELETE", `/admin/cohort-replays/${b1.id}`)).status, 404);
  assert.deepEqual(await mine(ben), [], "a cohort with no recordings left is not listed");
});
