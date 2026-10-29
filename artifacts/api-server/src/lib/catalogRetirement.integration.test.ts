import assert from "node:assert/strict";
import test, { after } from "node:test";
import crypto from "node:crypto";
import { eq } from "drizzle-orm";
import { db, pool } from "@workspace/db";
import * as s from "@workspace/db/schema";
import { getPlanDependencies, changesPurchasedRights, levelHasOrderDependencies } from "./catalogRetirement";
import { resolveActiveCheckoutPlan } from "./courseAccess";
import express from "express";
import productsRouter from "../routes/products";

after(async () => { await pool.end(); });
test("retirement counts pending dependencies, locks rights, preserves rows and rejects new checkout (rollback)", async () => {
  assert.notEqual(process.env.NODE_ENV, "production");
  assert.notEqual(process.env.REPLIT_DEPLOYMENT, "1");
  const marker = Symbol("rollback");
  try {
    await db.transaction(async tx => {
      const tag = crypto.randomUUID();
      const [user] = await tx.insert(s.usersTable).values({ name: "Fixture", email: `${tag}@example.invalid`, passwordHash: "fixture" }).returning();
      const [product] = await tx.insert(s.productsTable).values({ slug: tag, title: "Fixture", originalPrice: 100, deadline: new Date("2099-01-01") }).returning();
      const [plan, unused] = await tx.insert(s.productPlansTable).values([
        { productId: product.id, code: tag, title: "Fixture", price: 100, grantsCourseCodes: ["vibecoding"] },
        { productId: product.id, code: `${tag}-unused`, title: "Unused", price: 100 },
      ]).returning();
      await tx.insert(s.purchasesTable).values({ userId: user.id, productName: "Fixture", amount: 100, status: "pending", planCode: plan.code });
      await tx.insert(s.ordersTable).values({ userId: user.id, productName: "Fixture", amount: 100, orderNumber: tag, status: "pending", planCode: plan.code });
      const deps = await getPlanDependencies(tx, [plan.id, unused.id]);
      assert.equal(deps.get(plan.id)?.purchaseCount, 1);
      assert.equal(deps.get(plan.id)?.orderCount, 1);
      assert.equal(deps.get(plan.id)?.pendingCount, 2);
      assert.equal(deps.get(plan.id)?.legacyUnsnapshottedCount, 2);
      assert.equal(deps.get(plan.id)?.rightsLocked, true);
      assert.equal(deps.get(unused.id)?.hasReferences, false);
      assert.equal(changesPurchasedRights(plan, { price: 99, grantsCourseCodes: ["vibecoding"], courseAccessLevels: [] }, []), false);
      assert.equal(changesPurchasedRights(plan, { grantsCourseCodes: ["ai-video"] }, []), true);
      assert.equal(changesPurchasedRights(plan, { includesPhysicalClass: true }, []), true);
      assert.equal(changesPurchasedRights(plan, { courseAccessLevels: [{ courseId: 1, accessLevelId: 9 }] }, []), true);
      const [course] = await tx.insert(s.coursesTable).values({ slug: tag, title: "Fixture" }).returning();
      const [level] = await tx.insert(s.courseAccessLevelsTable).values({ courseId: course.id, code: "one", title: "One", lessonIds: [1] }).returning();
      await tx.insert(s.productPlanCourseAccessLevelsTable).values({ productPlanId: plan.id, courseId: course.id, accessLevelId: level.id });
      assert.equal(await levelHasOrderDependencies(level.id, tx), true);
      await tx.update(s.productPlansTable).set({ isActive: false }).where(eq(s.productPlansTable.id, plan.id));
      await assert.rejects(resolveActiveCheckoutPlan(undefined, plan.code, tx), /下架/);
      const [kept] = await tx.select().from(s.productPlansTable).where(eq(s.productPlansTable.id, plan.id));
      assert.deepEqual(kept.grantsCourseCodes, ["vibecoding"]);
      assert.equal((await getPlanDependencies(tx, [plan.id])).get(plan.id)?.pendingCount, 2);
      throw marker;
    });
  } catch (error) { if (error !== marker) throw error; }
});

test("retired mutation aliases require admin and reject all writes over HTTP", async () => {
  assert.notEqual(process.env.NODE_ENV, "production");
  assert.notEqual(process.env.REPLIT_DEPLOYMENT, "1");
  const [admin] = await db.select({ id: s.usersTable.id }).from(s.usersTable).where(eq(s.usersTable.role, "admin")).limit(1);
  assert.ok(admin, "Development admin fixture must exist");
  const app = express();
  // Test-only server, never the application's middleware or session configuration.
  app.use((req, _res, next) => { (req as any).session = req.headers["x-fixture-admin"] === "yes" ? { userId: admin.id } : {}; next(); });
  app.use("/api", productsRouter);
  const server = app.listen(0, "127.0.0.1");
  await new Promise<void>(resolve => server.once("listening", resolve));
  const address = server.address() as { port: number };
  const base = `http://127.0.0.1:${address.port}/api`;
  try {
    assert.equal((await fetch(`${base}/admin/crowdfunding/campaigns/1`, { method: "PUT" })).status, 401);
    for (const method of ["POST", "PUT", "PATCH", "DELETE"]) {
      const response = await fetch(`${base}/admin/crowdfunding/plans/1`, { method, headers: { "x-fixture-admin": "yes" } });
      assert.equal(response.status, 409);
      assert.equal(((await response.json()) as { code: string }).code, "LEGACY_MODULE_READ_ONLY");
    }
    const read = await fetch(`${base}/admin/crowdfunding`, { headers: { "x-fixture-admin": "yes" } });
    assert.equal(read.status, 200);
    assert.ok(Array.isArray(await read.json()));
  } finally { await new Promise<void>((resolve, reject) => server.close(e => e ? reject(e) : resolve())); }
});
