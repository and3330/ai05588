import assert from "node:assert/strict";
import crypto from "node:crypto";
import test, { after } from "node:test";
import { db, pool } from "@workspace/db";
import * as s from "@workspace/db/schema";
import { eq, inArray } from "drizzle-orm";
import { reserveCohort, attachCohortCheckoutInTransaction, finalizeCohortPaymentInTransaction, type CohortGateway } from "./cohortCommerce";
import { reserveCourseBundle, attachBundleCheckout } from "./courseBundleCommerce";

after(async () => { await pool.end(); });
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
const gateways: CohortGateway[] = ["stripe", "ecpay", "newebpay", "airwallex", "pay4u"];
function guard() {
  assert.notEqual(process.env.NODE_ENV, "production");
  assert.notEqual(process.env.REPLIT_DEPLOYMENT, "1");
}
async function rollback(fn: (tx: Tx) => Promise<void>) {
  guard();
  const marker = Symbol("rollback physical pricing fixtures");
  try { await db.transaction(async tx => { await fn(tx); throw marker; }); }
  catch (error) { if (error !== marker) throw error; }
}
async function fixture(tx: Tx) {
  const key = `physical-addon-${crypto.randomUUID()}`;
  const courses = await tx.select().from(s.coursesTable).where(inArray(s.coursesTable.slug, ["vibecoding", "ai-video"]));
  assert.equal(courses.length, 2);
  const [product] = await tx.insert(s.productsTable).values({
    slug: key, title: "Disposable physical pricing fixture", originalPrice: 5000, currency: "TWD", deadline: new Date("2099-01-01"),
  }).returning();
  const plans = await tx.insert(s.productPlansTable).values(courses.map((course, i) => ({
    productId: product.id, code: `${key}-${i}`, title: key, price: 5000, grantsCourseCodes: [course.slug],
  }))).returning();
  const cohorts = await tx.insert(s.physicalCohortsTable).values(courses.map((course, i) => ({
    courseId: course.id, name: key, location: "Disposable pricing fixture", capacity: 100, status: "open" as const,
    signupDeadline: new Date("2099-01-01"),
    sessions: [{ startsAt: `2099-02-0${i + 1}T01:00:00.000Z`, endsAt: `2099-02-0${i + 1}T04:00:00.000Z` }],
  }))).returning();
  const users = await tx.insert(s.usersTable).values(Array.from({ length: 60 }, (_, i) => ({
    name: "Disposable fixture", email: `${key}-${i}@example.invalid`, passwordHash: "not-a-password",
  }))).returning();
  await tx.insert(s.commerceSettingsTable).values({ key: "dual_course_offer", value: { enabled: true, discountTwd: 0 } })
    .onConflictDoUpdate({ target: s.commerceSettingsTable.key, set: { value: { enabled: true, discountTwd: 0 } } });
  const single = (userIndex: number, gateway: CohortGateway = "stripe") => ({
    cohortId: cohorts[0].id, userId: users[userIndex].id, mode: "bundle" as const, gateway,
    planCode: plans[0].code, contractVersion: "v1.2",
  });
  const bundle = (userIndex: number, gateway: CohortGateway = "stripe") => ({
    userId: users[userIndex].id, gateway, contractVersion: "v1.2", statusTokenHash: key,
    items: plans.map((plan, i) => ({ planCode: plan.code, cohortId: cohorts[i].id })),
  });
  return { key, courses, plans, cohorts, users, single, bundle };
}

