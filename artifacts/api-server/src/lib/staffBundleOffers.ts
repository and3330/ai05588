import { CohortCheckoutError } from "./cohortCommerce";
import { STAFF_PACKAGE_CODES } from "./staffPackageCatalog";
import { readCommercePricing } from "./commercePricing";

type Mode = "physical" | "live";
export type StaffBundleOffer = { enabled: boolean; priceTwd: number | null };
export const STAFF_BUNDLE_PRICE_RANGE = { min: 1, max: 20_000_000 } as const;
/** 合購總價（台幣）；未定價或未上架一律不可購買。與既有單買學員價無關。 */
export const STAFF_BUNDLE_OFFERS: Record<Mode, StaffBundleOffer> = {
  physical: { enabled: false, priceTwd: null },
  live: { enabled: false, priceTwd: null },
};
export function availableStaffBundles(config = STAFF_BUNDLE_OFFERS, standaloneTotalTwd = 0, liveStandaloneTotalTwd = standaloneTotalTwd) {
  return (["physical", "live"] as const).flatMap(deliveryMode => {
    const offer = config[deliveryMode];
    return offer.enabled && Number.isSafeInteger(offer.priceTwd) &&
      offer.priceTwd! >= STAFF_BUNDLE_PRICE_RANGE.min && offer.priceTwd! <= STAFF_BUNDLE_PRICE_RANGE.max
      ? [{ code: `entrepreneur-staff-${deliveryMode}`, deliveryMode, priceTwd: offer.priceTwd!,
        standaloneTotalTwd: deliveryMode === "live" ? liveStandaloneTotalTwd : standaloneTotalTwd,
        savingsTwd: Math.max(0, (deliveryMode === "live" ? liveStandaloneTotalTwd : standaloneTotalTwd) - offer.priceTwd!),
        title: "AI創業家＋AI 超級主理人大套裝" }] : [];
  });
}
export async function readStaffBundleOffers(tx?: Parameters<typeof readCommercePricing>[0]) {
  const p = await readCommercePricing(tx);
  const offer = {enabled:p.bundle.enabled,priceTwd:p.bundle.priceTwd};
  return {config:{physical:offer,live:offer},standaloneTotalTwd:p.bundle.standaloneTotalTwd,
    liveStandaloneTotalTwd:p.entrepreneur.priceTwd+p.staff.livePriceTwd};
}
export function resolveStaffBundle(code: unknown, items: { planCode: string; cohortId?: number; addonIds?: number[] }[],
  config = STAFF_BUNDLE_OFFERS) {
  if (code === undefined) return null;
  const offer = availableStaffBundles(config).find(o => o.code === code);
  if (!offer) throw new CohortCheckoutError("合購方案尚未上架或尚未設定價格", 409);
  const staffCode = STAFF_PACKAGE_CODES[offer.deliveryMode];
  const monthlyCode = "ai-staff-monthly-live-year";
  if (items.length !== 2 || items.filter(i => i.planCode === staffCode).length !== 1 ||
    items.filter(i => i.planCode === monthlyCode && i.cohortId === undefined).length !== 1 ||
    items.some(i => (i.addonIds?.length ?? 0) > 0)) throw new CohortCheckoutError("合購內容或授課方式不符");
  return offer;
}
