import assert from "node:assert/strict";
import crypto from "node:crypto";
import test, { after } from "node:test";
import { availableStaffBundles, resolveStaffBundle, STAFF_BUNDLE_OFFERS } from "./staffBundleOffers";
import type { TimedContentSnapshot } from "./timedCourseAccess";
import { STAFF_PACKAGE_CODES } from "./staffPackageCatalog";
import { STAFF_ATTENDANCE_POLICY } from "./staffAttendancePolicy";

after(async () => { const { pool } = await import("@workspace/db"); await pool.end(); });

test("合購16800上架；未定價、下架、無效金額與錯誤組合不得結帳", () => {
  assert.equal(availableStaffBundles().length, 0, "沒有資料庫設定不可偷偷使用硬碼預設價");
  const items = [{ planCode: STAFF_PACKAGE_CODES.live }, { planCode: "ai-staff-monthly-live-year" }];
  for (const priceTwd of [null, 0, -1, 1.5, 20_000_001]) {
    const config = { physical: { enabled: false, priceTwd: null }, live: { enabled: true, priceTwd } };
    assert.deepEqual(availableStaffBundles(config), []);
    assert.throws(() => resolveStaffBundle("entrepreneur-staff-live", items, config), /尚未/);
  }
  const config = { physical: { enabled: false, priceTwd: null }, live: { enabled: true, priceTwd: 16800 } };
  assert.equal(resolveStaffBundle("entrepreneur-staff-live", items, config)?.priceTwd, 16800);
  assert.throws(() => resolveStaffBundle("entrepreneur-staff-live", items.slice(0, 1), config), /不符/);
  assert.throws(() => resolveStaffBundle("entrepreneur-staff-live",
    [{ planCode: "ai-staff-package-physical" }, items[1]], config), /不符/);
  assert.equal(resolveStaffBundle(undefined, items), null, "既有結帳不變");
});

test("合購：五金流、伺服器總價、雙課與年度直播贈品、快照及重送冪等（交易回滾）", async () => {
  assert.notEqual(process.env.NODE_ENV, "production");
  assert.notEqual(process.env.REPLIT_DEPLOYMENT, "1");
  const [{ db }, s, { reserveCourseBundle, finalizeBundlePaymentInTransaction }, { eq, sql }] = await Promise.all([
    import("@workspace/db"), import("@workspace/db/schema"), import("./courseBundleCommerce"), import("drizzle-orm"),
  ]);
  const original = structuredClone(STAFF_BUNDLE_OFFERS);
  const rollback = Symbol("rollback");
  try {
    await db.transaction(async tx => {
      await tx.update(s.staffContentSettingsTable).set({ value: {
        staffAccessLevelId: null, entrepreneurAccessLevelId: null, monthlyLiveEnabled: true,
      } }).where(eq(s.staffContentSettingsTable.key, "staff"));
      for (const mode of ["physical", "live"] as const) {
        await tx.execute(sql`UPDATE commerce_settings SET value='{"bundleEnabled":true,"bundlePriceTwd":17800}'::jsonb WHERE key='catalog_pricing'`);
        for (const gateway of ["stripe", "ecpay", "newebpay", "airwallex", "pay4u"] as const) {
          const [user] = await tx.insert(s.usersTable).values({ name: "Bundle fixture",
            email: `bundle-${crypto.randomUUID()}@example.invalid`, passwordHash: "not-a-password", isActive: false }).returning();
          const input = { bundleOfferCode: `entrepreneur-staff-${mode}`,
            attendanceConsent: true, attendancePolicyVersion: STAFF_ATTENDANCE_POLICY.version,
            items: [{ planCode: STAFF_PACKAGE_CODES[mode] }, { planCode: "ai-staff-monthly-live-year" }],
            userId: user.id, gateway, contractVersion: "v1.2", statusTokenHash: "fixture" };
          const bundle = await reserveCourseBundle(tx, input);
          await assert.rejects(reserveCourseBundle(tx, { ...input, attendanceConsent: false }), /勾選/);
          await assert.rejects(reserveCourseBundle(tx, { ...input, attendancePolicyVersion: "old" }), /勾選/);
          const consent = bundle.checkoutData.attendanceConsent as { text: string; version: string };
          assert.equal(consent.text, STAFF_ATTENDANCE_POLICY.text);
          const [order] = await tx.select().from(s.ordersTable).where(eq(s.ordersTable.id, bundle.orderId));
          assert.equal(JSON.parse(order.note!).attendanceConsent.version, consent.version);
          assert.equal(bundle.amountTwd, 17800);
          assert.equal(bundle.items[1].onlineAmountTwd, 0);
          assert.match(bundle.items[1].planTitle, /贈品/);
          assert.equal(bundle.items[0].grant.mode, "timed");
          if (bundle.items[0].grant.mode === "timed") assert.deepEqual(
            (bundle.items[0].grant as TimedContentSnapshot).courses.map(c => c.courseSlug).sort(), ["ai-staff-gorkbot", "vibecoding"]);
          const payment = { gateway, reference: bundle.reference, amountTwd: 17800,
            currency: "TWD", providerPaymentId: `${bundle.id}-provider`, state: "paid" as const };
          await assert.rejects(finalizeBundlePaymentInTransaction(tx, { ...payment, amountTwd: 1 }), /金額/);
          // 下架不能產生新訂單，但不得阻止舊訂單依原價履約。
          await tx.execute(sql`UPDATE commerce_settings SET value='{"bundleEnabled":false,"bundlePriceTwd":null}'::jsonb WHERE key='catalog_pricing'`);
          await assert.rejects(reserveCourseBundle(tx, input), /尚未/);
          await finalizeBundlePaymentInTransaction(tx, payment);
          await finalizeBundlePaymentInTransaction(tx, payment);
          const rights = await tx.select().from(s.timedCourseAccessTable).where(eq(s.timedCourseAccessTable.userId, user.id));
          assert.equal(rights.length, 4, "兩課錄播＋兩課每月直播權限，不重複發放");
          assert.equal(rights.filter(r => r.kind === "monthly_live").length, 2);
          assert.ok(rights.every(r => r.expiresAt > r.startsAt));
          const seats = await tx.select().from(s.courseSeatEntitlementsTable).where(eq(s.courseSeatEntitlementsTable.bundleId, bundle.id));
          assert.equal(seats.length, 1);
          assert.equal(seats[0].deliveryMode, mode);
          await tx.execute(sql`UPDATE commerce_settings SET value='{"bundleEnabled":true,"bundlePriceTwd":17800}'::jsonb WHERE key='catalog_pricing'`);
        }
      }
      throw rollback;
    });
  } catch (e) { if (e !== rollback) throw e; }
  finally { Object.assign(STAFF_BUNDLE_OFFERS, original); }
});