test("server enrollment determines new/alumni amounts before grants in every reserve path and gateway (rollback)", async () => {
  await rollback(async tx => {
    const f = await fixture(tx);
    assert.equal(f.plans[0].allowPhysicalAddon, true);
    assert.equal(f.cohorts[0].newStudentPriceTwd, 10000);
    assert.equal(f.cohorts[0].alumniPriceTwd, 8000);
    for (const [i, gateway] of gateways.entries()) {
      const base = i * 10;
      // A forged alumni flag and forged price cannot lower a new buyer's price.
      const newSeat = await reserveCohort(tx, { ...f.single(base, gateway), isAlumni: true, alumniPriceTwd: 1, priceTwd: 1 } as ReturnType<typeof f.single>);
      assert.equal(newSeat.amountTwd, 15000);
      assert.equal(newSeat.checkoutData.physicalAmountTwd, 10000);
      assert.equal(newSeat.snapshot.isAlumni, false);
      assert.equal(newSeat.snapshot.priceTwd, 10000);
      assert.equal(newSeat.snapshot.alumniPriceTwd, 8000);
      assert.equal((await tx.select().from(s.courseEnrollmentsTable).where(eq(s.courseEnrollmentsTable.userId, newSeat.userId))).length, 0);
      await assert.rejects(reserveCohort(tx, { ...f.single(base + 1, gateway), mode: "existing", isAlumni: true } as Parameters<typeof reserveCohort>[1]), /先購買/);
      // Enrollment in another course is not corresponding-course alumni status.
      await tx.insert(s.courseEnrollmentsTable).values({ userId: f.users[base + 1].id, courseId: f.courses[1].id, source: "fixture" });
      await assert.rejects(reserveCohort(tx, { ...f.single(base + 1, gateway), mode: "existing" }), /先購買/);
      await tx.insert(s.courseEnrollmentsTable).values([base + 2, base + 3, base + 5, base + 6].map(index => ({
        userId: f.users[index].id, courseId: f.courses[0].id, source: `historical:${f.plans[0].code}`,
      })));
      const existing = await reserveCohort(tx, { ...f.single(base + 2, gateway), mode: "existing" });
      assert.equal(existing.amountTwd, 8000);
      assert.equal(existing.courseGrantSnapshot, null);
      const alumniBundle = await reserveCohort(tx, f.single(base + 3, gateway));
      assert.equal(alumniBundle.amountTwd, 13000);
      assert.equal(alumniBundle.snapshot.isAlumni, true);
      const newcomer = await reserveCourseBundle(tx, { ...f.bundle(base + 4, gateway), isAlumni: true } as Parameters<typeof reserveCourseBundle>[1]);
      assert.equal(newcomer.amountTwd, 30000);
      assert.ok(newcomer.items.every(item => item.physicalAmountTwd === 10000 && item.cohort?.isAlumni === false));
      const mixed = await reserveCourseBundle(tx, f.bundle(base + 5, gateway));
      assert.equal(mixed.amountTwd, 28000);
      assert.equal(mixed.items[0].physicalAmountTwd, 8000);
      assert.equal(mixed.items[1].physicalAmountTwd, 10000);
      assert.equal(mixed.items[1].cohort?.isAlumni, false);
      const singleBundleInput = f.bundle(base + 6, gateway);
      const singleBundle = await reserveCourseBundle(tx, { ...singleBundleInput, items: [singleBundleInput.items[0]] });
      assert.equal(singleBundle.amountTwd, 13000);
    }
  });
});

test("standalone physical-only new/alumni pricing for both courses and all gateways never grants online rights (rollback)", async () => {
  await rollback(async tx => {
    const f = await fixture(tx);
    for (const [g, gateway] of gateways.entries()) {
      for (let c = 0; c < f.courses.length; c++) {
        const base = g * 10 + c * 2;
        // Another-course enrollment and admin implicit rights do not count.
        await tx.update(s.usersTable).set({ role: "admin" }).where(eq(s.usersTable.id, f.users[base].id));
        await tx.insert(s.courseEnrollmentsTable).values([
          { userId: f.users[base].id, courseId: f.courses[1 - c].id, source: "fixture" },
          { userId: f.users[base + 1].id, courseId: f.courses[c].id, source: "fixture" },
        ]);
        for (const alumni of [false, true]) {
          const user = f.users[base + Number(alumni)];
          const input = { cohortId: f.cohorts[c].id, userId: user.id, mode: "standalone" as const,
            gateway, contractVersion: "v1.2", source: "physical-public",
            ...(gateway === "newebpay" ? { paymentMethod: "atm" } : {}) };
          await assert.rejects(reserveCohort(tx, { ...input, contractVersion: undefined }), /合約/);
          await assert.rejects(reserveCohort(tx, { ...input, planCode: f.plans[c].code }), /線上課程/);
          await assert.rejects(reserveCohort(tx, { ...input, addonIds: [1] }), /加購/);
          const seat = await reserveCohort(tx, { ...input, isAlumni: !alumni, amountTwd: 1,
            courseGrantSnapshot: { mode: "legacy", courseSlugs: [f.courses[c].slug] } } as typeof input);
          assert.equal(seat.amountTwd, alumni ? 8000 : 10000);
          assert.equal(seat.snapshot.isAlumni, alumni);
          assert.equal(seat.courseGrantSnapshot, null);
          assert.equal(seat.planCode, null);
          assert.equal(seat.checkoutData.onlineAmountTwd, 0);
          assert.equal(seat.checkoutData.source, "physical-public");
          const agreements = await tx.select().from(s.purchaseAgreementsTable).where(eq(s.purchaseAgreementsTable.orderId, seat.orderId!));
          assert.equal(agreements.length, 1);
          if (gateway === "newebpay") {
            assert.ok(seat.expiresAt.getTime() > Date.now() + 71 * 3600_000);
            await finalizeCohortPaymentInTransaction(tx, { gateway, reference: seat.reference, amountTwd: seat.amountTwd,
              currency: "TWD", state: "pending", providerPaymentId: "atm-fixture" });
            const [pending] = await tx.select().from(s.cohortRegistrationsTable).where(eq(s.cohortRegistrationsTable.id, seat.id));
            assert.equal(pending.paymentStatus, "pending");
          }
          await attachCohortCheckoutInTransaction(tx, seat.id, { type: "redirect", providerId: `provider-${seat.id}` });
          assert.equal((await reserveCohort(tx, input)).id, seat.id);
          const before = await tx.select().from(s.courseEnrollmentsTable).where(eq(s.courseEnrollmentsTable.userId, user.id));
          await finalizeCohortPaymentInTransaction(tx, { gateway, reference: seat.reference, amountTwd: seat.amountTwd,
            currency: "TWD", state: "paid", providerPaymentId: gateway === "newebpay" ? "atm-fixture" : `provider-${seat.id}` });
          assert.deepEqual(await tx.select().from(s.courseEnrollmentsTable).where(eq(s.courseEnrollmentsTable.userId, user.id)), before);
          const [afterUser] = await tx.select().from(s.usersTable).where(eq(s.usersTable.id, user.id));
          assert.equal(afterUser.courseTier, user.courseTier);
          assert.equal(afterUser.membershipExpiresAt, user.membershipExpiresAt);
          const [paid] = await tx.select().from(s.cohortRegistrationsTable).where(eq(s.cohortRegistrationsTable.id, seat.id));
          assert.equal(paid.status, "confirmed");
        }
      }
    }
  });
});

