import crypto from "node:crypto";
import { db } from "@workspace/db";
import { eq, inArray, sql } from "drizzle-orm";
import { productPlansTable as plans, productsTable, commerceSettingsTable } from "@workspace/db/schema";
import { STAFF_PACKAGE_CODES } from "./staffPackageCatalog";

type Reader = typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0];
export const PRICING_CODES = {
  entrepreneur: "vibe02", starter: "vibe-01",
  physical: STAFF_PACKAGE_CODES.physical, live: STAFF_PACKAGE_CODES.live,
  monthlyLive: "ai-staff-monthly-live-year",
} as const;
export const PRICING_SETTINGS_KEY = "catalog_pricing";
export class PricingError extends Error {
  constructor(message: string, public status = 400) { super(message); }
}
export async function readCommercePricing(tx: Reader = db) {
  const rows = await tx.select({ plan: plans, productActive: productsTable.isActive })
    .from(plans).innerJoin(productsTable, eq(plans.productId, productsTable.id))
    .where(inArray(plans.code, Object.values(PRICING_CODES))).orderBy(plans.code);
  const [settings] = await tx.select().from(commerceSettingsTable).where(eq(commerceSettingsTable.key, PRICING_SETTINGS_KEY));
  const config = settings?.value as unknown as { bundlePriceTwd?: number | null; bundleEnabled?: boolean; allowAlumniCouponStack?: boolean } | undefined;
  function offer(code: string) {
    const row = rows.find(r => r.plan.code === code);
    return { priceTwd: row?.plan.price ?? 0, isActive: !!row?.productActive && !!row?.plan.isActive,
      alumniPrice: row?.plan.alumniPriceTwd ?? 0 };
  }
  const entrepreneur = offer(PRICING_CODES.entrepreneur), starter = offer(PRICING_CODES.starter),
    physical = offer(PRICING_CODES.physical), live = offer(PRICING_CODES.live), monthlyLive = offer(PRICING_CODES.monthlyLive);
  const bundlePrice = config?.bundlePriceTwd;
  const priceTwd = Number.isSafeInteger(bundlePrice) && bundlePrice! > 0 ? bundlePrice! : null;
  const standaloneTotalTwd = entrepreneur.priceTwd + physical.priceTwd;
  return {
    version: crypto.createHash("sha256").update(JSON.stringify({rows,settings})).digest("hex"),
    entrepreneur, starter, monthlyLive,
    staff: { priceTwd: physical.priceTwd, livePriceTwd: live.priceTwd, physicalAlumniPriceTwd: physical.alumniPrice,
      liveAlumniPriceTwd: live.alumniPrice, isActive: physical.isActive && live.isActive },
    bundle: { priceTwd, enabled: config?.bundleEnabled === true && priceTwd !== null &&
      entrepreneur.isActive && physical.isActive && live.isActive && monthlyLive.isActive,
      standaloneTotalTwd, savingsTwd: priceTwd === null ? 0 : Math.max(0, standaloneTotalTwd - priceTwd) },
    discounts: { allowAlumniCouponStack: config?.allowAlumniCouponStack === true },
  };
}
export async function founderPrice(tx: Reader = db) {
  const p = (await readCommercePricing(tx)).entrepreneur;
  if (!p.isActive || !Number.isSafeInteger(p.priceTwd) || p.priceTwd <= 0) throw new PricingError("AI創業家目前未開放購買", 409);
  return p.priceTwd;
}
export async function saveCommercePricing(input: any, tx: Reader) {
  await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext('catalog_pricing'))`);
  await tx.execute(sql`SELECT id FROM product_plans WHERE code IN (${sql.join(Object.values(PRICING_CODES).map(c=>sql`${c}`),sql`,`)}) ORDER BY code FOR UPDATE`);
  const current = await readCommercePricing(tx);
  if (input?.version !== current.version) throw new PricingError("設定已被更新，請重新載入後再儲存", 409);
  const money = (v: unknown) => Number.isSafeInteger(v) && (v as number) > 0 && (v as number) <= 20_000_000;
  for (const key of ["entrepreneur","starter","staff","monthlyLive"]) {
    if (!money(input[key]?.priceTwd) || typeof input[key]?.isActive !== "boolean") throw new PricingError("請填寫有效的正整數售價與上架狀態");
  }
  if (!money(input.staff.livePriceTwd) || !money(input.staff.physicalAlumniPriceTwd) || !money(input.staff.liveAlumniPriceTwd) ||
    input.staff.physicalAlumniPriceTwd > input.staff.priceTwd || input.staff.liveAlumniPriceTwd > input.staff.livePriceTwd)
    throw new PricingError("舊生價須為正整數，且不得高於新客價");
  if (typeof input.bundle?.enabled !== "boolean" || (input.bundle.priceTwd !== null && !money(input.bundle.priceTwd)) ||
    (input.bundle.enabled && input.bundle.priceTwd === null) || typeof input.discounts?.allowAlumniCouponStack !== "boolean")
    throw new PricingError("合購價格或優惠併用設定無效");
  const updates = [
    {code:PRICING_CODES.entrepreneur,...input.entrepreneur},
    {code:PRICING_CODES.starter,...input.starter},
    {code:PRICING_CODES.physical,...input.staff,alumniPriceTwd:input.staff.physicalAlumniPriceTwd},
    {code:PRICING_CODES.live,...input.staff,priceTwd:input.staff.livePriceTwd,alumniPriceTwd:input.staff.liveAlumniPriceTwd},
    {code:PRICING_CODES.monthlyLive,...input.monthlyLive},
  ];
  for (const p of updates) {
    const changed = await tx.update(plans).set({price:p.priceTwd,isActive:p.isActive,
      ...(p.alumniPriceTwd !== undefined ? {alumniPriceTwd:p.alumniPriceTwd} : {}),updatedAt:new Date()})
      .where(eq(plans.code,p.code)).returning({id:plans.id});
    if (changed.length !== 1) throw new PricingError(`缺少方案 ${p.code}，尚未儲存任何設定`,409);
  }
  const value = JSON.stringify({bundlePriceTwd:input.bundle.priceTwd,bundleEnabled:input.bundle.enabled,
    allowAlumniCouponStack:input.discounts.allowAlumniCouponStack});
  await tx.execute(sql`INSERT INTO commerce_settings(key,value,updated_at) VALUES (${PRICING_SETTINGS_KEY},${value}::jsonb,now())
    ON CONFLICT(key) DO UPDATE SET value=EXCLUDED.value,updated_at=EXCLUDED.updated_at`);
  const result = await readCommercePricing(tx);
  for (const key of ["entrepreneur","starter","staff","monthlyLive"] as const) {
    if (input[key].isActive && !result[key].isActive) throw new PricingError("所屬商品已停用，請先在商品管理啟用；本次未儲存",409);
  }
  return result;
}
