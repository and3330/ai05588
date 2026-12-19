/**
 * Prices that depend on what else is in the cart. No database access here, so the rules can
 * be tested on their own.
 */

/** The entry course (AI 大學幼幼班). In a cart with other courses it is an add-on, not a course that counts. */
export const STARTER_COURSE = "ai-starter";
export const STARTER_ADDON_DEFAULTS = { addonPriceTwd: 1000, freeFromCourses: 3 } as const;

/** The stored offer; the starter terms may be missing from it. */
type StoredStarterTerms = object & { starterAddonPriceTwd?: unknown; starterFreeFromCourses?: unknown };

/** The add-on terms as stored by the admin; a missing or invalid value uses the default. */
export function starterAddonTerms(offer: StoredStarterTerms) {
  const price = offer.starterAddonPriceTwd, from = offer.starterFreeFromCourses;
  return {
    addonPriceTwd: typeof price === "number" && Number.isSafeInteger(price) && price >= 0 ? price : STARTER_ADDON_DEFAULTS.addonPriceTwd,
    freeFromCourses: typeof from === "number" && Number.isSafeInteger(from) && from >= 2 ? from : STARTER_ADDON_DEFAULTS.freeFromCourses,
  };
}

/**
 * What the entry course costs in an order of `courseCount` courses (itself included):
 * its own price alone, the add-on price next to other courses, and nothing once the order
 * reaches the free threshold. It never costs more than its own price.
 */
export function starterPriceInOrderTwd(offer: StoredStarterTerms, courseCount: number, ownPriceTwd: number): number {
  if (courseCount < 2) return ownPriceTwd;
  const terms = starterAddonTerms(offer);
  if (courseCount >= terms.freeFromCourses) return 0;
  return Math.min(terms.addonPriceTwd, ownPriceTwd);
}
