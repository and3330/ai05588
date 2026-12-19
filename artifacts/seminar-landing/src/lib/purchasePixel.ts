// Purchase conversion for the checkout success page.
// - value is always whole currency units (TWD, not TWD × 100).
// - eventID = order number, so Meta can de-duplicate the same order.
// - one order is sent once per browser (localStorage keyed by order number),
//   not once per tab session: reopening the success link must not count again.
// No customer fields, tokens or query strings may enter the payload.

type Tracker = (...args: unknown[]) => void;
export interface KeyValueStore { getItem(key: string): string | null; setItem(key: string, value: string): void }

export interface PurchasePixelInput {
  orderId: string;
  value: number;
  currency: string;
  contentName: string;
  contentIds: string[];
}

export interface PurchasePixelDeps {
  fbq?: Tracker;
  gtag?: Tracker;
  storage?: KeyValueStore | null;
  /** Older builds de-duplicated per tab with `purchase_tracked_<id>` in sessionStorage. */
  legacySession?: KeyValueStore | null;
}

export const purchaseTrackedKey = (orderId: string) => `aiu-purchase-tracked:${orderId}`;
const sentThisPage = new Set<string>();

function browserDeps(): PurchasePixelDeps {
  const w = window as unknown as { fbq?: Tracker; gtag?: Tracker };
  const store = (kind: "localStorage" | "sessionStorage") => { try { return window[kind]; } catch { return null; } };
  return { fbq: typeof w.fbq === "function" ? w.fbq : undefined, gtag: typeof w.gtag === "function" ? w.gtag : undefined,
    storage: store("localStorage"), legacySession: store("sessionStorage") };
}

/** Returns true when the event was sent now; false when it was already sent or the input is unusable. */
export function trackPurchaseOnce(input: PurchasePixelInput, deps: PurchasePixelDeps = browserDeps()): boolean {
  const orderId = input.orderId.trim();
  if (!orderId || !Number.isFinite(input.value) || input.value <= 0) return false;
  const key = purchaseTrackedKey(orderId);
  if (sentThisPage.has(key)) return false;
  try { if (deps.storage?.getItem(key)) return false; } catch { /* storage optional */ }
  try { if (deps.legacySession?.getItem(`purchase_tracked_${orderId}`)) return false; } catch { /* storage optional */ }
  sentThisPage.add(key);
  try { deps.storage?.setItem(key, String(Date.now())); } catch { /* storage optional */ }

  const currency = input.currency.toUpperCase();
  const contentIds = [...new Set(input.contentIds.filter(Boolean))];
  try {
    deps.fbq?.("track", "Purchase", {
      content_name: input.contentName, content_ids: contentIds, content_type: "product",
      currency, value: input.value, order_id: orderId,
    }, { eventID: orderId });
  } catch { /* Analytics must never interrupt the success page. */ }
  try {
    deps.gtag?.("event", "purchase", {
      transaction_id: orderId, currency, value: input.value,
      items: [{ item_id: contentIds[0], item_name: input.contentName, price: input.value }],
    });
  } catch { /* same */ }
  return true;
}
