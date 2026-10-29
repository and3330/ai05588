import assert from "node:assert/strict";
import test, { after } from "node:test";
import crypto from "node:crypto";
import { isManagedCatalogWrite, COURSE_MANAGED_PLANS, COURSE_MANAGED_PRODUCTS } from "./managedCourseCatalog";

after(async () => { const { pool } = await import("@workspace/db"); await pool.end(); });
test("canonical course offers cannot be rewritten from generic catalog (rollback)", async () => {
  assert.notEqual(process.env.NODE_ENV, "production");
  assert.notEqual(process.env.REPLIT_DEPLOYMENT, "1");
  const [{ db }, s, { eq }] = await Promise.all([import("@workspace/db"), import("@workspace/db/schema"), import("drizzle-orm")]);
  const rollback = Symbol("rollback");
  const slug = `catalog-fixture-${crypto.randomUUID()}`;
  try {
    await db.transaction(async tx => {
      const [ordinary] = await tx.insert(s.productsTable).values({ slug, title: "Fixture", originalPrice: 100,
        deadline: new Date("2099-01-01") }).returning();
      const [plan] = await tx.insert(s.productPlansTable).values({ code: slug, productId: ordinary.id, title: "Fixture", price: 100 }).returning();
      assert.equal(await isManagedCatalogWrite(tx, { productId: ordinary.id }), false);
      assert.equal(await isManagedCatalogWrite(tx, { planId: plan.id }), false);
      assert.equal(await isManagedCatalogWrite(tx, { newSlug: "a-new-course", newPlanCode: "a-new-offer" }), false);
      assert.equal(await isManagedCatalogWrite(tx, { productId: NaN, planId: -1 }), false);
      for (const managedSlug of COURSE_MANAGED_PRODUCTS) {
        assert.equal(await isManagedCatalogWrite(tx, { newSlug: managedSlug }), true);
        await tx.insert(s.productsTable).values({ slug: managedSlug, title: "Fixture", originalPrice: 100,
          deadline: new Date("2099-01-01") }).onConflictDoNothing();
        const [parent] = await tx.select().from(s.productsTable).where(eq(s.productsTable.slug, managedSlug));
        assert.equal(await isManagedCatalogWrite(tx, { productId: parent.id }), true);
        assert.equal(await isManagedCatalogWrite(tx, { planId: plan.id, destinationProductId: parent.id }), true);
        // Parent ownership also covers noncanonical child codes.
        await tx.update(s.productPlansTable).set({ productId: parent.id }).where(eq(s.productPlansTable.id, plan.id));
        assert.equal(await isManagedCatalogWrite(tx, { planId: plan.id }), true);
        await tx.update(s.productPlansTable).set({ productId: ordinary.id }).where(eq(s.productPlansTable.id, plan.id));
      }
      for (const code of COURSE_MANAGED_PLANS) {
        assert.equal(await isManagedCatalogWrite(tx, { newPlanCode: code, productId: ordinary.id }), true);
        await tx.insert(s.productPlansTable).values({ code, productId: ordinary.id, title: "Fixture", price: 100 }).onConflictDoNothing();
        const [special] = await tx.select().from(s.productPlansTable).where(eq(s.productPlansTable.code, code));
        assert.equal(await isManagedCatalogWrite(tx, { planId: special.id }), true);
        // Even misplaced reserved plans protect their current parent from edits.
        await tx.update(s.productPlansTable).set({ productId: ordinary.id }).where(eq(s.productPlansTable.id, special.id));
        assert.equal(await isManagedCatalogWrite(tx, { productId: ordinary.id }), true);
      }
      throw rollback;
    });
  } catch (error) { if (error !== rollback) throw error; }
});