test("disabled addon blocks tampered new checkout baskets but never historical enrollment or inclusive packages (rollback)", async () => {
  await rollback(async tx => {
    const f = await fixture(tx);
    await tx.update(s.productPlansTable).set({ allowPhysicalAddon: false }).where(inArray(s.productPlansTable.id, f.plans.map(p => p.id)));
    for (const [i, gateway] of gateways.entries()) {
      const base = i * 10;
      const forged = { allowPhysicalAddon: true, includesPhysicalClass: true, isAlumni: true, physicalAmountTwd: 0 };
      await assert.rejects(reserveCohort(tx, { ...f.single(base, gateway), ...forged } as Parameters<typeof reserveCohort>[1]), /不開放加購實體班/);
      const b = f.bundle(base + 1, gateway);
      await assert.rejects(reserveCourseBundle(tx, { ...b, items: b.items.map(item => ({ ...item, ...forged })) }), /不開放加購實體班/);
      await assert.rejects(reserveCourseBundle(tx, { ...b, items: [b.items[0]] }), /不開放加購實體班/);
      for (const index of [base, base + 1]) {
        assert.equal((await tx.select().from(s.ordersTable).where(eq(s.ordersTable.userId, f.users[index].id))).length, 0);
        assert.equal((await tx.select().from(s.cohortRegistrationsTable).where(eq(s.cohortRegistrationsTable.userId, f.users[index].id))).length, 0);
      }
      await tx.insert(s.courseEnrollmentsTable).values({ userId: f.users[base + 2].id, courseId: f.courses[0].id, source: `plan:${f.plans[0].code}` });
      await assert.rejects(reserveCohort(tx, f.single(base + 2, gateway)), /不開放加購實體班/);
      const historical = await reserveCohort(tx, { ...f.single(base + 2, gateway), mode: "existing" });
      assert.equal(historical.amountTwd, 8000);
      // Disabling the physical addon does not disable online-only purchase.
      const online = await reserveCourseBundle(tx, { ...f.bundle(base + 3, gateway), items: f.plans.map(plan => ({ planCode: plan.code })) });
      assert.equal(online.amountTwd, 10000);
    }
    await tx.update(s.productPlansTable).set({ includesPhysicalClass: true }).where(inArray(s.productPlansTable.id, f.plans.map(p => p.id)));
    for (const [i, gateway] of gateways.entries()) {
      const base = i * 10;
      const included = await reserveCohort(tx, f.single(base + 4, gateway));
      assert.equal(included.amountTwd, 5000);
      assert.equal(included.checkoutData.physicalAmountTwd, 0);
      const bundled = await reserveCourseBundle(tx, f.bundle(base + 5, gateway));
      assert.equal(bundled.amountTwd, 10000);
      assert.ok(bundled.items.every(item => item.includesPhysicalClass && item.physicalAmountTwd === 0));
    }
  });
});

