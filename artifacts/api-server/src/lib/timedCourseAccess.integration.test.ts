import assert from "node:assert/strict";
import test, { after } from "node:test";
import crypto from "node:crypto";
import { nextAccessYear } from "./timedCourseAccess";
after(async () => { const { pool } = await import("@workspace/db"); await pool.end(); });
test("calendar year clamps leap day in Taipei", () => {
  assert.equal(nextAccessYear(new Date("2028-02-29T01:00:00Z")).toISOString(), "2029-02-28T01:00:00.000Z");
});
test("timed content expires, excludes monthly live, renews and preserves independent rights (rollback)", async () => {
  assert.notEqual(process.env.NODE_ENV, "production"); assert.notEqual(process.env.REPLIT_DEPLOYMENT, "1");
  const [{ db }, s, access, timed, { eq, and }] = await Promise.all([
    import("@workspace/db"), import("@workspace/db/schema"), import("./courseAccess"), import("./timedCourseAccess"), import("drizzle-orm"),
  ]);
  const rollback = Symbol(), key = crypto.randomUUID();
  try {
    await db.transaction(async tx => {
      await tx.insert(s.staffContentSettingsTable).values({ key: "staff", value: {
        staffAccessLevelId: null, entrepreneurAccessLevelId: null, monthlyLiveEnabled: false,
      } }).onConflictDoNothing();
      const courses = await tx.select().from(s.coursesTable);
      const staff = courses.find(c => c.slug === "ai-staff-gorkbot")!;
      const entrepreneur = courses.find(c => c.slug === "vibecoding")!;
      const [user] = await tx.insert(s.usersTable).values({ name: "Fixture", email: `${key}@example.invalid`, passwordHash: "x", courseTier: "none" }).returning();
      const lessons = await tx.insert(s.lessonsTable).values([
        { courseId: staff.id, slug: `${key}-record`, lessonNumber: 990001, title: "Recording", summary: "", duration: "", contentKind: "recording" as const },
        { courseId: staff.id, slug: `${key}-live`, lessonNumber: 990002, title: "Monthly", summary: "", duration: "", contentKind: "monthly_live" as const },
      ]).returning();
      const snap = await timed.timedSnapshot(tx, key, "recordings");
      await access.grantCoursesFromSnapshot(user.id, snap, key, null, tx);
      await access.grantCoursesFromSnapshot(user.id, snap, key, null, tx);
      assert.equal((await tx.select().from(s.timedCourseAccessTable).where(eq(s.timedCourseAccessTable.userId, user.id))).length, 2);
      let rights = await access.getUserCourseAccess(user.id, staff.id, tx);
      assert.ok(access.isLessonAllowedByCourseAccess(rights, lessons[0].id, "full"));
      assert.equal(access.isLessonAllowedByCourseAccess(rights, lessons[1].id, "starter"), false);
      assert.ok((await access.getUserCourseAccess(user.id, entrepreneur.id, tx)).enrolled);
      const monthly = await timed.timedSnapshot(tx, "monthly-fixture", "monthly_live");
      await access.grantCoursesFromSnapshot(user.id, monthly, `${key}-live`, null, tx);
      rights = await access.getUserCourseAccess(user.id, staff.id, tx);
      assert.ok(access.isLessonAllowedByCourseAccess(rights, lessons[1].id, "full"));
      const before = await tx.select().from(s.timedCourseAccessTable).where(and(eq(s.timedCourseAccessTable.userId, user.id), eq(s.timedCourseAccessTable.kind, "monthly_live")));
      await access.grantCoursesFromSnapshot(user.id, monthly, `${key}-renew`, null, tx);
      const after = await tx.select().from(s.timedCourseAccessTable).where(and(eq(s.timedCourseAccessTable.userId, user.id), eq(s.timedCourseAccessTable.kind, "monthly_live")));
      assert.equal(Math.max(...after.map(r => r.expiresAt.getTime())), nextAccessYear(before[0].expiresAt).getTime());
      await tx.update(s.timedCourseAccessTable).set({ expiresAt: new Date("2000-01-01") }).where(eq(s.timedCourseAccessTable.userId, user.id));
      rights = await access.getUserCourseAccess(user.id, staff.id, tx);
      assert.equal(rights.enrolled, false);
      assert.equal(access.isLessonAllowedByCourseAccess(rights, lessons[0].id, "starter"), false);
      const commerce = await import("./courseBundleCommerce");
      await tx.insert(s.staffContentSettingsTable).values({ key: "staff", value: {
        staffAccessLevelId: null, entrepreneurAccessLevelId: null, monthlyLiveEnabled: true,
      } }).onConflictDoUpdate({ target: s.staffContentSettingsTable.key, set: { value: {
        staffAccessLevelId: null, entrepreneurAccessLevelId: null, monthlyLiveEnabled: true,
      } } });
      const [product] = await tx.insert(s.productsTable).values({ slug: key, title: "Test", originalPrice: 3600,
        currency: "TWD", deadline: new Date("2099-01-01") }).returning();
      await tx.insert(s.productPlansTable).values({ productId: product.id, code: timed.MONTHLY_LIVE_PLAN,
        title: "Annual", price: 3600, grantsCourseCodes: timed.STAFF_COURSES, isActive: true })
        .onConflictDoUpdate({ target: s.productPlansTable.code, set: { price: 3600, isActive: true, productId: product.id } });
      const [newUser] = await tx.insert(s.usersTable).values({ name: "New", email: `${key}-new@example.invalid`, passwordHash: "x" }).returning();
      assert.equal(await timed.hasStudentHistory(newUser.id, tx), false);
      for (const role of ["admin", "sub_admin"] as const) {
        await tx.update(s.usersTable).set({ role }).where(eq(s.usersTable.id, newUser.id));
        assert.equal(await timed.hasStudentHistory(newUser.id, tx), true, `${role} qualifies without enrollment rows`);
      }
      await tx.update(s.usersTable).set({ role: "student" }).where(eq(s.usersTable.id, newUser.id));
      const order = { userId: newUser.id, items: [{ planCode: timed.MONTHLY_LIVE_PLAN }], gateway: "stripe" as const, contractVersion: "v1.2", statusTokenHash: "fixture" };
      await assert.rejects(commerce.reserveCourseBundle(tx, order), /僅供學員/);
      const [plan] = await tx.insert(s.productPlansTable).values({ productId: product.id, code: `${key}-package`, title: "Package",
        price: 10000, alumniPriceTwd: 8000, includesPhysicalClass: true, seatDeliveryMode: "live", grantsCourseCodes: [staff.slug] }).returning();
      const bundled = await commerce.reserveCourseBundle(tx, { ...order, items: [{ planCode: plan.code }, { planCode: timed.MONTHLY_LIVE_PLAN }] });
      assert.equal(bundled.amountTwd, 13600);
      assert.equal(bundled.discountTwd, 0);
      await commerce.finalizeBundlePaymentInTransaction(tx, { gateway: "stripe", reference: bundled.reference,
        amountTwd: 13600, currency: "TWD", state: "paid", providerPaymentId: key });
      const newRights = await tx.select().from(s.timedCourseAccessTable).where(eq(s.timedCourseAccessTable.userId, newUser.id));
      assert.equal(newRights.length, 4, "both course recordings and live rights granted separately");
      assert.ok((await access.getUserCourseAccess(newUser.id, staff.id, tx)).enrolled);
      const renewalOrder = await commerce.reserveCourseBundle(tx, { ...order, userId: user.id });
      assert.equal(renewalOrder.amountTwd, 3600, "existing alumni may purchase annual access alone");
      await access.grantCoursesFromSnapshot(user.id, { version: 1, mode: "legacy", planCode: "independent", courseSlugs: [staff.slug] }, key, null, tx);
      rights = await access.getUserCourseAccess(user.id, staff.id, tx);
      assert.ok(access.isLessonAllowedByCourseAccess(rights, lessons[0].id, "full"));
      assert.ok(access.isLessonAllowedByCourseAccess(rights, lessons[1].id, "full"), "independent legacy ownership is not reduced");
      throw rollback;
    });
  } catch (e) { if (e !== rollback) throw e; }
});
