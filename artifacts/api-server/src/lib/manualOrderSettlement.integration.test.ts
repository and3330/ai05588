import assert from "node:assert/strict";
import crypto from "node:crypto";
import test, { after } from "node:test";
import { db, pool } from "@workspace/db";
import * as s from "@workspace/db/schema";
import { eq, inArray } from "drizzle-orm";
import { reserveCourseBundle, attachBundleCheckout } from "./courseBundleCommerce";
import { finalizeCohortPaymentInTransaction } from "./cohortCommerce";
import { settleOrderManuallyInTransaction, unsettledPaidOrderIds, ManualSettlementError } from "./manualOrderSettlement";
import { loadPaidCourseOrder } from "./orderAfterSales";

after(async () => { await pool.end(); });
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
function guard() { assert.notEqual(process.env.NODE_ENV, "production"); assert.notEqual(process.env.REPLIT_DEPLOYMENT, "1"); }
async function rollback(fn: (tx: Tx) => Promise<void>) {
  guard(); const marker = Symbol("rollback");
  try { await db.transaction(async tx => { await fn(tx); throw marker; }); } catch (error) { if (error !== marker) throw error; }
}

/** Two plain courses, a third that sells a class voucher, an add-on service, and one buyer. */
async function fixture(tx: Tx) {
  const key = `manual-paid-${crypto.randomUUID()}`;
  const slugs = ["vibecoding", "ai-video", "ai-starter"];
  // An empty test database has no catalogue: add the courses for the length of this transaction.
  await tx.insert(s.coursesTable).values(slugs.map(slug => ({ slug, title: `Fixture ${slug}` }))).onConflictDoNothing();
  const courses = await tx.select().from(s.coursesTable).where(inArray(s.coursesTable.slug, slugs));
  const bySlug = (slug: string) => courses.find(c => c.slug === slug)!;
  const [product] = await tx.insert(s.productsTable).values({ slug: key, title: "Disposable manual-paid test", originalPrice: 10000, currency: "TWD", deadline: new Date("2099-01-01") }).returning();
  const plans = await tx.insert(s.productPlansTable).values([
    { productId: product.id, code: `${key}-a`, title: "Course A", price: 4000, grantsCourseCodes: ["vibecoding"] },
    { productId: product.id, code: `${key}-b`, title: "Course B", price: 4000, grantsCourseCodes: ["ai-video"] },
    { productId: product.id, code: `${key}-voucher`, title: "Class voucher", price: 3000, grantsCourseCodes: ["ai-starter"],
      seatDeliveryMode: "physical" as const, includesPhysicalClass: true, allowPhysicalAddon: false },
    { productId: product.id, code: `${key}-seat`, title: "Course A with a class", price: 6000, grantsCourseCodes: ["vibecoding"], includesPhysicalClass: true },
  ]).returning();
  const [service] = await tx.insert(s.servicesTable).values({ slug: key, name: "Add-on service", price: 25000, currency: "TWD" }).returning();
  await tx.insert(s.productPlanServicesTable).values(plans.slice(0, 2).map(p => ({ productPlanId: p.id, serviceId: service.id })));
  const [cohort] = await tx.insert(s.physicalCohortsTable).values({ courseId: bySlug("vibecoding").id, name: key, location: "Disposable fixture",
    priceTwd: 1000, newStudentPriceTwd: 1000, alumniPriceTwd: 1000, capacity: 5, status: "open" as const,
    signupDeadline: new Date(Date.now() + 7 * 86400_000),
    sessions: [{ startsAt: new Date(Date.now() + 8 * 86400_000).toISOString(), endsAt: new Date(Date.now() + 8 * 86400_000 + 3600_000).toISOString() }] }).returning();
  const users = await tx.insert(s.usersTable).values(Array.from({ length: 4 }, (_, i) => ({
    name: "Disposable fixture", email: `${key}-${i}@example.invalid`, passwordHash: "not-a-password", isActive: false }))).returning();
  await tx.insert(s.commerceSettingsTable).values({ key: "dual_course_offer", value: { enabled: true, discountTwd: 0 } as never })
    .onConflictDoUpdate({ target: s.commerceSettingsTable.key, set: { value: { enabled: true, discountTwd: 0 } as never } });
  const code = (suffix: string) => `${key}-${suffix}`;
  const base = (userIndex: number, gateway: "stripe" | "newebpay" = "newebpay") =>
    ({ userId: users[userIndex].id, gateway, contractVersion: "v1.2", statusTokenHash: "fixture-token" });
  return { key, courses, bySlug, plans, service, cohort, users, code, base };
}
const enrolled = async (tx: Tx, userId: number) => (await tx.select({ slug: s.coursesTable.slug }).from(s.courseEnrollmentsTable)
  .innerJoin(s.coursesTable, eq(s.coursesTable.id, s.courseEnrollmentsTable.courseId))
  .where(eq(s.courseEnrollmentsTable.userId, userId))).map(r => r.slug).sort();