test("custom independent prices, immutable resume and old snapshots survive flag/catalog changes (rollback)", async () => {
  await rollback(async tx => {
    const f = await fixture(tx);
    await tx.update(s.physicalCohortsTable).set({ newStudentPriceTwd: 12345, alumniPriceTwd: 6789 }).where(eq(s.physicalCohortsTable.id, f.cohorts[0].id));
    const seat = await reserveCohort(tx, f.single(0));
    assert.equal(seat.amountTwd, 17345);
    await attachCohortCheckoutInTransaction(tx, seat.id, { type: "redirect", providerId: "original-provider" });
    const bundled = await reserveCourseBundle(tx, f.bundle(1));
    await attachBundleCheckout(tx, bundled.id, { type: "redirect", providerId: "bundle-provider" });
    await tx.update(s.productPlansTable).set({ allowPhysicalAddon: false }).where(inArray(s.productPlansTable.id, f.plans.map(p => p.id)));
    await tx.update(s.physicalCohortsTable).set({ newStudentPriceTwd: 20000, alumniPriceTwd: 1000 }).where(inArray(s.physicalCohortsTable.id, f.cohorts.map(c => c.id)));
    assert.deepEqual((await reserveCohort(tx, f.single(0))).snapshot, seat.snapshot);
    assert.equal((await reserveCohort(tx, f.single(0))).amountTwd, 17345);
    assert.deepEqual((await reserveCourseBundle(tx, f.bundle(1))).items, bundled.items);
    await finalizeCohortPaymentInTransaction(tx, { gateway: seat.gateway, reference: seat.reference, amountTwd: seat.amountTwd,
      currency: "TWD", state: "paid", providerPaymentId: "original-provider" });
    const [paid] = await tx.select().from(s.cohortRegistrationsTable).where(eq(s.cohortRegistrationsTable.id, seat.id));
    assert.deepEqual(paid.snapshot, seat.snapshot);
    // A pre-feature registration has only priceTwd and remains exactly so.
    const oldSnapshot = { courseId: f.courses[0].id, courseSlug: f.courses[0].slug, courseTitle: f.courses[0].title,
      cohortName: f.cohorts[0].name, location: f.cohorts[0].location, sessions: f.cohorts[0].sessions,
      timezone: "Asia/Taipei" as const, priceTwd: 3200, signupDeadline: f.cohorts[0].signupDeadline.toISOString(), version: 1 };
    const [old] = await tx.insert(s.cohortRegistrationsTable).values({
      id: crypto.randomUUID(), cohortId: f.cohorts[0].id, userId: f.users[2].id, mode: "existing", gateway: "ecpay",
      reference: `COH${crypto.randomBytes(8).toString("hex")}`, amountTwd: 3200, snapshot: oldSnapshot,
      expiresAt: new Date("2099-01-01"), name: f.users[2].name, email: f.users[2].email,
    }).returning();
    await finalizeCohortPaymentInTransaction(tx, { gateway: old.gateway, reference: old.reference, amountTwd: 3200,
      currency: "TWD", state: "paid", providerPaymentId: "historical-provider" });
    const [oldPaid] = await tx.select().from(s.cohortRegistrationsTable).where(eq(s.cohortRegistrationsTable.id, old.id));
    assert.deepEqual(oldPaid.snapshot, oldSnapshot);
    assert.equal(oldPaid.amountTwd, 3200);
    const [order] = await tx.select().from(s.ordersTable).where(eq(s.ordersTable.id, seat.orderId!));
    assert.equal(order.amount, 17345);
    assert.deepEqual(JSON.parse(order.note!).snapshot, seat.snapshot);
  });
});

test("admin plan flag rejects non-booleans before any DB or gateway call", async () => {
  const { default: router } = await import("../routes/products");
  for (const [method, path] of [["post", "/admin/products/:id/plans"], ["put", "/admin/plans/:id"]]) {
    const layer = (router as any).stack.find((item: any) => item.route?.path === path && item.route.methods[method]);
    for (const invalid of ["false", "true", null, 0, 1, [], {}]) {
      const response = { code: 200, body: undefined as any, status(code: number) { this.code = code; return this; },
        json(body: unknown) { this.body = body; return this; } };
      await layer.route.stack.at(-1).handle({ params: { id: "1" }, body: { code: "test", title: "Test", price: 5000, allowPhysicalAddon: invalid } }, response);
      assert.equal(response.code, 400);
      assert.match(response.body.message, /allowPhysicalAddon.*布林值/);
    }
  }
});

