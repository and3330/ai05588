import assert from "node:assert/strict";
import test, { after } from "node:test";
import crypto from "node:crypto";
import { eq } from "drizzle-orm";
import { getCourseStudentRoster } from "./courseStudentRoster";
import { GetAdminCourseStudentsResponse } from "@workspace/api-zod";

after(async () => { const { pool } = await import("@workspace/db"); await pool.end(); });
test("course roster respects actual access, independent periods, scoping and pagination (rollback)", async () => {
  assert.notEqual(process.env.NODE_ENV, "production");
  assert.notEqual(process.env.REPLIT_DEPLOYMENT, "1");
  const [{ db }, s] = await Promise.all([import("@workspace/db"), import("@workspace/db/schema")]);
  const rollback = Symbol("rollback");
  const tag = crypto.randomUUID();
  try {
    await db.transaction(async tx => {
      const [course, other] = await tx.insert(s.coursesTable).values([
        { slug: `roster-${tag}`, title: "Roster fixture" }, { slug: `other-${tag}`, title: "Other fixture" },
      ]).returning();
      const lessons = await tx.insert(s.lessonsTable).values([
        { courseId: course.id, slug: "recording", lessonNumber: 1, title: "Recording", summary: "", duration: "", tierRequired: "full" as const },
        { courseId: course.id, slug: "live", lessonNumber: 2, title: "Live", summary: "", duration: "", contentKind: "monthly_live" as const },
      ]).returning();
      const people = await tx.insert(s.usersTable).values(Array.from({ length: 24 }, (_, i) => ({
        name: i === 0 ? "Literal%_Person" : `Person ${i}`,
        email: `roster-${i}-${tag}@example.invalid`, passwordHash: "fixture-not-real", courseTier: "full" as const,
        membershipExpiresAt: new Date("2000-01-01"),
      }))).returning();
      // The roster lists paying students only, so everyone expected on it has a completed purchase of the course.
      await tx.insert(s.purchasesTable).values([
        ...people.slice(0, 23).map(p => ({ userId: p.id, productName: "Fixture", amount: 100, status: "completed" as const, planCode: course.slug })),
        { userId: people[23].id, productName: "Fixture", amount: 100, status: "completed" as const, planCode: other.slug },
      ]);
      // 20 permanent students; expired membership date must NOT disable course rights.
      await tx.insert(s.courseEnrollmentsTable).values(people.slice(0, 20).map(p => ({ courseId: course.id, userId: p.id })));
      await tx.insert(s.courseEnrollmentsTable).values({ courseId: other.id, userId: people[23].id });
      // Scoped access must not inherit this account's global full tier.
      await tx.update(s.courseEnrollmentsTable).set({ accessMode: "scoped" }).where(eq(s.courseEnrollmentsTable.userId, people[18].id));
      await tx.insert(s.courseAccessEntitlementsTable).values({
        userId: people[18].id, courseId: course.id, levelCode: "one", levelTitle: "One lesson",
        lessonIds: [lessons[0].id], planCode: "fixture", sourceKey: "fixture",
      });
      await tx.update(s.usersTable).set({ courseTier: "none" }).where(eq(s.usersTable.id, people[19].id));
      const start = new Date(Date.now() - 86400_000), end = new Date(Date.now() + 86400_000);
      await tx.insert(s.timedCourseAccessTable).values([
        { id: crypto.randomUUID(), courseId: course.id, userId: people[0].id, kind: "monthly_live", sourceKey: "expired", planCode: "fixture", startsAt: new Date("2000-01-01"), expiresAt: new Date("2001-01-01") },
        { id: crypto.randomUUID(), courseId: course.id, userId: people[20].id, kind: "recordings", sourceKey: "active", planCode: "fixture", startsAt: start, expiresAt: end, lessonIds: [lessons[0].id] },
        { id: crypto.randomUUID(), courseId: course.id, userId: people[20].id, kind: "monthly_live", sourceKey: "future", planCode: "fixture", startsAt: new Date(Date.now() + 86400_000), expiresAt: new Date(Date.now() + 172800_000) },
        { id: crypto.randomUUID(), courseId: course.id, userId: people[21].id, kind: "recordings", sourceKey: "expired", planCode: "fixture", startsAt: new Date("2000-01-01"), expiresAt: new Date("2001-01-01") },
      ]);
      const [cohort] = await tx.insert(s.physicalCohortsTable).values({
        courseId: course.id, name: "Roster cohort", location: "Zoom", deliveryMode: "live", capacity: 20,
        status: "open", signupDeadline: end, sessions: [
          { startsAt: new Date(Date.now() + 172800_000).toISOString(), endsAt: new Date(Date.now() + 180000_000).toISOString() },
        ],
      }).returning();
      const [order] = await tx.insert(s.ordersTable).values({
        userId: people[22].id, orderNumber: `roster-${tag}`, productName: "Fixture", amount: 1, status: "paid",
      }).returning();
      const [bundle] = await tx.insert(s.courseBundlesTable).values({
        id: crypto.randomUUID(), userId: people[22].id, orderId: order.id, gateway: "stripe",
        reference: `bundle-${tag}`, amountTwd: 1, items: [], requestKey: tag,
        status: "confirmed", paymentStatus: "paid", name: people[22].name, email: people[22].email, expiresAt: end,
      }).returning();
      await tx.insert(s.courseSeatEntitlementsTable).values({
        id: crypto.randomUUID(), bundleId: bundle.id, planCode: "fixture", userId: people[22].id,
        courseId: course.id, courseSlug: course.slug, courseTitle: course.title, deliveryMode: "physical",
      });
      await tx.insert(s.cohortRegistrationsTable).values({
        id: crypto.randomUUID(), cohortId: cohort.id, userId: people[22].id, mode: "standalone", gateway: "stripe",
        reference: `fixture-${tag}`, amountTwd: 1, expiresAt: new Date("2001-01-01"), snapshot: {
          courseId: course.id, courseSlug: course.slug, courseTitle: course.title,
          cohortName: cohort.name, location: "Zoom", sessions: [], deliveryMode: "live",
          timezone: "Asia/Taipei", priceTwd: 1, signupDeadline: end.toISOString(), version: 1,
        }, name: people[22].name, email: people[22].email,
      });
      const first = GetAdminCourseStudentsResponse.parse(await getCourseStudentRoster(tx, course.id, "", 1));
      assert.equal(first.total, 23);
      assert.equal(first.students.length, 20);
      assert.equal(first.students[0].allowedLessonCount, 2);
      assert.equal(first.students[0].permanent?.mode, "legacy");
      assert.equal(first.students[0].timedRights[0].status, "expired");
      assert.equal(first.students[18].allowedLessonCount, 1);
      assert.deepEqual(first.students[18].permanent?.levels, ["One lesson"]);
      assert.equal(first.students[19].enrolled, true);
      assert.equal(first.students[19].allowedLessonCount, 0);
      const second = await getCourseStudentRoster(tx, course.id, "", 2);
      assert.equal(second.students.length, 3);
      assert.equal(second.students[0].enrolled, true);
      assert.equal(second.students[0].permanent, null);
      assert.equal(second.students[0].allowedLessonCount, 1);
      assert.deepEqual(new Set(second.students[0].timedRights.map(t => t.status)), new Set(["active", "upcoming"]));
      assert.equal(second.students[1].enrolled, false);
      assert.equal(second.students[1].allowedLessonCount, 0);
      assert.equal(second.students[2].enrolled, false);
      assert.equal(second.students[2].registrations[0].status, "expired");
      assert.equal(second.students[2].seats[0].registrationId, null);
      assert.equal(second.students[2].seats[0].deliveryMode, "physical");
      assert.equal((await getCourseStudentRoster(tx, course.id, people[20].email.toUpperCase(), 1)).total, 1);
      assert.equal((await getCourseStudentRoster(tx, course.id, "%_", 1)).total, 1);
      assert.equal((await getCourseStudentRoster(tx, course.id, "no-such-person", 1)).total, 0);
      assert.equal((await getCourseStudentRoster(tx, course.id, "", 5)).students.length, 0);
      assert.equal((await getCourseStudentRoster(tx, other.id, "", 1)).total, 1);
      throw rollback;
    });
  } catch (error) { if (error !== rollback) throw error; }
});
