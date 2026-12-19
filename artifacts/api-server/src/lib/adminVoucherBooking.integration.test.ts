import assert from "node:assert/strict";
import crypto from "node:crypto";
import test, { after } from "node:test";
import { eq, sql } from "drizzle-orm";
import { db, pool } from "@workspace/db";
import * as s from "@workspace/db/schema";
import { adminBookVoucher, adminVoucherBookingInput } from "./adminVoucherBooking";
import { issueCourseVoucher, revokeCourseVoucher } from "./courseVouchers";
import { redeemCourseSeat } from "./courseSeats";
import { setVoucherRedemption } from "./voucher-redemption-policy";
import { reserveCourseBundle, finalizeBundlePaymentInTransaction } from "./courseBundleCommerce";

after(async () => { await pool.end(); });

test("admin booking input rejects missing/extra fields and invalid cohort IDs", () => {
  const schema = adminVoucherBookingInput;
  assert.equal(schema.safeParse({ cohortId: 1, reason: "學員委託" }).success, true);
  for (const body of [{}, { cohortId: 0, reason: "x" }, { cohortId: 1.5, reason: "x" },
    { cohortId: 1 }, { cohortId: 1, reason: "x", userId: 123 }, { cohortId: 1, reason: "x".repeat(501) }]) {
    assert.equal(schema.safeParse(body).success, false);
  }
});

