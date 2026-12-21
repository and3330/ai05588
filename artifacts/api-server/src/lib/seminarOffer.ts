import { STAFF_PACKAGE_CODES } from "./staffPackageCatalog";

/**
 * The prices offered to people who have just sat through the seminar (說明會限定方案).
 * They apply only to orders that ask for them by code, from the page /seminar-offer;
 * the public prices and the shared checkout are untouched. Pure rules, no database.
 */
export const SEMINAR_OFFER_KEY = "seminar_offer";
export const SEMINAR_OFFER_CODE = "seminar";
/** AI 創業家's main plan (the same code commercePricing prices). */
export const SEMINAR_ENTREPRENEUR_PLAN = "vibe02";
const MONTHLY_LIVE_PLAN = "ai-staff-monthly-live-year";
/** Courses that can come free with the big package. */
export const SEMINAR_GIFT_COURSES = ["ai-video", "ai-starter"] as const;
export type SeminarCard = "starter" | "entrepreneur" | "staff" | "bundle";
export const SEMINAR_CARDS: readonly SeminarCard[] = ["starter", "entrepreneur", "staff", "bundle"];
export const SEMINAR_OFFER_DEFAULTS = {
  enabled: true, starterPriceTwd: 2000, entrepreneurPriceTwd: 8800, staffPriceTwd: 12800, bundlePriceTwd: 18800,
  giftCourseSlugs: [...SEMINAR_GIFT_COURSES] as string[],
  // Cards kept off the page; an order for one of them is refused too.
  hiddenCards: ["entrepreneur", "staff"] as SeminarCard[],
};
export type SeminarOffer = typeof SEMINAR_OFFER_DEFAULTS;
export const SEMINAR_PRICE_MAX = 20_000_000;

export const validSeminarPrice = (value: unknown): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value > 0 && value <= SEMINAR_PRICE_MAX;
export const validSeminarGifts = (value: unknown): value is string[] =>
  Array.isArray(value) && new Set(value).size === value.length &&
  value.every(slug => (SEMINAR_GIFT_COURSES as readonly string[]).includes(slug));
export const validSeminarHidden = (value: unknown): value is SeminarCard[] =>
  Array.isArray(value) && new Set(value).size === value.length &&
  value.every(card => (SEMINAR_CARDS as readonly unknown[]).includes(card));

/** What is stored, with the defaults for anything not set or not valid. */
export function seminarOfferTerms(stored: unknown): SeminarOffer {
  const value = (stored && typeof stored === "object" ? stored : {}) as Record<string, unknown>;
  const price = (key: "starterPriceTwd" | "entrepreneurPriceTwd" | "staffPriceTwd" | "bundlePriceTwd") =>
    validSeminarPrice(value[key]) ? value[key] : SEMINAR_OFFER_DEFAULTS[key];
  return {
    enabled: typeof value.enabled === "boolean" ? value.enabled : SEMINAR_OFFER_DEFAULTS.enabled,
    starterPriceTwd: price("starterPriceTwd"),
    entrepreneurPriceTwd: price("entrepreneurPriceTwd"), staffPriceTwd: price("staffPriceTwd"), bundlePriceTwd: price("bundlePriceTwd"),
    giftCourseSlugs: validSeminarGifts(value.giftCourseSlugs) ? value.giftCourseSlugs : SEMINAR_OFFER_DEFAULTS.giftCourseSlugs,
    hiddenCards: validSeminarHidden(value.hiddenCards) ? value.hiddenCards : SEMINAR_OFFER_DEFAULTS.hiddenCards,
  };
}

/**
 * Which of the page's cards an order is, or null when it is none of them. The year of monthly
 * live sessions that comes with a package is not a choice of the buyer and is ignored here.
 * starterPlanCode: 幼幼班's class-voucher plan (looked up by the caller); the card is that plan alone.
 */
export function seminarCard(items: { planCode: string; cohortId?: number; addonIds?: number[]; companions?: unknown[] }[],
  bundleOfferCode: string | undefined, starterPlanCode?: string | null): SeminarCard | null {
  const main = items.filter(item => item.planCode !== MONTHLY_LIVE_PLAN);
  if (main.length !== 1 || items.length - main.length > 1) return null;
  const [item] = main;
  if ((item.addonIds?.length ?? 0) > 0 || (item.companions?.length ?? 0) > 0) return null;
  const mode = (["physical", "live"] as const).find(m => STAFF_PACKAGE_CODES[m] === item.planCode);
  if (bundleOfferCode !== undefined) return mode && bundleOfferCode === `entrepreneur-staff-${mode}` ? "bundle" : null;
  if (mode) return "staff";
  if (starterPlanCode && item.planCode === starterPlanCode) return item.cohortId === undefined && items.length === 1 ? "starter" : null;
  return item.planCode === SEMINAR_ENTREPRENEUR_PLAN && item.cohortId === undefined && items.length === 1 ? "entrepreneur" : null;
}

/** A package at the seminar price; a returning student keeps their own price when it is lower. */
export function seminarStaffPriceTwd(offer: SeminarOffer, isAlumni: boolean, alumniPriceTwd: number | null | undefined): number {
  return isAlumni && validSeminarPrice(alumniPriceTwd) ? Math.min(offer.staffPriceTwd, alumniPriceTwd) : offer.staffPriceTwd;
}