test("marking a course order paid by hand opens every course, the class voucher, the add-ons and the bonus, once (rollback)", async () => {
  await rollback(async tx => {
    const f = await fixture(tx);
    const buyer = f.users[0];
    const order = await reserveCourseBundle(tx, { ...f.base(0), items: [
      { planCode: f.code("a"), addonIds: [f.service.id] }, { planCode: f.code("b") }, { planCode: f.code("voucher") }] });
    await attachBundleCheckout(tx, order.id, { type: "redirect", url: "https://example.invalid/never-called" });
    assert.deepEqual(await enrolled(tx, buyer.id), [], "nothing is open before payment");

    // What the screen used to do: change the label only. Nothing opens, and after-sales refuses.
    await tx.update(s.ordersTable).set({ status: "paid" }).where(eq(s.ordersTable.id, order.orderId));
    assert.deepEqual(await enrolled(tx, buyer.id), []);
    assert.ok((await unsettledPaidOrderIds([order.orderId], tx)).has(order.orderId), "the order is offered 補開通");
    await assert.rejects(loadPaidCourseOrder(order.orderId, tx), /尚未付款確認/);

    const settled = new Set<number>();
    const first = await settleOrderManuallyInTransaction(tx, 999, order.orderId, settled);
    assert.deepEqual(first, { kind: "course", newlySettled: true, needsReview: false });
    assert.ok(settled.has(order.orderId));
    assert.deepEqual(await enrolled(tx, buyer.id), ["ai-starter", "ai-video", "vibecoding"], "every course in the order");
    const vouchers = await tx.select().from(s.courseSeatEntitlementsTable).where(eq(s.courseSeatEntitlementsTable.bundleId, order.id));
    assert.equal(vouchers.length, 1, "the class voucher is issued");
    assert.equal(vouchers[0].courseSlug, "ai-starter");
    assert.equal(vouchers[0].redeemedAt, null);
    const services = await tx.select().from(s.servicePurchasesTable).where(eq(s.servicePurchasesTable.orderId, order.orderId));
    assert.equal(services.length, 1);
    const [paidOrder] = await tx.select().from(s.ordersTable).where(eq(s.ordersTable.id, order.orderId));
    const [bundle] = await tx.select().from(s.courseBundlesTable).where(eq(s.courseBundlesTable.id, order.id));
    assert.equal(paidOrder.status, "paid");
    assert.equal(bundle.paymentStatus, "paid");
    assert.equal(bundle.status, "confirmed");
    assert.equal(bundle.providerPaymentId, null, "no made-up transaction number is left behind");
    assert.equal((bundle.checkoutData.manualSettlement as { actorId: number }).actorId, 999, "who confirmed it is recorded");
    const credits = await tx.select().from(s.creditTransactionsTable).where(eq(s.creditTransactionsTable.userId, buyer.id));
    assert.equal(credits.length, 1, "the bonus credits of an AI 創業家 order are given");
    const letters = await tx.select().from(s.notificationEmailsTable).where(eq(s.notificationEmailsTable.eventKey, `entrepreneur-welcome:order:${order.orderId}`));
    assert.equal(letters.length, 1, "the welcome letter is queued");
    assert.ok((await unsettledPaidOrderIds([order.orderId], tx)).size === 0);
    // After-sales (welcome letter, invoice) no longer refuses the order.
    assert.equal((await loadPaidCourseOrder(order.orderId, tx)).amount, order.amountTwd);

    // A second click, and a gateway callback that finally arrives, add nothing.
    const again = await settleOrderManuallyInTransaction(tx, 999, order.orderId);
    assert.deepEqual(again, { kind: "course", newlySettled: false, needsReview: false });
    assert.equal(await finalizeCohortPaymentInTransaction(tx, { gateway: "newebpay", reference: order.reference, amountTwd: order.amountTwd,
      currency: "TWD", state: "paid", providerPaymentId: "late-gateway-trade-no" }), true);
    assert.equal((await tx.select().from(s.courseSeatEntitlementsTable).where(eq(s.courseSeatEntitlementsTable.bundleId, order.id))).length, 1);
    assert.equal((await tx.select().from(s.servicePurchasesTable).where(eq(s.servicePurchasesTable.orderId, order.orderId))).length, 1);
    assert.equal((await tx.select().from(s.creditTransactionsTable).where(eq(s.creditTransactionsTable.userId, buyer.id))).length, credits.length, "bonus credits are not given twice");
    assert.deepEqual(await enrolled(tx, buyer.id), ["ai-starter", "ai-video", "vibecoding"]);
  });
});

