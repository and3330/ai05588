import { useSyncExternalStore } from "react";

/**
 * The shopping cart of the public site: which courses a visitor has put aside to buy.
 * It lives in this browser (localStorage), so it survives moving between pages and coming
 * back later. It holds choices only; prices always come from the server at checkout.
 */
export type CartItem = {
  /** Course code, e.g. "vibecoding". One line per course. */
  course: string;
  /** Chosen plan code; without one the checkout opens on that course's first plan. */
  plan?: string;
  /** A class date picked with a plan that includes one, with its name for display. */
  cohortId?: number;
  cohortName?: string;
  cohortPlace?: string;
};

const KEY = "aiu-cart-v1";
const EVENT = "aiu-cart-change";
const EMPTY: CartItem[] = [];
let cachedRaw: string | null = null;
let cached: CartItem[] = EMPTY;

function clean(value: unknown): CartItem[] {
  if (!Array.isArray(value)) return EMPTY;
  const seen = new Set<string>();
  const items: CartItem[] = [];
  for (const entry of value) {
    const course = typeof entry?.course === "string" ? entry.course.trim().toLowerCase() : "";
    if (!/^[a-z0-9-]{1,80}$/.test(course) || seen.has(course)) continue;
    seen.add(course);
    items.push({
      course,
      ...(typeof entry.plan === "string" && entry.plan.length <= 150 ? { plan: entry.plan } : {}),
      ...(Number.isSafeInteger(entry.cohortId) && entry.cohortId > 0 ? { cohortId: entry.cohortId } : {}),
      ...(typeof entry.cohortName === "string" ? { cohortName: entry.cohortName.slice(0, 120) } : {}),
      ...(typeof entry.cohortPlace === "string" ? { cohortPlace: entry.cohortPlace.slice(0, 120) } : {}),
    });
    if (items.length >= 20) break;
  }
  return items;
}

/** Current cart. The same array is returned until the stored value changes. */
export function readCart(): CartItem[] {
  let raw: string | null = null;
  try { raw = window.localStorage.getItem(KEY); } catch { return cached; }
  if (raw === cachedRaw) return cached;
  cachedRaw = raw;
  try { cached = raw ? clean(JSON.parse(raw)) : EMPTY; } catch { cached = EMPTY; }
  return cached;
}

function write(items: CartItem[]) {
  try {
    if (items.length === 0) window.localStorage.removeItem(KEY);
    else window.localStorage.setItem(KEY, JSON.stringify(items));
  } catch { /* storage unavailable: the cart simply does not persist */ }
  window.dispatchEvent(new Event(EVENT));
}

/** Put a course in the cart, or change the plan of one already there. */
export function addToCart(item: CartItem) {
  const [entry] = clean([item]);
  if (!entry) return;
  const items = readCart();
  write(items.some((existing) => existing.course === entry.course)
    ? items.map((existing) => (existing.course === entry.course ? entry : existing))
    : [...items, entry]);
}

export function removeFromCart(course: string) {
  write(readCart().filter((item) => item.course !== course));
}

export function clearCart() {
  write([]);
}

function subscribe(listener: () => void) {
  window.addEventListener(EVENT, listener);
  window.addEventListener("storage", listener);
  return () => { window.removeEventListener(EVENT, listener); window.removeEventListener("storage", listener); };
}

/** The cart, re-rendering whoever uses it when it changes (this tab or another). */
export function useCart() {
  const items = useSyncExternalStore(subscribe, readCart, () => EMPTY);
  return { items, count: items.length, has: (course: string) => items.some((item) => item.course === course) };
}