test("admin CRUD and all public/admin serializers expose flags, independent prices and compatibility aliases; HTTP tampering cannot reach gateways", async () => {
  guard();
  const key = `physical-api-${crypto.randomUUID()}`;
  const [{ default: productRouter }, { default: salesRouter }, { default: cohortRouter },
    { default: checkoutRouter }, { default: bundleRouter }] = await Promise.all([
    import("../routes/products"), import("../routes/sales-pages"), import("../routes/cohorts"),
    import("../routes/cohortCheckout"), import("../routes/courseBundles"),
  ]);
  function route(router: any, method: string, path: string) {
    const layer = router.stack.find((item: any) => item.route?.path === path && item.route.methods[method]);
    assert.ok(layer, `${method} ${path}`);
    return layer.route.stack.at(-1).handle;
  }
  async function request(router: any, method: string, path: string, req: Record<string, unknown> = {}) {
    const response = { code: 200, body: undefined as any, status(code: number) { this.code = code; return this; },
      json(body: unknown) { this.body = body; return this; }, setHeader() {}, end() { return this; } };
    await route(router, method, path)({ params: {}, query: {}, body: {}, session: {}, ...req }, response, (error?: Error) => { if (error) throw error; });
    return response;
  }
  let productId: number | undefined;
  let userId: number | undefined;
  const cohortIds: number[] = [];
  try {
    const [course] = await db.select().from(s.coursesTable).where(eq(s.coursesTable.slug, "vibecoding"));
    assert.ok(course);
    const [product] = await db.insert(s.productsTable).values({
      slug: key, title: "Disposable API fixture", originalPrice: 5000, currency: "TWD", deadline: new Date("2099-01-01"),
    }).returning();
    productId = product.id;
    const [buyer] = await db.insert(s.usersTable).values({ name: "Disposable API fixture", email: `${key}@example.invalid`, passwordHash: "not-a-password" }).returning();
    userId = buyer.id;
    const createdPlan = await request(productRouter, "post", "/admin/products/:id/plans", {
      params: { id: String(product.id) }, body: { code: key, title: key, price: 5000, grantsCourseCodes: [course.slug] },
    });
    assert.equal(createdPlan.code, 200);
    assert.equal(createdPlan.body.allowPhysicalAddon, true);
    const planId = createdPlan.body.id;
    const changedPlan = await request(productRouter, "put", "/admin/plans/:id", { params: { id: String(planId) }, body: { allowPhysicalAddon: false } });
    assert.equal(changedPlan.code, 200);
    assert.equal(changedPlan.body.allowPhysicalAddon, false);
    assert.equal(changedPlan.body.includesPhysicalClass, false);
    const publicProduct = await request(productRouter, "get", "/products/:slug", { params: { slug: key } });
    assert.equal(publicProduct.body.plans[0].allowPhysicalAddon, false);
    const adminProducts = await request(productRouter, "get", "/admin/products");
    assert.equal(adminProducts.body.find((p: any) => p.id === product.id).plans[0].allowPhysicalAddon, false);
    const adminPlans = await request(productRouter, "get", "/admin/products/plans-list");
    assert.equal(adminPlans.body.find((p: any) => p.code === key).allowPhysicalAddon, false);
    await db.insert(s.salesPagesTable).values({ path: `/${key}`, label: key, productId: product.id });
    const sales = await request(salesRouter, "get", "/sales-pages/by-path", { query: { path: `/${key}` } });
    assert.equal(sales.body.plans[0].allowPhysicalAddon, false);
    const cohortBody = { courseId: course.id, name: key, location: "Disposable API fixture", capacity: 10, status: "open",
      signupDeadline: "2099-01-01T00:00:00Z", sessions: [{ startsAt: "2099-02-01T01:00:00Z", endsAt: "2099-02-01T04:00:00Z" }] };
    const created = await request(cohortRouter, "post", "/admin/cohorts", { body: cohortBody });
    assert.equal(created.code, 201);
    cohortIds.push(created.body.cohort.id);
    let cohort = created.body.cohort;
    assert.equal(cohort.newStudentPriceTwd, 10000);
    assert.equal(cohort.alumniPriceTwd, 8000);
    assert.equal(cohort.priceTwd, 10000);
    const patch = async (body: Record<string, unknown>) => {
      const res = await request(cohortRouter, "patch", "/admin/cohorts/:id", {
        params: { id: String(cohort.id) }, body: { version: cohort.version, ...body },
      });
      assert.equal(res.code, 200);
      cohort = res.body.cohort;
    };
    await patch({ alumniPriceTwd: 6500 });
    assert.equal(cohort.newStudentPriceTwd, 10000);
    assert.equal(cohort.alumniPriceTwd, 6500);
    await patch({ newStudentPriceTwd: 11500 });
    assert.equal(cohort.priceTwd, 11500);
    assert.equal(cohort.alumniPriceTwd, 6500);
    await patch({ priceTwd: 9000 });
    assert.equal(cohort.newStudentPriceTwd, 9000);
    assert.equal(cohort.alumniPriceTwd, 6500);
    await patch({ newStudentPriceTwd: 10500, priceTwd: 1 });
    assert.equal(cohort.priceTwd, 10500);
    for (const field of ["newStudentPriceTwd", "alumniPriceTwd"]) {
      for (const value of [null, "8000", 0, -1, 1.5]) {
        const invalid = await request(cohortRouter, "patch", "/admin/cohorts/:id", {
          params: { id: String(cohort.id) }, body: { version: cohort.version, [field]: value },
        });
        assert.equal(invalid.code, 400);
      }
    }
    // Additive migration intentionally leaves old table price_twd untouched:
    // every current catalog serializer still aliases it to the new price.
    const [legacyRow] = await db.insert(s.physicalCohortsTable).values({
      ...cohortBody, status: "open", signupDeadline: new Date(cohortBody.signupDeadline), priceTwd: 3200,
    }).returning();
    cohortIds.push(legacyRow.id);
    for (const path of ["/cohorts", "/admin/cohorts"]) {
      const res = await request(cohortRouter, "get", path, { query: { courseSlug: course.slug } });
      const current = res.body.cohorts.find((c: any) => c.id === cohort.id);
      assert.equal(current.newStudentPriceTwd, 10500);
      assert.equal(current.alumniPriceTwd, 6500);
      assert.equal(current.priceTwd, 10500);
      const legacy = res.body.cohorts.find((c: any) => c.id === legacyRow.id);
      assert.equal(legacy.priceTwd, 10000);
      assert.equal(legacy.alumniPriceTwd, 8000);
    }
    for (const gateway of gateways) {
      const tampered = { cohortId: cohort.id, gateway, planCode: key, mode: "bundle", contractVersion: "v1.2",
        allowPhysicalAddon: true, includesPhysicalClass: true, isAlumni: true, priceTwd: 1, amountTwd: 1 };
      const single = await request(checkoutRouter, "post", "/cohorts/checkout", {
        session: { userId: buyer.id }, body: tampered, ip: "127.0.0.1",
      });
      assert.equal(single.code, 400);
      assert.match(single.body.message, /不開放加購實體班/);
      const bundle = await request(bundleRouter, "post", "/course-bundles/checkout", {
        session: { userId: buyer.id }, ip: "127.0.0.1", body: { ...tampered, items: [{ ...tampered }] },
      });
      assert.equal(bundle.code, 400);
      assert.match(bundle.body.message, /不開放加購實體班/);
      const existing = await request(checkoutRouter, "post", "/cohorts/checkout", {
        session: { userId: buyer.id }, body: { ...tampered, mode: "existing" }, ip: "127.0.0.1",
      });
      assert.equal(existing.code, 403);
    }
    assert.equal((await db.select().from(s.ordersTable).where(eq(s.ordersTable.userId, buyer.id))).length, 0);
    assert.equal((await db.select().from(s.cohortRegistrationsTable).where(eq(s.cohortRegistrationsTable.userId, buyer.id))).length, 0);
  } finally {
    // Delete only rows created by this test; never modify an authentic course.
    await db.transaction(async tx => {
      if (cohortIds.length) await tx.delete(s.physicalCohortsTable).where(inArray(s.physicalCohortsTable.id, cohortIds));
      if (productId) {
        await tx.delete(s.salesPagesTable).where(eq(s.salesPagesTable.productId, productId));
        await tx.delete(s.productPlansTable).where(eq(s.productPlansTable.productId, productId));
        await tx.delete(s.productsTable).where(eq(s.productsTable.id, productId));
      }
      if (userId) await tx.delete(s.usersTable).where(eq(s.usersTable.id, userId));
    });
  }
});