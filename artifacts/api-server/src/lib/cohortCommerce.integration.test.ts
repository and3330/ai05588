import assert from "node:assert/strict";
import crypto from "node:crypto";
import test, { after } from "node:test";

after(async () => { const { pool } = await import("@workspace/db"); await pool.end(); });

test("cohort reservations: capacity, immutable prices, late settlement and idempotency (rollback)", async () => {
  const [{ db }, s, commerce, { eq, and }] = await Promise.all([
    import("@workspace/db"), import("@workspace/db/schema"), import("./cohortCommerce"), import("drizzle-orm"),
  ]);
  const marker = Symbol("rollback");
  const key = `cohort-test-${Date.now()}`;
  try {
    await db.transaction(async tx => {
      const [course] = await tx.insert(s.coursesTable).values({ slug: key, title: "Cohort fixture", isActive: true }).returning();
      const [product] = await tx.insert(s.productsTable).values({
        slug: key, title: "Fixture", originalPrice: 500, currency: "TWD", deadline: new Date("2099-01-01"),
      }).returning();
      const [plan] = await tx.insert(s.productPlansTable).values({
        productId: product.id, code: key, title: "Fixture plan", price: 500, grantsCourseCodes: [course.slug],
      }).returning();
      const [service] = await tx.insert(s.servicesTable).values({
        slug: `${key}-service`, name: "Original service snapshot", price: 25000, currency: "TWD",
      }).returning();
      await tx.insert(s.productPlanServicesTable).values({ productPlanId: plan.id, serviceId: service.id });
      const users = await tx.insert(s.usersTable).values([1, 2, 3].map(i => ({
        name: "Cohort fixture", email: `${key}-${i}@example.invalid`, passwordHash: "not-a-password",
      }))).returning();
      const [cohort] = await tx.insert(s.physicalCohortsTable).values({
        courseId: course.id, name: "Test cohort", location: "Test", priceTwd: 1000, capacity: 1,
        status: "open", signupDeadline: new Date(Date.now() + 7 * 86400_000),
        sessions: [{ startsAt: new Date(Date.now() + 8 * 86400_000).toISOString(), endsAt: new Date(Date.now() + 8 * 86400_000 + 3600_000).toISOString() }],
      }).returning();
      const input = { cohortId: cohort.id, userId: users[0].id, mode: "bundle" as const, gateway: "stripe" as const, planCode: plan.code, contractVersion: "v1.2" };
      await assert.rejects(commerce.reserveCohort(tx, { ...input, addonIds: [-1] }), /加購/);
      await assert.rejects(commerce.reserveCohort(tx, { ...input, mode: "existing" }), /先購買/);
      const first = await commerce.reserveCohort(tx, { ...input, addonIds: [service.id] });
      assert.equal(first.amountTwd, 1750);
      assert.match(first.reference, /^COH[A-Za-z0-9]{1,17}$/);
      await assert.rejects(commerce.reserveCohort(tx, input), /正在建立/);
      await tx.update(s.cohortRegistrationsTable).set({
        checkoutData: { ...first.checkoutData, checkout: { type: "redirect", url: "https://example.invalid/fixture" } },
      }).where(eq(s.cohortRegistrationsTable.id, first.id));
      const resumed = await commerce.reserveCohort(tx, { ...input, mode: "existing" });
      assert.equal(resumed.id, first.id, "continue-payment reuses original hold even when capacity is full");
      assert.equal(resumed.amountTwd, 1750, "resume preserves the original online + physical + service basket");
      await assert.rejects(commerce.reserveCohort(tx, { ...input, userId: users[1].id }), /名額已滿/);
      const payment = { gateway: first.gateway, reference: first.reference, amountTwd: 1750, currency: "TWD", state: "paid" as const, providerPaymentId: `${key}-p1` };
      await commerce.attachCohortCheckoutInTransaction(tx, first.id, { type: "redirect", url: "https://example.invalid/fixture", providerId: payment.providerPaymentId });
      await assert.rejects(commerce.finalizeCohortPaymentInTransaction(tx, { ...payment, providerPaymentId: `${key}-wrong` }), /原結帳/);
      await assert.rejects(commerce.finalizeCohortPaymentInTransaction(tx, { ...payment, providerPaymentId: undefined }), /缺少/);
      await assert.rejects(commerce.finalizeCohortPaymentInTransaction(tx, { ...payment, amountTwd: 1499 }), /金額/);
      await assert.rejects(commerce.finalizeCohortPaymentInTransaction(tx, { ...payment, currency: "USD" }), /幣別/);
      await tx.update(s.productPlansTable).set({ price: 9000, grantsCourseCodes: [] }).where(eq(s.productPlansTable.id, plan.id));
      await tx.update(s.servicesTable).set({ price: 900000, name: "Changed catalog", isActive: false }).where(eq(s.servicesTable.id, service.id));
      await tx.update(s.cohortRegistrationsTable).set({ expiresAt: new Date(Date.now() - 1000) }).where(eq(s.cohortRegistrationsTable.id, first.id));
      await commerce.expireCohortHolds(tx, cohort.id);
      // A replacement hold consumes the freed seat. The old late payment must never take it.
      await tx.insert(s.courseEnrollmentsTable).values({ userId: users[1].id, courseId: course.id, source: "fixture" });
      const second = await commerce.reserveCohort(tx, { ...input, userId: users[1].id, mode: "existing" });
      assert.equal(second.amountTwd, 1000);
      assert.equal(await commerce.finalizeCohortPaymentInTransaction(tx, payment), true);
      const [late] = await tx.select().from(s.cohortRegistrationsTable).where(eq(s.cohortRegistrationsTable.id, first.id));
      assert.equal(late.status, "needs_review");
      assert.equal(late.paymentStatus, "paid");
      const grants = await tx.select().from(s.courseEnrollmentsTable).where(and(eq(s.courseEnrollmentsTable.userId, users[0].id), eq(s.courseEnrollmentsTable.courseId, course.id)));
      assert.equal(grants.length, 1, "late paid still grants the snapshotted online course");
      const eventsBefore = await tx.select().from(s.courseEnrollmentEventsTable).where(eq(s.courseEnrollmentEventsTable.userId, users[0].id));
      await commerce.finalizeCohortPaymentInTransaction(tx, payment);
      await commerce.finalizeCohortPaymentInTransaction(tx, { ...payment, state: "failed" });
      const eventsAfter = await tx.select().from(s.courseEnrollmentEventsTable).where(eq(s.courseEnrollmentEventsTable.userId, users[0].id));
      assert.equal(eventsAfter.length, eventsBefore.length, "duplicate settlement grants exactly once");
      await commerce.finalizeCohortPaymentInTransaction(tx, { ...payment, reference: second.reference, amountTwd: 1000, providerPaymentId: `${key}-p2` });
      await assert.rejects(commerce.attachCohortCheckoutInTransaction(tx, second.id, { type: "redirect", providerId: `${key}-wrong-attachment` }), /已綁定/);
      await commerce.attachCohortCheckoutInTransaction(tx, second.id, { type: "redirect", providerId: `${key}-p2` });
      const [confirmed] = await tx.select().from(s.cohortRegistrationsTable).where(eq(s.cohortRegistrationsTable.id, second.id));
      assert.equal(confirmed.status, "confirmed");
      const [order] = await tx.select().from(s.ordersTable).where(eq(s.ordersTable.id, first.orderId!));
      assert.equal(order.status, "paid");
      assert.equal(order.amountMinor, 175000);
      const purchases = await tx.select().from(s.servicePurchasesTable).where(eq(s.servicePurchasesTable.orderId, first.orderId!));
      assert.equal(purchases.length, 1, "service granted exactly once even after repeated and late callbacks");
      assert.equal(purchases[0].serviceNameSnapshot, "Original service snapshot");
      const [activated] = await tx.select().from(s.usersTable).where(eq(s.usersTable.id, users[0].id));
      assert.equal(activated.isActive, true, "paid guests can pass the login activation check");
      const [offlineCohort] = await tx.insert(s.physicalCohortsTable).values({
        courseId: course.id, name: "Offline fixture", location: "Test", priceTwd: 1000, capacity: 2,
        status: "open", signupDeadline: new Date(Date.now() + 2 * 86400_000), sessions: cohort.sessions,
      }).returning();
      const offline = await commerce.reserveCohort(tx, { ...input, cohortId: offlineCohort.id,
        userId: users[1].id, mode: "existing", gateway: "newebpay", paymentMethod: "atm" });
      assert.equal(offline.expiresAt.getTime(), offlineCohort.signupDeadline.getTime(), "ATM hold is capped at signup deadline");
      assert.ok(first.expiresAt.getTime() - first.createdAt.getTime() <= 3600_000 + 5000, "cards get a short hold");
      const offlinePayment = { ...payment, gateway: "newebpay", reference: offline.reference, amountTwd: 1000, providerPaymentId: `${key}-p3` };
      await commerce.finalizeCohortPaymentInTransaction(tx, { ...offlinePayment, state: "pending", providerExpiresAt: new Date(Date.now() + 20 * 86400_000) });
      const [notExtended] = await tx.select().from(s.cohortRegistrationsTable).where(eq(s.cohortRegistrationsTable.id, offline.id));
      assert.equal(notExtended.expiresAt.getTime(), offline.expiresAt.getTime(), "provider cannot extend local capacity hold");
      await commerce.finalizeCohortPaymentInTransaction(tx, { ...offlinePayment, state: "failed" });
      await commerce.finalizeCohortPaymentInTransaction(tx, offlinePayment);
      const [failedThenPaid] = await tx.select().from(s.cohortRegistrationsTable).where(eq(s.cohortRegistrationsTable.id, offline.id));
      assert.equal(failedThenPaid.status, "needs_review", "failed reservations never silently reacquire a seat");
      assert.equal(await commerce.finalizeCohortPaymentInTransaction(tx, { ...payment, reference: "COHunknown" }), false);
      throw marker;
    });
  } catch (error) { if (error !== marker) throw error; }
});

