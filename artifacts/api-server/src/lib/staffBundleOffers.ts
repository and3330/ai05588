import { CohortCheckoutError } from "./cohortCommerce";
import { STAFF_PACKAGE_CODES } from "./staffPackageCatalog";

type Mode = "physical" | "live";
export type StaffBundleOffer = { enabled: boolean; priceTwd: number | null };
export const STAFF_BUNDLE_PRICE_RANGE = { min: 16800, max: 17800 } as const;
/** 合購總價（台幣）；未定價或未上架一律不可購買。與既有單買學員價無關。 */
export const STAFF_BUNDLE_OFFERS: Record<Mode, StaffBundleOffer> = {
  physical: { enabled: true, priceTwd: 16800 },
  live: { enabled: true, priceTwd: 16800 },
};
export function availableStaffBundles(config = STAFF_BUNDLE_OFFERS) {
  return (["physical", "live"] as const).flatMap(deliveryMode => {
    const offer = config[deliveryMode];
    return offer.enabled && Number.isSafeInteger(offer.priceTwd) &&
      offer.priceTwd! >= STAFF_BUNDLE_PRICE_RANGE.min && offer.priceTwd! <= STAFF_BUNDLE_PRICE_RANGE.max
      ? [{ code: `entrepreneur-staff-${deliveryMode}`, deliveryMode, priceTwd: offer.priceTwd!,
        standaloneTotalTwd: 21688, savingsTwd: 21688 - offer.priceTwd!,
        title: "AI創業家＋AI 超級主理人合購（贈每月直播一年）" }] : [];
  });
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
