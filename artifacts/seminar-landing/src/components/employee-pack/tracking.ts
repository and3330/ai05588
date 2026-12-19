import { PACK, PLANS, CHECKOUT_UTM_KEYS, type PlanKey } from "@/config/aiEmployeePack";

// 追蹤沿用全站已載入的 Meta Pixel 與 GA4，不新增套件、不帶客戶資料。

type Analytics = { fbq?: (...a: unknown[]) => void; gtag?: (...a: unknown[]) => void };
const w = () => window as unknown as Analytics;

export function track(fb: { name: string; custom?: boolean; params?: Record<string, unknown> } | null, ga: { name: string; params?: Record<string, unknown> } | null) {
  try { if (fb) w().fbq?.(fb.custom ? "trackCustom" : "track", fb.name, fb.params ?? {}); } catch { /* 追蹤不能影響頁面 */ }
  try { if (ga) w().gtag?.("event", ga.name, ga.params ?? {}); } catch { /* 追蹤不能影響頁面 */ }
}

/** 結帳網址：常數本身＋目前網址上的 utm 參數（只帶白名單四個），沒有就不加。 */
export function checkoutHref(plan: PlanKey): string {
  const base = PLANS[plan].checkout;
  if (typeof window === "undefined") return base;
  try {
    const q = new URLSearchParams(window.location.search);
    const extra = CHECKOUT_UTM_KEYS
      .map(k => [k, q.get(k)] as const)
      .filter((kv): kv is readonly [typeof kv[0], string] => !!kv[1])
      .map(([k, v]) => `${k}=${encodeURIComponent(v.slice(0, 200))}`);
    if (!extra.length) return base;
    return `${base}${base.includes("?") ? "&" : "?"}${extra.join("&")}`;
  } catch { return base; }
}

export function trackCheckout(plan: PlanKey, position: string) {
  const p = PLANS[plan];
  track(
    { name: "InitiateCheckout", params: { content_name: `${PACK.name} ${p.name}`, content_ids: [p.productId], content_type: "product", value: p.price, currency: PACK.currency, plan, position } },
    { name: "begin_checkout", params: { items: [{ item_id: p.productId, item_name: `${PACK.name} ${p.name}`, price: p.price }], value: p.price, currency: PACK.currency, plan, position } },
  );
}

export const viewParams = () => ({ content_name: PACK.name, content_ids: [PLANS.basic.productId, PLANS.advanced.productId], content_type: "product", currency: PACK.currency });

export function trackView() {
  track({ name: "ViewContent", params: viewParams() }, { name: "view_item", params: { items: [PLANS.basic, PLANS.advanced].map(p => ({ item_id: p.productId, item_name: `${PACK.name} ${p.name}`, price: p.price })), currency: PACK.currency } });
}