test("two independent connections cannot reserve the last seat (disposable development fixtures)", async () => {
  assert.notEqual(process.env.NODE_ENV, "production", "Development fixture test must never run in production");
  assert.notEqual(process.env.REPLIT_DEPLOYMENT, "1", "Development fixture test must never run in a deployment");
  const [{ db }, s, commerce, { eq, inArray, sql }] = await Promise.all([
    import("@workspace/db"), import("@workspace/db/schema"), import("./cohortCommerce"), import("drizzle-orm"),
  ]);
  const key = `cohort-concurrency-${crypto.randomUUID()}`;
  let cohortId: number | undefined;
  let courseId: number | undefined;
  let userIds: number[] = [];
  const guestPassword = "disposable-fixture-password";
  const guestPasswordHash = await (await import("bcryptjs")).hash(guestPassword, 4);
  try {
    await db.transaction(async tx => {
      const [course] = await tx.insert(s.coursesTable).values({ slug: key, title: "Disposable concurrency fixture", isActive: true }).returning();
      courseId = course.id;
      const users = await tx.insert(s.usersTable).values([1, 2].map(i => ({
        name: "Disposable fixture", email: `${key}-${i}@example.invalid`, passwordHash: guestPasswordHash,
      }))).returning();
      userIds = users.map(user => user.id);
      await tx.insert(s.courseEnrollmentsTable).values(userIds.map(userId => ({ userId, courseId: course.id, source: "fixture" })));
      const [cohort] = await tx.insert(s.physicalCohortsTable).values({
        courseId: course.id, name: key, location: "Disposable test", priceTwd: 1000, capacity: 1,
        status: "open", signupDeadline: new Date(Date.now() + 7 * 86400_000),
        sessions: [{ startsAt: new Date(Date.now() + 8 * 86400_000).toISOString(), endsAt: new Date(Date.now() + 9 * 86400_000).toISOString() }],
      }).returning();
      cohortId = cohort.id;
    });
    let ready = 0;
    let release!: () => void;
    const barrier = new Promise<void>(resolve => { release = resolve; });
    const pids: number[] = [];
    const results = await Promise.allSettled(userIds.map(userId => db.transaction(async tx => {
      await tx.execute(sql`SET LOCAL lock_timeout = '5s'`);
      const pid = await tx.execute(sql`SELECT pg_backend_pid() AS pid`);
      pids.push(Number(pid.rows[0].pid));
      if (++ready === 2) release();
      await barrier;
      return commerce.reserveCohort(tx, { cohortId: cohortId!, userId, mode: "existing", gateway: "stripe",
        statusTokenHash: crypto.createHash("sha256").update(`${key}-token`).digest("hex") });
    })));
    assert.equal(new Set(pids).size, 2, "test actually uses two separate PostgreSQL connections");
    assert.equal(results.filter(result => result.status === "fulfilled").length, 1);
    const rejected = results.find(result => result.status === "rejected");
    assert.ok(rejected?.status === "rejected");
    assert.match(rejected.reason.message, /名額已滿/);
    const rows = await db.select().from(s.cohortRegistrationsTable).where(eq(s.cohortRegistrationsTable.cohortId, cohortId!));
    assert.equal(rows.length, 1, "exactly one durable hold and order");
    await commerce.attachCohortCheckout(rows[0].id, { type: "redirect", url: "https://example.invalid/fixture", providerId: `${key}-checkout` });
    const { default: router } = await import("../routes/cohortCheckout");
    const layer = (router as any).stack.find((item: any) => Array.isArray(item.route?.path) && item.route.path.includes("/cohort-registrations/:id/status"));
    assert.ok(layer, "public token status API registered");
    const status = async (userId?: number, token?: string) => {
      const response = { code: 200, body: undefined as any, status(code: number) { this.code = code; return this; },
        json(body: unknown) { this.body = body; return this; }, setHeader() {} };
      await layer.route.stack[0].handle({ session: { userId }, params: { id: rows[0].id }, query: token ? { token } : {} }, response);
      return response;
    };
    assert.equal((await status()).code, 404, "anonymous caller cannot discover registration");
    assert.equal((await status(undefined, "wrong-token")).code, 404);
    const guest = await status(undefined, `${key}-token`);
    assert.equal(guest.code, 200);
    assert.equal(guest.body.checkout.url, "https://example.invalid/fixture", "unexpired guest can resume cached checkout");
    assert.equal((await status(rows[0].userId)).body.registration.id, rows[0].id, "owner needs no token");
    const checkoutLayer = (router as any).stack.find((item: any) => item.route?.path === "/cohorts/checkout");
    const guestResume = async (password: string) => {
      const response = { code: 200, body: undefined as any, status(code: number) { this.code = code; return this; },
        json(body: unknown) { this.body = body; return this; } };
      await checkoutLayer.route.stack.at(-1).handle({
        session: {}, ip: "127.0.0.1", body: { cohortId, mode: "bundle", gateway: "stripe",
          name: "Disposable fixture", phone: "0900000000", password,
          email: `${key}-${userIds.indexOf(rows[0].userId) + 1}@example.invalid` },
      }, response);
      return response;
    };
    assert.equal((await guestResume("incorrect-password")).code, 401);
    const resumedGuest = await guestResume(guestPassword);
    assert.equal(resumedGuest.code, 200);
    assert.equal(resumedGuest.body.resumed, true);
    assert.equal(resumedGuest.body.registrationId, rows[0].id, "password resume keeps the existing reservation");
    assert.match(resumedGuest.body.statusToken, /^[a-f0-9]{64}$/, "fresh browser receives a new status token");
    assert.equal((await status(undefined, `${key}-token`)).code, 404, "old token revoked atomically");
    assert.equal((await status(undefined, resumedGuest.body.statusToken)).code, 200, "new token works without a session");
    await db.update(s.cohortRegistrationsTable).set({ expiresAt: new Date(Date.now() - 1000) }).where(eq(s.cohortRegistrationsTable.id, rows[0].id));
    const expired = await status(undefined, resumedGuest.body.statusToken);
    assert.equal(expired.body.registration.status, "expired");
    assert.equal(expired.body.checkout, undefined, "expired status never exposes resumable checkout");
  } finally {
    // No providers, callbacks or grants: delete only IDs allocated by this disposable fixture.
    await db.transaction(async tx => {
      if (cohortId) {
        const rows = await tx.select().from(s.cohortRegistrationsTable).where(eq(s.cohortRegistrationsTable.cohortId, cohortId));
        const orderIds = rows.flatMap(row => row.orderId ? [row.orderId] : []);
        await tx.delete(s.cohortRegistrationsTable).where(eq(s.cohortRegistrationsTable.cohortId, cohortId));
        if (orderIds.length) {
          await tx.delete(s.purchaseAgreementsTable).where(inArray(s.purchaseAgreementsTable.orderId, orderIds));
          await tx.delete(s.orderLinesTable).where(inArray(s.orderLinesTable.orderId, orderIds));
          await tx.delete(s.ordersTable).where(inArray(s.ordersTable.id, orderIds));
        }
        await tx.delete(s.physicalCohortsTable).where(eq(s.physicalCohortsTable.id, cohortId));
      }
      if (userIds.length) {
        await tx.delete(s.courseEnrollmentsTable).where(inArray(s.courseEnrollmentsTable.userId, userIds));
        await tx.delete(s.usersTable).where(inArray(s.usersTable.id, userIds));
      }
      if (courseId) await tx.delete(s.coursesTable).where(eq(s.coursesTable.id, courseId));
    });
  }
});