import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

test("cohort admin cancellation preserves funds and snapshots; draft FK and paid checks hold (rolled back)", async (t) => {
  if (process.env.NODE_ENV === "production" || process.env.COHORT_DEV_DB_TESTS !== "1") {
    t.skip("Explicit COHORT_DEV_DB_TESTS=1 on development database required");
    return;
  }
  const [{ db, pool }, schema, { eq }, { cancelCohortRegistrations }] = await Promise.all([
    import("@workspace/db"), import("@workspace/db/schema"), import("drizzle-orm"), import("../routes/cohorts"),
  ]);
  const rollback = Symbol("always roll back disposable cohort admin fixtures");
  const suffix = randomUUID();
  try {
    await db.transaction(async (tx) => {
      const [user] = await tx.insert(schema.usersTable).values({
        name: "Cohort admin test", email: `cohort-admin-${suffix}@example.invalid`, passwordHash: "not-a-login",
      }).returning();
      const [course] = await tx.insert(schema.coursesTable).values({
        slug: `cohort-admin-${suffix}`, title: "Disposable cohort course",
      }).returning();
      const sessions = [{ startsAt: "2099-02-01T01:00:00.000Z", endsAt: "2099-02-01T04:00:00.000Z" }];
      const [cohort] = await tx.insert(schema.physicalCohortsTable).values({
        courseId: course.id, name: "Original class", location: "Original venue", priceTwd: 1500, capacity: 2,
        signupDeadline: new Date("2099-01-01"), sessions, status: "open",
      }).returning();
      const snapshot: import("@workspace/db/schema").CohortBookingSnapshot = {
        courseId: course.id, courseSlug: course.slug, courseTitle: course.title,
        cohortName: cohort.name, location: cohort.location, priceTwd: 1500, sessions,
        signupDeadline: cohort.signupDeadline.toISOString(), version: 1, timezone: "Asia/Taipei",
      };
      const common = {
        cohortId: cohort.id, userId: user.id, mode: "existing" as const, gateway: "ecpay" as const,
        amountTwd: 1500, expiresAt: new Date("2099-01-01"), snapshot, name: user.name, email: user.email,
      };
      const [paid] = await tx.insert(schema.cohortRegistrationsTable).values({
        ...common, id: randomUUID(), reference: `paid-${suffix}`, status: "confirmed", paymentStatus: "paid", paidAt: new Date(),
      }).returning();
      const [pending] = await tx.insert(schema.cohortRegistrationsTable).values({
        ...common, id: randomUUID(), reference: `pending-${suffix}`,
      }).returning();
      // Database guards survive callers that accidentally bypass HTTP policy.
      await assert.rejects(tx.transaction(async (savepoint) => {
        await savepoint.delete(schema.physicalCohortsTable).where(eq(schema.physicalCohortsTable.id, cohort.id));
      }));
      await assert.rejects(tx.transaction(async (savepoint) => {
        await savepoint.update(schema.cohortRegistrationsTable).set({ status: "confirmed" }).where(eq(schema.cohortRegistrationsTable.id, pending.id));
      }));
      await assert.rejects(tx.transaction(async (savepoint) => {
        await savepoint.update(schema.physicalCohortsTable).set({ capacity: 0 }).where(eq(schema.physicalCohortsTable.id, cohort.id));
      }));
      await cancelCohortRegistrations(tx, cohort.id);
      await cancelCohortRegistrations(tx, cohort.id); // repeating cancellation does not pretend to refund
      const records = await tx.select().from(schema.cohortRegistrationsTable).where(eq(schema.cohortRegistrationsTable.cohortId, cohort.id));
      const paidAfter = records.find((r) => r.id === paid.id)!;
      const pendingAfter = records.find((r) => r.id === pending.id)!;
      assert.equal(paidAfter.paymentStatus, "paid");
      assert.equal(paidAfter.status, "needs_review");
      assert.equal(paidAfter.needsReview, true);
      assert.match(paidAfter.reviewReason!, /尚未退款/);
      assert.equal(paidAfter.amountTwd, 1500);
      assert.deepEqual(paidAfter.snapshot, snapshot);
      assert.equal(pendingAfter.status, "cancelled");
      assert.equal(pendingAfter.paymentStatus, "pending");
      assert.deepEqual(pendingAfter.snapshot, snapshot);
      throw rollback;
    });
  } catch (error) {
    if (error !== rollback) throw error;
  } finally {
    await pool.end();
  }
});