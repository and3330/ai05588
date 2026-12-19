import assert from "node:assert/strict";
import crypto from "node:crypto";
import test, { after } from "node:test";
import { db, pool } from "@workspace/db";
import * as s from "@workspace/db/schema";
import { and, eq, inArray } from "drizzle-orm";
import { reserveCourseBundle, attachBundleCheckout, claimPartyInvites, revokePartySeats, type BundleInput } from "./courseBundleCommerce";
import { finalizeCohortPaymentInTransaction } from "./cohortCommerce";
import { redeemCourseSeat } from "./courseSeats";

after(async () => { await pool.end(); });
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
function guard() { assert.notEqual(process.env.NODE_ENV, "production"); assert.notEqual(process.env.REPLIT_DEPLOYMENT, "1"); }
async function rollback(fn: (tx: Tx) => Promise<void>) {
  guard(); const marker = Symbol("rollback");
  try { await db.transaction(async tx => { await fn(tx); throw marker; }); } catch (error) { if (error !== marker) throw error; }
}

/** A three-person voucher plan for vibecoding, an ordinary ai-video plan, a buyer, and an existing (unpaid) account. */
async function fixture(tx: Tx) {
  const key = `party-fixture-${crypto.randomUUID()}`;
  const courses = await tx.select().from(s.coursesTable).where(inArray(s.coursesTable.slug, ["vibecoding", "ai-video"]));
  assert.equal(courses.length, 2, "The vibecoding and ai-video course records must exist");
  const course = courses.find(c => c.slug === "vibecoding")!;
  const [product] = await tx.insert(s.productsTable).values({ slug: key, title: "Disposable party test", originalPrice: 10000, currency: "TWD", deadline: new Date("2099-01-01") }).returning();
  const [party] = await tx.insert(s.productPlansTable).values({ productId: product.id, code: `${key}-party`, title: "三人同行", price: 6560,
    grantsCourseCodes: ["vibecoding"], includesPhysicalClass: true, seatDeliveryMode: "physical", allowPhysicalAddon: false, partySize: 3 }).returning();
  const [single] = await tx.insert(s.productPlansTable).values({ productId: product.id, code: `${key}-single`, title: "單人", price: 3280,
    grantsCourseCodes: ["vibecoding"], includesPhysicalClass: true, seatDeliveryMode: "physical", allowPhysicalAddon: false }).returning();
  const [other] = await tx.insert(s.productPlansTable).values({ productId: product.id, code: `${key}-video`, title: "影音線上", price: 4000,
    grantsCourseCodes: ["ai-video"] }).returning();
  const [buyer, existing] = await tx.insert(s.usersTable).values([
    { name: "Buyer", email: `${key}-buyer@example.invalid`, passwordHash: "not-a-password", isActive: false },
    { name: "Existing friend", email: `${key}-friend@example.invalid`, passwordHash: "not-a-password", isActive: false },
  ]).returning();
  const [cohort] = await tx.insert(s.physicalCohortsTable).values({ courseId: course.id, name: key, location: "Disposable fixture", deliveryMode: "physical",
    capacity: 30, status: "open", signupDeadline: new Date(Date.now() + 7 * 86400_000),
    sessions: [{ startsAt: new Date(Date.now() + 9 * 86400_000).toISOString(), endsAt: new Date(Date.now() + 9 * 86400_000 + 3600_000).toISOString() }] }).returning();
  const newEmail = `${key}-new@example.invalid`;
  const companions = [{ name: "Existing friend", email: existing.email.toUpperCase() }, { name: "New friend", email: newEmail }];
  const input = (overrides: Partial<BundleInput> = {}): BundleInput => ({ userId: buyer.id, gateway: "stripe", contractVersion: "v1.2", statusTokenHash: "fixture-token",
    items: [{ planCode: party.code, companions }], ...overrides });
  return { key, course, party, single, other, buyer, existing, cohort, newEmail, companions, input };
}

test("a party plan is bought alone, names exactly the others, and takes no other discount (rollback)", async () => {
  await rollback(async tx => {
    const f = await fixture(tx);
    await assert.rejects(reserveCourseBundle(tx, f.input({ items: [{ planCode: f.party.code, companions: f.companions.slice(0, 1) }] })), /另外 2 位同行者/);
    await assert.rejects(reserveCourseBundle(tx, f.input({ items: [{ planCode: f.party.code, companions: [f.companions[1], { ...f.companions[1], name: "Twin" }] }] })), /不可重複/);
    await assert.rejects(reserveCourseBundle(tx, f.input({ items: [{ planCode: f.party.code, companions: [f.companions[0], { name: "Me", email: f.buyer.email }] }] })), /購買人相同/);
    await assert.rejects(reserveCourseBundle(tx, f.input({ partnerCode: "ANYCODE" })), /優惠碼/);
    await assert.rejects(reserveCourseBundle(tx, f.input({ items: [{ planCode: f.party.code, companions: f.companions }, { planCode: f.other.code }] })), /單獨結帳/);
    await assert.rejects(reserveCourseBundle(tx, f.input({ items: [{ planCode: f.single.code, companions: f.companions }] })), /不是同行方案/);
    const row = await reserveCourseBundle(tx, f.input());
    assert.equal(row.amountTwd, 6560, "the plan price is the whole party's price");
    assert.equal(row.discountTwd, 0);
    assert.equal(row.items[0].partySize, 3);
    assert.deepEqual(row.items[0].companions?.map(c => c.email), [f.existing.email, f.newEmail].sort(), "emails stored lower-cased in a stable order");
  });
});

