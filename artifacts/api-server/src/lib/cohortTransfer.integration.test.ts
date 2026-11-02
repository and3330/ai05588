import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

test("admin transfer keeps paid rights, rejects stale/wrong/full/expired targets; rollback fixtures", async t => {
  if (process.env.NODE_ENV === "production" || process.env.COHORT_DEV_DB_TESTS !== "1") { t.skip("development opt-in required"); return; }
  const [{ db, pool }, s, { eq }, { transferCohort }] = await Promise.all([
    import("@workspace/db"), import("@workspace/db/schema"), import("drizzle-orm"), import("./cohortTransfer"),
  ]);
  const rollback = Symbol();
  try {
    await db.transaction(async tx => {
      const id = randomUUID();
      const [user] = await tx.insert(s.usersTable).values({ name: "Transfer fixture", email: `${id}@example.invalid`, passwordHash: "not-login" }).returning();
      const [course] = await tx.insert(s.coursesTable).values({ slug: id, title: "Transfer fixture" }).returning();
      const base = { courseId: course.id, name: "Original", location: "Venue", capacity: 1, status: "open" as const,
        signupDeadline: new Date("2099-01-01"), sessions: [{ startsAt: "2099-02-01T01:00:00.000Z", endsAt: "2099-02-01T04:00:00.000Z" }] };
      const [a, b, live] = await tx.insert(s.physicalCohortsTable).values([base, { ...base, name: "New" }, { ...base, deliveryMode: "live" }]).returning();
      const snapshot = { courseId: course.id, courseSlug: course.slug, courseTitle: course.title, cohortName: a.name,
        location: a.location, sessions: a.sessions, priceTwd: 1500, signupDeadline: a.signupDeadline.toISOString(), version: 1, timezone: "Asia/Taipei" as const };
      const [row] = await tx.insert(s.cohortRegistrationsTable).values({
        id, reference: id, cohortId: a.id, userId: user.id, mode: "existing", gateway: "ecpay", amountTwd: 1500,
        expiresAt: new Date("2099-01-01"), snapshot, status: "confirmed", paymentStatus: "paid", name: user.name, email: user.email,
      }).returning();
      const [voucher] = await tx.insert(s.courseSeatEntitlementsTable).values({
        id: randomUUID(), source: "admin", issuedByActorId: user.id, reason: "test", userId: user.id,
        courseId: course.id, courseSlug: course.slug, courseTitle: course.title, planCode: "fixture",
        deliveryMode: "physical", registrationId: row.id, redeemedAt: new Date(), expiresAt: new Date("2099-01-01"),
      }).returning();
      const {cancelCohortHold} = await import("./cancelCohortHold");
      const {occupied,finalizeCohortPaymentInTransaction} = await import("./cohortCommerce");
      await assert.rejects(cancelCohortHold(tx,{registrationId:row.id,cohortId:a.id,actorId:user.id,reason:"未付款"}),/付款狀態/);
      const pendingId = randomUUID();
      const [pending] = await tx.insert(s.cohortRegistrationsTable).values({
        ...row,id:pendingId,reference:pendingId,status:"held",paymentStatus:"pending",cohortId:live.id,
      }).returning();
      assert.equal(await occupied(tx,live.id),1);
      const cancelInput = {registrationId:pending.id,cohortId:live.id,actorId:user.id,reason:"學員未付款"};
      await assert.rejects(cancelCohortHold(tx,{...cancelInput,reason:" "}),/原因/);
      await assert.rejects(cancelCohortHold(tx,{...cancelInput,cohortId:a.id}),/找不到/);
      const cancelled = await cancelCohortHold(tx,cancelInput);
      assert.equal(cancelled.status,"cancelled");
      assert.equal(cancelled.paymentStatus,"pending");
      assert.equal(cancelled.amountTwd,pending.amountTwd);
      assert.equal(await occupied(tx,live.id),0);
      assert.deepEqual((await cancelCohortHold(tx,cancelInput)).checkoutData,cancelled.checkoutData);
      await finalizeCohortPaymentInTransaction(tx,{gateway:"ecpay",reference:pending.reference,amountTwd:pending.amountTwd,currency:"TWD",state:"paid"});
      const [late] = await tx.select().from(s.cohortRegistrationsTable).where(eq(s.cohortRegistrationsTable.id,pending.id));
      assert.equal(late.status,"needs_review");
      assert.equal(late.paymentStatus,"paid");
      assert.ok(late.checkoutData.holdCancellation);
      await tx.delete(s.cohortRegistrationsTable).where(eq(s.cohortRegistrationsTable.id,pending.id));
      const input = { registrationId: row.id, fromCohortId: a.id, targetCohortId: b.id, actorId: user.id, reason: "Student request", transferCount: 0 };
      const reject = (data: typeof input, re: RegExp) => assert.rejects(tx.transaction(sp => transferCohort(sp, data)), re);
      await reject({ ...input, targetCohortId: live.id }, /同授課/);
      const otherId = randomUUID();
      await tx.insert(s.cohortRegistrationsTable).values({ ...row, id: otherId, reference: otherId, cohortId: b.id });
      await reject(input, /額滿/);
      await tx.delete(s.cohortRegistrationsTable).where(eq(s.cohortRegistrationsTable.id, otherId));
      await tx.update(s.courseSeatEntitlementsTable).set({ expiresAt: new Date("2020-01-01") }).where(eq(s.courseSeatEntitlementsTable.id, voucher.id));
      await reject(input, /到期/);
      await tx.update(s.courseSeatEntitlementsTable).set({ expiresAt: voucher.expiresAt }).where(eq(s.courseSeatEntitlementsTable.id, voucher.id));
      const result = await transferCohort(tx, input);
      assert.equal(result.cohortId, b.id);
      assert.equal(result.amountTwd, row.amountTwd);
      assert.equal(result.paymentStatus, "paid");
      assert.deepEqual(result.courseGrantSnapshot, row.courseGrantSnapshot);
      assert.equal(result.orderId, row.orderId);
      assert.equal(result.snapshot.cohortName, b.name);
      assert.deepEqual((result.checkoutData.cohortTransfers as any[])[0].previousSnapshot, snapshot);
      assert.deepEqual((await tx.select().from(s.courseSeatEntitlementsTable).where(eq(s.courseSeatEntitlementsTable.id, voucher.id)))[0], voucher);
      await reject(input, /已被更新/);
      const { cancelCohortRegistrations } = await import("../routes/cohorts");
      const { assertSafeCohortEdit, parseCohortInput, CANCELLED_COHORT_REVIEW_REASON } = await import("./cohortAdminPolicy");
      // Exercise real JSONB round-trip, not a JS object with matching key order.
      const [stored] = await tx.select().from(s.physicalCohortsTable).where(eq(s.physicalCohortsTable.id, b.id));
      for (const status of ["closed", "cancelled"]) {
        const next = parseCohortInput({ ...stored, status, signupDeadline: stored.signupDeadline.toISOString() });
        assert.doesNotThrow(() => assertSafeCohortEdit(stored, next, true, 1));
      }
      await tx.update(s.physicalCohortsTable).set({ status: "cancelled" }).where(eq(s.physicalCohortsTable.id, b.id));
      // Cancellation must not overwrite another financial review with a movable reason.
      await tx.update(s.cohortRegistrationsTable).set({ status: "needs_review", needsReview: true, reviewReason: "付款金額不符" }).where(eq(s.cohortRegistrationsTable.id, id));
      await cancelCohortRegistrations(tx, b.id);
      const back = { ...input, fromCohortId: b.id, targetCohortId: a.id, transferCount: 1 };
      await reject(back, /其他待處理/);
      await tx.update(s.cohortRegistrationsTable).set({ status: "confirmed", needsReview: false, reviewReason: null }).where(eq(s.cohortRegistrationsTable.id, id));
      await cancelCohortRegistrations(tx, b.id);
      await cancelCohortRegistrations(tx, b.id);
      const movedFromCancelled = await transferCohort(tx, back);
      assert.equal(movedFromCancelled.status, "confirmed");
      assert.equal(movedFromCancelled.needsReview, false);
      assert.equal(movedFromCancelled.reviewReason, null);
      assert.equal(movedFromCancelled.paymentStatus, "paid");
      assert.equal(movedFromCancelled.amountTwd, row.amountTwd);
      assert.equal((movedFromCancelled.checkoutData.cohortTransfers as any[])[1].previousReviewReason, CANCELLED_COHORT_REVIEW_REASON);
      assert.deepEqual((await tx.select().from(s.courseSeatEntitlementsTable).where(eq(s.courseSeatEntitlementsTable.id, voucher.id)))[0], voucher);
      throw rollback;
    });
  } catch (e) { if (e !== rollback) throw e; }
  finally { await pool.end(); }
});
