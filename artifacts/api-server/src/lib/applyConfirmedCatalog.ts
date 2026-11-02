import { db } from "@workspace/db";
import { productPlansTable as plans, commerceSettingsTable as settings, productPlanCourseAccessLevelsTable as levels } from "@workspace/db/schema";
import { eq, inArray, sql } from "drizzle-orm";
import { ensureStudentMonthlyGift } from "./studentMonthlyGift";

/** Explicit, one-time catalog migration. Never rewrites purchases or entitlements.
 * Development is applied now; production applies only when this release is published.
 */
export async function applyConfirmedCatalog() {
  return db.transaction(async tx => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext('catalog_pricing'))`);
    const key = "confirmed_catalog_2026_11_02";
    if ((await tx.select().from(settings).where(eq(settings.key, key))).length) return;
    for (const [code, fallback] of [["vibe02", "vibecoding-single"], ["vibe-01", "vibecoding-starter-six"]] as const) {
      if ((await tx.select().from(plans).where(eq(plans.code, code))).length) continue;
      const [source] = await tx.select().from(plans).where(eq(plans.code, fallback));
      if (!source) throw new Error(`找不到可沿用的方案：${code}`);
      const { id, createdAt, updatedAt, ...copy } = source;
      const [target] = await tx.insert(plans).values({ ...copy, code, isActive: false }).returning();
      for (const link of await tx.select().from(levels).where(eq(levels.productPlanId, source.id))) {
        const { id: linkId, ...data } = link;
        await tx.insert(levels).values({ ...data, productPlanId: target.id });
      }
    }
    for (const [code, price, title] of [
      ["vibe02", 8800, "AI 創業家完整版"],
      ["vibe-01", 3280, "AI 創業家基礎班"],
      ["ai-staff-package-physical", 12800, "AI 超級主理人｜實體班"],
      ["ai-staff-package-live", 8800, "AI 超級主理人｜線上同步直播班"],
    ] as const) {
      const changed = await tx.update(plans).set({ price, title, isActive: true, updatedAt: new Date() })
        .where(eq(plans.code, code)).returning({ id: plans.id });
      if (changed.length !== 1) throw new Error(`缺少方案：${code}`);
    }
    await tx.update(plans).set({ isActive: false, updatedAt: new Date() })
      .where(inArray(plans.code, ["vibecoding-single", "vibecoding-starter-six", "vibe03", "vib03", "v02", "ai-staff-package-live-standard"]));
    // Gift SKU remains internally active for fulfillment, not independently purchasable.
    await tx.execute(sql`INSERT INTO commerce_settings(key,value,updated_at)
      VALUES ('catalog_pricing', '{"bundlePriceTwd":16800,"bundleEnabled":true,"allowAlumniCouponStack":false}'::jsonb,now())
      ON CONFLICT(key) DO UPDATE SET value=commerce_settings.value || '{"bundlePriceTwd":16800,"bundleEnabled":true}'::jsonb,updated_at=now()`);
    await ensureStudentMonthlyGift(tx);
    await tx.execute(sql`INSERT INTO commerce_settings(key,value) VALUES (${key},'{"applied":true}'::jsonb)`);
  });
}