test("admin voucher booking preserves learner rules, owner, audit and exactly-once capacity (rollback)", async t => {
  assert.notEqual(process.env.NODE_ENV, "production");
  assert.notEqual(process.env.REPLIT_DEPLOYMENT, "1");
  const [{ database_name: database }] = (await db.execute(sql`SELECT current_database() AS database_name`)).rows;
  assert.equal(database, "heliumdb", "Only the development database may be used");
  const rollback = Symbol("rollback");
  try {
    await db.transaction(async tx => {
      const key = crypto.randomUUID();
      const [admin] = await tx.insert(s.usersTable).values({ email: `${key}-a@test.invalid`, name: "Admin", passwordHash: "fixture", role: "admin" }).returning();
      const [operator] = await tx.insert(s.usersTable).values({ email: `${key}-s@test.invalid`, name: "Operator", passwordHash: "fixture", role: "sub_admin" }).returning();
      const [user] = await tx.insert(s.usersTable).values({ email: `${key}-u@test.invalid`, name: "Learner", passwordHash: "fixture", role: "student" }).returning();
      const [other] = await tx.insert(s.usersTable).values({ email: `${key}-o@test.invalid`, name: "Other", passwordHash: "fixture", role: "student" }).returning();
      const [course] = await tx.insert(s.coursesTable).values({ slug: key, title: "Booking fixture" }).returning();
      const [differentCourse] = await tx.insert(s.coursesTable).values({ slug: `${key}-other`, title: "Other course" }).returning();
      async function voucher(deliveryMode: "physical" | "live" | "any" = "physical", userEmail = user.email) {
        return issueCourseVoucher(tx, admin.id, { courseId: course.id, userEmail, deliveryMode, reason: "測試券", requestKey: crypto.randomUUID() });
      }
      let day = 1;
      async function cohort(options: Partial<typeof s.physicalCohortsTable.$inferInsert> = {}) {
        const date = `2098-03-${String(day++).padStart(2, "0")}`;
        const [row] = await tx.insert(s.physicalCohortsTable).values({
          courseId: course.id, name: "實體測試梯次", deliveryMode: "physical", location: "台北測試教室",
          capacity: 1, newStudentPriceTwd: 12800, alumniPriceTwd: 8800, signupDeadline: new Date("2098-01-01"),
          status: "open", sessions: [{ startsAt: `${date}T01:00:00Z`, endsAt: `${date}T08:00:00Z` }], ...options,
        }).returning();
        return row;
      }
      const firstVoucher = await voucher(), firstCohort = await cohort();
      await t.test("student cannot book on behalf; missing voucher and invalid input rejected", async () => {
        await assert.rejects(adminBookVoucher(tx, user.id, firstVoucher.id, firstCohort.id, "代選"), /管理員/);
        await assert.rejects(adminBookVoucher(tx, admin.id, crypto.randomUUID(), firstCohort.id, "代選"), /找不到選課券/);
        await assert.rejects(adminBookVoucher(tx, admin.id, firstVoucher.id, 0, "代選"), /實體梯次/);
        await assert.rejects(adminBookVoucher(tx, admin.id, firstVoucher.id, firstCohort.id, "  "), /原因/);
      });
      let bookingId: string;
      await t.test("sub_admin can issue, revoke and book using the learner's valid voucher", async () => {
        const input = { courseId: course.id, userEmail: user.email, deliveryMode: "any" as const, reason: "學員委託", requestKey: crypto.randomUUID() };
        const issued = await issueCourseVoucher(tx, operator.id, input);
        assert.equal(issued.issuedByActorId, operator.id);
        const revoked = await revokeCourseVoucher(tx, operator.id, issued.id, "誤發收回");
        assert.equal(revoked.revokedByActorId, operator.id);
        const seat = await issueCourseVoucher(tx, operator.id, { ...input, requestKey: crypto.randomUUID() });
        const target = await cohort();
        const result = await adminBookVoucher(tx, operator.id, seat.id, target.id, "學員委託代選");
        const [registration] = await tx.select().from(s.cohortRegistrationsTable).where(eq(s.cohortRegistrationsTable.id, result.registrationId));
        assert.equal(registration.userId, user.id);
        assert.equal(registration.amountTwd, 0);
        assert.equal((registration.checkoutData as any).adminVoucherBooking.actorId, operator.id);
        const notice = await tx.select().from(s.notificationEmailsTable).where(eq(
          s.notificationEmailsTable.eventKey, `booking-confirmed:${result.registrationId}`));
        assert.equal(notice.length, 1, "admin booking queues the learner's confirmation, even for a zero-dollar voucher");
        assert.equal(notice[0].recipient, user.email);
        assert.equal(notice[0].status, "pending");
        const issuedNotice = await tx.select().from(s.notificationEmailsTable).where(eq(
          s.notificationEmailsTable.eventKey, `voucher-issued:${seat.id}`));
        assert.equal(issuedNotice.length, 1);
      });
      await t.test("existing voucher books its owner, consumes one seat, records admin and creates no order", async () => {
        const before = (await tx.select({ count: sql<number>`count(*)::int` }).from(s.ordersTable)
          .where(eq(s.ordersTable.userId, user.id)))[0].count;
        const result = await adminBookVoucher(tx, admin.id, firstVoucher.id, firstCohort.id, " 學員委託 ");
        bookingId = result.registrationId;
        const [registration] = await tx.select().from(s.cohortRegistrationsTable).where(eq(s.cohortRegistrationsTable.id, bookingId));
        assert.equal(registration.userId, user.id);
        assert.equal(registration.cohortId, firstCohort.id);
        assert.equal(registration.status, "confirmed");
        assert.equal(registration.amountTwd, 0);
        assert.equal(registration.orderId, null);
        assert.deepEqual((registration.checkoutData.adminVoucherBooking as { actorId: number; reason: string }).actorId, admin.id);
        assert.equal((registration.checkoutData.adminVoucherBooking as { reason: string }).reason, "學員委託");
        const [used] = await tx.select().from(s.courseSeatEntitlementsTable).where(eq(s.courseSeatEntitlementsTable.id, firstVoucher.id));
        assert.equal(used.registrationId, bookingId);
        assert.ok(used.redeemedAt);
        assert.equal((await tx.select({ count: sql<number>`count(*)::int` }).from(s.ordersTable)
          .where(eq(s.ordersTable.userId, user.id)))[0].count, before);
      });
      await t.test("retry and student retry are idempotent; original admin audit preserved", async () => {
        assert.equal((await adminBookVoucher(tx, admin.id, firstVoucher.id, firstCohort.id, "重送")).registrationId, bookingId);
        assert.equal((await redeemCourseSeat(tx, user.id, firstVoucher.id, firstCohort.id)).registrationId, bookingId);
        const rows = await tx.select().from(s.cohortRegistrationsTable).where(eq(s.cohortRegistrationsTable.cohortId, firstCohort.id));
        assert.equal(rows.length, 1);
        assert.equal((rows[0].checkoutData.adminVoucherBooking as { reason: string }).reason, "學員委託");
        const otherCohort = await cohort();
        await assert.rejects(adminBookVoucher(tx, admin.id, firstVoucher.id, otherCohort.id, "重用"), /已選過梯次/);
      });
      await t.test("full class rejects another learner without consuming their voucher", async () => {
        const seat = await voucher("physical", other.email);
        await assert.rejects(adminBookVoucher(tx, admin.id, seat.id, firstCohort.id, "代選"), /額滿/);
        const [unused] = await tx.select().from(s.courseSeatEntitlementsTable).where(eq(s.courseSeatEntitlementsTable.id, seat.id));
        assert.equal(unused.registrationId, null);
      });
      await t.test("same-course universal voucher may book physical, live-only voucher may not", async () => {
        const target = await cohort();
        const live = await voucher("live");
        await assert.rejects(adminBookVoucher(tx, admin.id, live.id, target.id, "代選"), /授課方式/);
        const universal = await voucher("any");
        assert.ok((await adminBookVoucher(tx, admin.id, universal.id, target.id, "通用券代選")).registrationId);
      });
      await t.test("live target and another course rejected", async () => {
        const seat = await voucher("any");
        const live = await cohort({ deliveryMode: "live" });
        await assert.rejects(adminBookVoucher(tx, admin.id, seat.id, live.id, "代選"), /僅限實體/);
        const otherCourse = await cohort({ courseId: differentCourse.id });
        await assert.rejects(adminBookVoucher(tx, admin.id, seat.id, otherCourse.id, "代選"), /課程與授課方式/);
      });
      await t.test("expired and revoked vouchers rejected", async () => {
        const target = await cohort(), expired = await voucher(), revoked = await voucher();
        await tx.update(s.courseSeatEntitlementsTable).set({ expiresAt: new Date("2000-01-01") }).where(eq(s.courseSeatEntitlementsTable.id, expired.id));
        await revokeCourseVoucher(tx, admin.id, revoked.id, "測試收回");
        await assert.rejects(adminBookVoucher(tx, admin.id, expired.id, target.id, "代選"), /已到期/);
        await assert.rejects(adminBookVoucher(tx, admin.id, revoked.id, target.id, "代選"), /已收回/);
      });
      await t.test("course redemption pause also applies to admin", async () => {
        const target = await cohort(), seat = await voucher();
        await setVoucherRedemption(tx, course.id, false);
        await assert.rejects(adminBookVoucher(tx, admin.id, seat.id, target.id, "代選"), /暫停選課券兌換/);
        await setVoucherRedemption(tx, course.id, true);
      });
      await t.test("draft, closed, cancelled, past deadline and past sessions rejected", async () => {
        const seat = await voucher();
        for (const status of ["draft", "closed", "cancelled"] as const) {
          const target = await cohort({ status });
          await assert.rejects(adminBookVoucher(tx, admin.id, seat.id, target.id, "代選"), /尚未開放或已截止/);
        }
        const deadline = await cohort({ signupDeadline: new Date("2000-01-01") });
        await assert.rejects(adminBookVoucher(tx, admin.id, seat.id, deadline.id, "代選"), /尚未開放或已截止/);
        const past = await cohort({ sessions: [{ startsAt: "2000-01-01T01:00:00Z", endsAt: "2000-01-01T08:00:00Z" }] });
        await assert.rejects(adminBookVoucher(tx, admin.id, seat.id, past.id, "代選"), /尚未開放或已截止/);
      });
      await t.test("unpaid or incomplete purchase vouchers rejected", async () => {
        const seat = await voucher(), target = await cohort();
        await tx.update(s.courseSeatEntitlementsTable).set({ source: "purchase" }).where(eq(s.courseSeatEntitlementsTable.id, seat.id));
        await assert.rejects(adminBookVoucher(tx, admin.id, seat.id, target.id, "代選"), /尚未付款/);
      });
      await t.test("paid purchase voucher uses its existing order and preserves payment linkage", async () => {
        const [product] = await tx.insert(s.productsTable).values({
          slug: key, title: "Voucher fixture", currency: "TWD", originalPrice: 12800, deadline: new Date("2099-01-01"),
        }).returning();
        const [plan] = await tx.insert(s.productPlansTable).values({
          productId: product.id, code: key, title: "Paid voucher", price: 12800,
          grantsCourseCodes: [course.slug], includesPhysicalClass: true, seatDeliveryMode: "physical",
        }).returning();
        const bundle = await reserveCourseBundle(tx, {
          items: [{ planCode: plan.code }], userId: other.id, gateway: "stripe",
          contractVersion: "v1.2", statusTokenHash: "fixture",
        });
        await finalizeBundlePaymentInTransaction(tx, {
          gateway: "stripe", reference: bundle.reference, providerPaymentId: key,
          amountTwd: 12800, currency: "TWD", state: "paid",
        });
        const [seat] = await tx.select().from(s.courseSeatEntitlementsTable).where(eq(s.courseSeatEntitlementsTable.bundleId, bundle.id));
        const target = await cohort();
        const result = await adminBookVoucher(tx, admin.id, seat.id, target.id, "已付款學員委託");
        const [registration] = await tx.select().from(s.cohortRegistrationsTable).where(eq(s.cohortRegistrationsTable.id, result.registrationId));
        assert.equal(registration.orderId, bundle.orderId);
        assert.equal(registration.userId, other.id);
        assert.equal(registration.gateway, "stripe");
        assert.equal(registration.checkoutData.entitlementId, seat.id);
        assert.equal((registration.checkoutData.adminVoucherBooking as { actorId: number }).actorId, admin.id);
      });
      await t.test("another class at the same time rejected", async () => {
        const seat = await voucher(), target = await cohort({ sessions: firstCohort.sessions });
        await assert.rejects(adminBookVoucher(tx, admin.id, seat.id, target.id, "代選"), /時間衝突/);
      });
      await t.test("existing self-booking retry does not invent administrator audit", async () => {
        const seat = await voucher(), target = await cohort();
        const own = await redeemCourseSeat(tx, user.id, seat.id, target.id);
        const retry = await adminBookVoucher(tx, admin.id, seat.id, target.id, "重送確認");
        assert.equal(own.registrationId, retry.registrationId);
        const [registration] = await tx.select().from(s.cohortRegistrationsTable).where(eq(s.cohortRegistrationsTable.id, own.registrationId));
        assert.equal(registration.checkoutData.adminVoucherBooking, undefined);
      });
      throw rollback;
    });
  } catch (error) { if (error !== rollback) throw error; }
});
