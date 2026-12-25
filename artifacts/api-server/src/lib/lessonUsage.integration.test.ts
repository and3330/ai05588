import assert from "node:assert/strict";
import test, { after } from "node:test";
import crypto from "node:crypto";
import { asc, eq } from "drizzle-orm";
import { countCourseLearners, deleteLessonIfUnused, getCourseLessonUsage, lessonDeleteBlock } from "./lessonUsage";

after(async () => { const { pool } = await import("@workspace/db"); await pool.end(); });
test("a unit any learner data refers to is never deleted; an unused one goes and the numbering closes up (rollback)", async () => {
  assert.notEqual(process.env.NODE_ENV, "production");
  assert.notEqual(process.env.REPLIT_DEPLOYMENT, "1");
  const [{ db }, s] = await Promise.all([import("@workspace/db"), import("@workspace/db/schema")]);
  const rollback = Symbol("rollback");
  const tag = crypto.randomUUID();
  try {
    await db.transaction(async (tx) => {
      const [course, other] = await tx.insert(s.coursesTable).values([{ slug: `usage-${tag}`, title: "Usage" }, { slug: `usage-other-${tag}`, title: "Other" }]).returning();
      const make = (courseId: number, numbers: number[]) => tx.insert(s.lessonsTable).values(numbers.map((n) => ({ courseId, slug: `${tag}-${courseId}-${n}`, lessonNumber: n, title: `L${n}`, summary: "s", duration: "1" }))).returning();
      // 1 進度、2 作業、3 等級、4 已開通權限、5 限時權限、6 沒人用、7 後面的單元
      const [progress, homework, level, entitled, timed, unused, last] = await make(course.id, [1, 2, 3, 4, 5, 6, 7]);
      const [untouched] = await make(other.id, [3]);
      const people = await tx.insert(s.usersTable).values([0, 1, 2].map((i) => ({ name: `P${i}`, email: `usage-${i}-${tag}@example.invalid`, passwordHash: "fixture-not-real" }))).returning();
      await tx.insert(s.lessonProgressTable).values({ userId: people[0].id, lessonId: progress.id });
      await tx.insert(s.assignmentsTable).values({ userId: people[0].id, lessonId: homework.id, currentWork: "x" });
      await tx.insert(s.courseAccessLevelsTable).values([
        { courseId: course.id, code: "basic", title: "基礎", lessonIds: [level.id] },
        { courseId: course.id, code: "old", title: "封存", lessonIds: [unused.id], archivedAt: new Date() },
      ]);
      await tx.insert(s.courseEnrollmentsTable).values(people.slice(0, 2).map((p) => ({ courseId: course.id, userId: p.id })));
      await tx.insert(s.courseAccessEntitlementsTable).values({ userId: people[1].id, courseId: course.id, levelCode: "basic", levelTitle: "基礎", lessonIds: [entitled.id], planCode: "f", sourceKey: "f" });
      await tx.insert(s.timedCourseAccessTable).values({ id: crypto.randomUUID(), courseId: course.id, userId: people[2].id, kind: "recordings", sourceKey: "f", planCode: "f", startsAt: new Date(), expiresAt: new Date(Date.now() + 1000), lessonIds: [timed.id] });

      assert.equal(await countCourseLearners(tx, course.id), 3, "each person counts once across the three kinds of access");
      assert.equal(await countCourseLearners(tx, other.id), 0);
      const usage = new Map((await getCourseLessonUsage(tx, course.id)).map((row) => [row.lessonId, row]));
      assert.equal(usage.size, 7);
      assert.deepEqual([usage.get(progress.id)!.progress, usage.get(homework.id)!.assignments, usage.get(entitled.id)!.entitlements, usage.get(timed.id)!.entitlements], [1, 1, 1, 1]);
      assert.deepEqual(usage.get(level.id)!.levels, ["基礎"]);
      assert.equal(lessonDeleteBlock(usage.get(unused.id)!), null, "an archived level does not hold a unit");

      for (const row of [progress, homework, level, entitled, timed]) assert.equal((await deleteLessonIfUnused(tx, row.id)).status, "blocked");
      assert.equal((await tx.select().from(s.lessonProgressTable).where(eq(s.lessonProgressTable.lessonId, progress.id))).length, 1);
      assert.deepEqual(await deleteLessonIfUnused(tx, unused.id), { status: "deleted" });
      assert.deepEqual(await deleteLessonIfUnused(tx, unused.id), { status: "not_found" });
      const left = await tx.select().from(s.lessonsTable).where(eq(s.lessonsTable.courseId, course.id)).orderBy(asc(s.lessonsTable.lessonNumber));
      assert.deepEqual(left.map((row) => [row.id, row.lessonNumber]), [progress, homework, level, entitled, timed, last].map((row, i) => [row.id, i + 1]));
      const [same] = await tx.select().from(s.lessonsTable).where(eq(s.lessonsTable.id, untouched.id));
      assert.equal(same.lessonNumber, 3, "other courses keep their numbers");
      throw rollback;
    });
  } catch (error) { if (error !== rollback) throw error; }
});