test("同價新方案、舊直播停用、創業家既有完整權益包含每月直播（交易回滾）", async () => {
  assert.notEqual(process.env.NODE_ENV, "production");
  assert.notEqual(process.env.REPLIT_DEPLOYMENT, "1");
  const [{ db }, s, { eq, inArray }, commerce, access, { snapshotPlan }] = await Promise.all([
    import("@workspace/db"), import("@workspace/db/schema"), import("drizzle-orm"),
    import("./courseBundleCommerce"), import("./courseAccess"), import("./cohortCommerce"),
  ]);
  const rollback = Symbol("rollback");
  try {
    await db.transaction(async tx => {
      const plans = await tx.select().from(s.productPlansTable).where(inArray(s.productPlansTable.code,
        [STAFF_PACKAGE_CODES.live, STAFF_PACKAGE_CODES.physical, "ai-staff-package-live", "vibecoding-single"]));
      for (const code of Object.values(STAFF_PACKAGE_CODES)) {
        const plan = plans.find(p => p.code === code)!;
        assert.equal(plan.price, 12800);
        assert.equal(plan.isActive, true);
      }
      const retired = plans.find(p => p.code === "ai-staff-package-live")!;
      assert.equal(retired.isActive, false);
      assert.equal(retired.price, 9800, "舊方案保留歷史設定，不刪除");
      const [user] = await tx.insert(s.usersTable).values({ name: "Pricing fixture",
        email: `pricing-${crypto.randomUUID()}@example.invalid`, passwordHash: "not-a-password", isActive: false }).returning();
      const input = { items: [{ planCode: retired.code }], userId: user.id, gateway: "stripe" as const,
        contractVersion: "v1.2", statusTokenHash: "fixture" };
      await assert.rejects(commerce.reserveCourseBundle(tx, input), /未開放/);
      // 模擬停用前已建立的訂單；停用後依原快照收款與履約。
      await tx.update(s.productPlansTable).set({ isActive: true }).where(eq(s.productPlansTable.id, retired.id));
      const oldOrder = await commerce.reserveCourseBundle(tx, input);
      assert.equal(oldOrder.amountTwd, 9800);
      await tx.update(s.productPlansTable).set({ isActive: false }).where(eq(s.productPlansTable.id, retired.id));
      await commerce.finalizeBundlePaymentInTransaction(tx, { gateway: "stripe", reference: oldOrder.reference,
        amountTwd: 9800, currency: "TWD", providerPaymentId: oldOrder.id, state: "paid" });
      const founder = plans.find(p => p.code === "vibecoding-single")!;
      assert.equal(founder.price, 8888);
      const snapshot = await snapshotPlan(tx, founder);
      assert.equal(snapshot.mode, "legacy", "完整課程授權，未限制為只有錄播");
      await access.grantCoursesFromSnapshot(user.id, snapshot, `stripe:test-${user.id}`, null, tx);
      const [course] = await tx.select().from(s.coursesTable).where(eq(s.coursesTable.slug, "vibecoding"));
      const rights = await access.getUserCourseAccess(user.id, course.id, tx);
      assert.equal(rights.legacyTier, "full");
      const monthlyLessons = await tx.select().from(s.lessonsTable).where(eq(s.lessonsTable.courseId, course.id));
      for (const lesson of monthlyLessons.filter(l => l.contentKind === "monthly_live")) {
        assert.equal(access.isLessonAllowedByCourseAccess(rights, lesson.id, "full"), true);
      }
      assert.equal(access.isLessonAllowedByCourseAccess(rights, 999999, "full"), true,
        "完整權限也包含未來新增的每月直播單元");
      throw rollback;
    });
  } catch (e) { if (e !== rollback) throw e; }
});