test("a checkout that timed out or failed can still be confirmed by hand; a lapsed class seat is flagged, not silently taken (rollback)", async () => {
  await rollback(async tx => {
    const f = await fixture(tx);
    // The payment link was given up on (the gateway said failed), then the buyer paid by transfer.
    const failed = await reserveCourseBundle(tx, { ...f.base(1, "stripe"), items: [{ planCode: f.code("a") }, { planCode: f.code("b") }] });
    await attachBundleCheckout(tx, failed.id, { type: "redirect", url: "https://example.invalid/never-called", providerId: `cs_fixture_${failed.id}` });
    await finalizeCohortPaymentInTransaction(tx, { gateway: "stripe", reference: failed.reference, amountTwd: failed.amountTwd, currency: "TWD", state: "failed" });
    assert.equal((await tx.select().from(s.ordersTable).where(eq(s.ordersTable.id, failed.orderId)))[0].status, "failed");
    assert.deepEqual(await settleOrderManuallyInTransaction(tx, 1, failed.orderId), { kind: "course", newlySettled: true, needsReview: false });
    assert.deepEqual(await enrolled(tx, f.users[1].id), ["ai-video", "vibecoding"]);
    const [bundle] = await tx.select().from(s.courseBundlesTable).where(eq(s.courseBundlesTable.id, failed.id));
    assert.equal(bundle.providerPaymentId, `cs_fixture_${failed.id}`, "the gateway's own checkout id is kept");

    // A class seat was held at checkout and the hold ran out before staff confirmed the money.
    const seat = await reserveCourseBundle(tx, { ...f.base(2), items: [{ planCode: f.code("seat"), cohortId: f.cohort.id }, { planCode: f.code("b") }] });
    await attachBundleCheckout(tx, seat.id, { type: "redirect", url: "https://example.invalid/never-called" });
    const past = new Date(Date.now() - 60_000);
    await tx.update(s.courseBundlesTable).set({ expiresAt: past }).where(eq(s.courseBundlesTable.id, seat.id));
    await tx.update(s.cohortRegistrationsTable).set({ expiresAt: past }).where(eq(s.cohortRegistrationsTable.orderId, seat.orderId));
    const result = await settleOrderManuallyInTransaction(tx, 1, seat.orderId);
    assert.deepEqual(result, { kind: "course", newlySettled: true, needsReview: true });
    assert.deepEqual(await enrolled(tx, f.users[2].id), ["ai-video", "vibecoding"], "the courses open regardless");
    const [registration] = await tx.select().from(s.cohortRegistrationsTable).where(eq(s.cohortRegistrationsTable.orderId, seat.orderId));
    assert.equal(registration.status, "needs_review");
    assert.equal(registration.paymentStatus, "paid");
  });
});

test("a refunded order is refused, and an order that is not a course order is left alone (rollback)", async () => {
  await rollback(async tx => {
    const f = await fixture(tx);
    const order = await reserveCourseBundle(tx, { ...f.base(3), items: [{ planCode: f.code("a") }, { planCode: f.code("b") }] });
    await tx.update(s.ordersTable).set({ status: "refunded" }).where(eq(s.ordersTable.id, order.orderId));
    await assert.rejects(settleOrderManuallyInTransaction(tx, 1, order.orderId), (err: unknown) => err instanceof ManualSettlementError && /已退款/.test(err.message));
    assert.deepEqual(await enrolled(tx, f.users[3].id), []);

    const [topUp] = await tx.insert(s.ordersTable).values({ userId: f.users[3].id, orderNumber: `${f.key}-topup`, productName: "Credits", amount: 100 }).returning();
    assert.deepEqual(await settleOrderManuallyInTransaction(tx, 1, topUp.id), { kind: "other", newlySettled: false, needsReview: false });
    assert.deepEqual(await enrolled(tx, f.users[3].id), []);
    await assert.rejects(settleOrderManuallyInTransaction(tx, 1, 2_000_000_000), /找不到此訂單/);
  });
});