test("paying a party order gives every person the course and a voucher once; companions redeem their own; revoking takes back the unused ones (rollback)", async () => {
  await rollback(async tx => {
    const f = await fixture(tx);
    const row = await reserveCourseBundle(tx, f.input());
    const providerId = `fixture-${row.id}`;
    await attachBundleCheckout(tx, row.id, { type: "redirect", url: "https://example.invalid/never-called", providerId });
    const payment = { gateway: "stripe", reference: row.reference, amountTwd: row.amountTwd, currency: "TWD", state: "paid" as const, providerPaymentId: providerId };
    assert.equal(await finalizeCohortPaymentInTransaction(tx, payment), true);
    assert.equal(await finalizeCohortPaymentInTransaction(tx, payment), true, "a repeated payment notice changes nothing");

    const [created] = await tx.select().from(s.usersTable).where(eq(s.usersTable.email, f.newEmail));
    assert.ok(created, "an account is created for a companion without one");
    assert.equal(created.isActive, true);
    const [existing] = await tx.select().from(s.usersTable).where(eq(s.usersTable.id, f.existing.id));
    assert.equal(existing.isActive, true, "an existing unpaid account is activated");
    const people = [f.buyer.id, f.existing.id, created.id];
    for (const userId of people) {
      const enrolled = await tx.select().from(s.courseEnrollmentsTable).where(and(eq(s.courseEnrollmentsTable.userId, userId), eq(s.courseEnrollmentsTable.courseId, f.course.id)));
      assert.equal(enrolled.length, 1, `user ${userId} gets the course`);
    }
    const seats = await tx.select().from(s.courseSeatEntitlementsTable).where(eq(s.courseSeatEntitlementsTable.bundleId, row.id));
    assert.deepEqual(seats.map(seat => seat.userId).sort(), [...people].sort(), "one voucher per person, issued once");
    const [paid] = await tx.select().from(s.courseBundlesTable).where(eq(s.courseBundlesTable.id, row.id));
    const members = paid.checkoutData.partyMembers as s.PartyMember[];
    assert.equal(members.length, 2);
    assert.deepEqual(members.map(m => m.created).sort(), [false, true]);

    const queued = await tx.select().from(s.notificationEmailsTable).where(and(
      eq(s.notificationEmailsTable.kind, "party_invite"), eq(s.notificationEmailsTable.reference, row.id)));
    assert.equal(queued.length, 2, "payment atomically queues each companion's invitation");
    assert.ok(queued.every(n => n.status === "pending" && n.payloadEncrypted && !n.sentAt));
    assert.ok(members.every(m => !m.invitedAt), "queued is not the same as sent");
    const welcome = await tx.select().from(s.notificationEmailsTable).where(eq(
      s.notificationEmailsTable.eventKey, `order-paid:${row.orderId}`));
    assert.equal(welcome.length, 1, "repeated payment confirmation cannot duplicate the buyer's welcome");
    const [withToken] = await tx.select().from(s.usersTable).where(eq(s.usersTable.id, created.id));
    assert.ok(withToken.resetToken && withToken.resetTokenExpiresAt && withToken.resetTokenExpiresAt.getTime() > Date.now() + 13 * 86400_000);
    assert.equal(await claimPartyInvites(tx, "stripe", row.reference), null, "each companion is emailed once");

    const friendSeat = seats.find(seat => seat.userId === created.id)!;
    const redeemed = await redeemCourseSeat(tx, created.id, friendSeat.id, f.cohort.id);
    assert.ok(redeemed.registrationId, "a companion picks a date with their own voucher");
    await assert.rejects(redeemCourseSeat(tx, f.existing.id, friendSeat.id, f.cohort.id), /找不到選班資格/, "nobody else can use it");

    const revoked = await revokePartySeats(tx, f.buyer.id, row.orderId, "全額退款");
    assert.equal(revoked.people.length, 3);
    assert.equal(revoked.revokedSeats, 2, "the two unused vouchers are taken back");
    assert.equal(revoked.redeemedSeats, 1, "the used one is left for the class roster");
    const again = await revokePartySeats(tx, f.buyer.id, row.orderId, "全額退款");
    assert.equal(again.revokedSeats, 0);
  });
});
