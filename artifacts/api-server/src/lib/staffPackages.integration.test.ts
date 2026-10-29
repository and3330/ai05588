import assert from "node:assert/strict";
import crypto from "node:crypto";
import test, { after } from "node:test";

after(async () => { const { pool } = await import("@workspace/db"); await pool.end(); });

test("staff packages: delivery-bound pricing, paid-only online rights and free exactly-once selection (rollback)", async () => {
  assert.notEqual(process.env.NODE_ENV, "production");
  assert.notEqual(process.env.REPLIT_DEPLOYMENT, "1");
  const [{ db }, s, bundleCommerce, { redeemCourseSeat }, { eq, and }, { occupied }] = await Promise.all([
    import("@workspace/db"), import("@workspace/db/schema"), import("./courseBundleCommerce"),
    import("./courseSeats"), import("drizzle-orm"), import("./cohortCommerce"),
  ]);
  const rollback = Symbol("rollback"), key = `staff-package-${crypto.randomUUID()}`;
  try {
    await db.transaction(async tx => {
      await tx.insert(s.staffContentSettingsTable).values({ key: "staff", value: {
        staffAccessLevelId: null, entrepreneurAccessLevelId: null, monthlyLiveEnabled: false,
      } }).onConflictDoNothing();
      await tx.insert(s.coursesTable).values({ slug: "ai-staff-gorkbot", title: "Staff fixture", isActive: true }).onConflictDoNothing();
      const [course] = await tx.select().from(s.coursesTable).where(eq(s.coursesTable.slug, "ai-staff-gorkbot"));
      const [other] = await tx.insert(s.coursesTable).values({ slug: key, title: "Other course", isActive: true }).returning();
      const [product] = await tx.insert(s.productsTable).values({
        slug: key, title: "Packages", originalPrice: 12000, currency: "TWD", deadline: new Date("2099-01-01"),
      }).returning();
      const plans = await tx.insert(s.productPlansTable).values((["physical", "live"] as const).map((mode, i) => ({
        productId: product.id, code: `${key}-${mode}`, title: mode, grantsCourseCodes: [course.slug],
        price: i ? 9000 : 12000, alumniPriceTwd: i ? 6000 : 8000, seatDeliveryMode: mode,
        includesPhysicalClass: true, allowPhysicalAddon: false,
      }))).returning();
      const cohorts = await tx.insert(s.physicalCohortsTable).values((["physical", "live", "physical"] as const).map((mode, i) => ({
        courseId: course.id, name: `Test ${i}`, location: "Test", deliveryMode: mode,
        capacity: 100, status: "open" as const, signupDeadline: new Date("2098-01-01"),
        sessions: [{ startsAt: `2099-01-0${i + 1}T01:30:00Z`, endsAt: `2099-01-0${i + 1}T08:30:00Z` }],
      }))).returning();
      let testIndex = 0;
      for (const gateway of ["stripe", "ecpay", "newebpay", "airwallex", "pay4u"] as const) {
        for (const [i, plan] of plans.entries()) {
          const [user] = await tx.insert(s.usersTable).values({
            name: "Fixture", email: `${key}-${testIndex++}@example.invalid`, passwordHash: "not-a-password", isActive: false,
          }).returning();
          const isAlumni = gateway === "ecpay" || gateway === "newebpay";
          if (isAlumni) await tx.insert(s.courseEnrollmentsTable).values({ userId: user.id, courseId: other.id });
          const input = { items: [{ planCode: plan.code }], userId: user.id, gateway, contractVersion: "v1.2", statusTokenHash: "fixture" };
          const bundle = await bundleCommerce.reserveCourseBundle(tx, input);
          assert.equal(bundle.amountTwd, isAlumni ? plan.alumniPriceTwd : plan.price);
          assert.equal(bundle.items[0].seatDeliveryMode, plan.seatDeliveryMode);
          assert.equal(bundle.items[0].cohortId, null);
          assert.equal((await tx.select().from(s.courseSeatEntitlementsTable).where(eq(s.courseSeatEntitlementsTable.bundleId, bundle.id))).length, 0);
          assert.equal((await tx.select().from(s.courseEnrollmentsTable).where(and(eq(s.courseEnrollmentsTable.userId, user.id), eq(s.courseEnrollmentsTable.courseId, course.id)))).length, 0);
          const countBefore = await occupied(tx, cohorts[i].id);
          const payment = { gateway, reference: bundle.reference, amountTwd: bundle.amountTwd, currency: "TWD", providerPaymentId: `${bundle.id}-provider`, state: "paid" as const };
          await assert.rejects(bundleCommerce.finalizeBundlePaymentInTransaction(tx, { ...payment, amountTwd: bundle.amountTwd - 1 }), /金額/);
          await bundleCommerce.finalizeBundlePaymentInTransaction(tx, { ...payment, state: "pending" });
          assert.equal((await tx.select().from(s.courseSeatEntitlementsTable).where(eq(s.courseSeatEntitlementsTable.bundleId, bundle.id))).length, 0, "ATM issuance does not grant entitlement");
          await bundleCommerce.finalizeBundlePaymentInTransaction(tx, payment);
          await bundleCommerce.finalizeBundlePaymentInTransaction(tx, payment);
          const entitlements = await tx.select().from(s.courseSeatEntitlementsTable).where(eq(s.courseSeatEntitlementsTable.bundleId, bundle.id));
          assert.equal(entitlements.length, 1);
          assert.equal(await occupied(tx, cohorts[i].id), countBefore, "paid deferred package reserves no seat");
          assert.equal((await tx.select().from(s.timedCourseAccessTable).where(and(eq(s.timedCourseAccessTable.userId, user.id), eq(s.timedCourseAccessTable.courseId, course.id)))).length, 1);
          const seat = entitlements[0];
          assert.ok(seat.expiresAt && seat.expiresAt > seat.createdAt, "new purchases issue one-year vouchers");
          await assert.rejects(redeemCourseSeat(tx, user.id, seat.id, cohorts[i === 0 ? 1 : 0].id), /授課方式/);
          await assert.rejects(redeemCourseSeat(tx, user.id + 1000000, seat.id, cohorts[i].id), /找不到/);
          if (countBefore > 0) {
            await tx.update(s.physicalCohortsTable).set({ capacity: countBefore }).where(eq(s.physicalCohortsTable.id, cohorts[i].id));
            await assert.rejects(redeemCourseSeat(tx, user.id, seat.id, cohorts[i].id), /額滿/);
            await tx.update(s.physicalCohortsTable).set({ capacity: 100 }).where(eq(s.physicalCohortsTable.id, cohorts[i].id));
          }
          const redeemed = await redeemCourseSeat(tx, user.id, seat.id, cohorts[i].id);
          assert.deepEqual(await redeemCourseSeat(tx, user.id, seat.id, cohorts[i].id), redeemed);
          await assert.rejects(redeemCourseSeat(tx, user.id, seat.id, cohorts[2].id), /已選過/);
          assert.equal(await occupied(tx, cohorts[i].id), countBefore + 1);
          const [registration] = await tx.select().from(s.cohortRegistrationsTable).where(eq(s.cohortRegistrationsTable.id, redeemed.registrationId));
          assert.equal(registration.paymentStatus, "paid");
          assert.equal(registration.status, "confirmed");
          assert.equal(registration.orderId, bundle.orderId, "no second order or charge");
        }
      }
      const [newUser] = await tx.insert(s.usersTable).values({ name: "Immediate", email: `${key}-now@example.invalid`, passwordHash: "x" }).returning();
      const input = { items: [{ planCode: plans[0].code, cohortId: cohorts[0].id }], userId: newUser.id, gateway: "stripe" as const, contractVersion: "v1.2", statusTokenHash: "x" };
      await assert.rejects(bundleCommerce.reserveCourseBundle(tx, { ...input, items: [{ planCode: plans[0].code, cohortId: cohorts[1].id }] }), /授課方式/);
      const immediate = await bundleCommerce.reserveCourseBundle(tx, input);
      assert.ok(immediate.items[0].registrationId);
      await bundleCommerce.finalizeBundlePaymentInTransaction(tx, { gateway: "stripe", reference: immediate.reference,
        amountTwd: immediate.amountTwd, currency: "TWD", providerPaymentId: "immediate-provider", state: "paid" });
      const [consumed] = await tx.select().from(s.courseSeatEntitlementsTable).where(eq(s.courseSeatEntitlementsTable.bundleId, immediate.id));
      assert.equal(consumed.registrationId, immediate.items[0].registrationId, "immediate booking already consumes the included seat");
      await assert.rejects(redeemCourseSeat(tx, newUser.id, consumed.id, cohorts[2].id), /已選過/);
      throw rollback;
    });
  } catch (e) { if (e !== rollback) throw e; }
});
