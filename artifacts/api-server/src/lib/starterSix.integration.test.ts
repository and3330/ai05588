import assert from "node:assert/strict";
import crypto from "node:crypto";
import test, { after } from "node:test";
after(async () => { const { pool } = await import("@workspace/db"); await pool.end(); });
test("入門付款僅開通前六堂；完整版不降權；重複回呼冪等（回滾）", async () => {
  assert.notEqual(process.env.NODE_ENV, "production");
  assert.notEqual(process.env.REPLIT_DEPLOYMENT, "1");
  const [{ db }, s, { eq }, commerce, access] = await Promise.all([
    import("@workspace/db"), import("@workspace/db/schema"), import("drizzle-orm"),
    import("./courseBundleCommerce"), import("./courseAccess"),
  ]);
  const rollback = Symbol("rollback");
  try { await db.transaction(async tx => {
    const [course] = await tx.select().from(s.coursesTable).where(eq(s.coursesTable.slug, "vibecoding"));
    const lessons = await tx.select().from(s.lessonsTable).where(eq(s.lessonsTable.courseId, course.id));
    for (const full of [false, true]) {
      const [user] = await tx.insert(s.usersTable).values({ name: "Starter fixture",
        email: `${crypto.randomUUID()}@example.invalid`, passwordHash: "not-a-password" }).returning();
      if (full) await access.grantCoursesFromSnapshot(user.id, { version: 1, mode: "legacy",
        planCode: "vibecoding-single", courseSlugs: [course.slug] }, "stripe:full-fixture", null, tx);
      const bundle = await commerce.reserveCourseBundle(tx, { items: [{ planCode: "vibecoding-starter-six" }],
        userId: user.id, gateway: "stripe", contractVersion: "v1.2", statusTokenHash: "fixture" });
      assert.equal(bundle.amountTwd, 3600);
      assert.equal(bundle.items[0].grant.mode, "scoped");
      const payment = { gateway: "stripe", reference: bundle.reference, amountTwd: 3600, currency: "TWD",
        providerPaymentId: bundle.id, state: "paid" as const };
      await commerce.finalizeBundlePaymentInTransaction(tx, payment);
      await commerce.finalizeBundlePaymentInTransaction(tx, payment);
      const rights = await access.getUserCourseAccess(user.id, course.id, tx);
      for (const lesson of lessons) assert.equal(access.isLessonAllowedByCourseAccess(rights, lesson.id, "full"),
        full || (lesson.lessonNumber >= 1 && lesson.lessonNumber <= 6 && lesson.contentKind === "recording"));
      if (!full) assert.equal(rights.lessonIds?.size, 6);
    }
    throw rollback;
  }); } catch (e) { if (e !== rollback) throw e; }
});
