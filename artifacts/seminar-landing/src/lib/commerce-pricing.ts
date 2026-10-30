import { useEffect, useState } from "react";

// 全站統一價格來源：GET /api/commerce-pricing。讀取失敗時不提供任何硬碼備援價格，
// 呼叫端必須顯示錯誤並停止付款。
export type CommercePricing = {
  version: string;
  entrepreneur: { priceTwd: number; isActive: boolean };
  starter: { priceTwd: number; isActive: boolean };
  staff: { priceTwd: number; physicalAlumniPriceTwd: number; liveAlumniPriceTwd: number; isActive: boolean };
  monthlyLive: { priceTwd: number; isActive: boolean };
  bundle: { priceTwd: number | null; enabled: boolean; standaloneTotalTwd: number; savingsTwd: number };
  discounts: { allowAlumniCouponStack: boolean };
};

type State = { data: CommercePricing | null; error: string; loading: boolean };

const TTL_MS = 30_000;
let cache: { promise: Promise<CommercePricing>; at: number } | null = null;
const isPrice = (n: unknown): n is number => typeof n === "number" && Number.isSafeInteger(n) && n > 0;

function parse(d: any): CommercePricing {
  if (!d || typeof d.version !== "string" || !d.entrepreneur || !d.starter || !d.staff || !d.monthlyLive || !d.bundle) {
    throw new Error("價格資料格式不正確");
  }
  return d as CommercePricing;
}

/** 30 秒短快取；force 時一定向伺服器重新讀取（付款前比價使用）。 */
export function fetchCommercePricing(force = false): Promise<CommercePricing> {
  if (!cache || force || Date.now() - cache.at > TTL_MS) {
    const promise = fetch("/api/commerce-pricing", { credentials: "include", cache: "no-store" })
      .then(async (r) => {
        const d = await r.json().catch(() => null);
        if (!r.ok) throw new Error(d?.message || "無法載入價格");
        return parse(d);
      })
      .catch((e) => { if (cache?.promise === promise) cache = null; throw e; });
    cache = { promise, at: Date.now() };
  }
  return cache.promise;
}

export function useCommercePricing() {
  const [state, setState] = useState<State>({ data: null, error: "", loading: true });
  const [rev, setRev] = useState(0);
  useEffect(() => {
    let alive = true;
    setState((s) => ({ ...s, loading: true, error: "" }));
    fetchCommercePricing(rev > 0)
      .then((data) => { if (alive) setState({ data, error: "", loading: false }); })
      .catch((e) => { if (alive) setState({ data: null, error: e instanceof Error ? e.message : "無法載入價格", loading: false }); });
    return () => { alive = false; };
  }, [rev]);
  // 視窗重新取得焦點時，若快取已過期就重新抓價，避免長時間停留的分頁顯示舊價格。
  useEffect(() => {
    const onFocus = () => { if (!cache || Date.now() - cache.at > TTL_MS) setRev((v) => v + 1); };
    const onVis = () => { if (document.visibilityState === "visible") onFocus(); };
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVis);
    return () => { window.removeEventListener("focus", onFocus); document.removeEventListener("visibilitychange", onVis); };
  }, []);
  return { ...state, retry: () => setRev((v) => v + 1) };
}

/** 回傳可販售的價格；未載入、停售或無效都回傳 null（呼叫端必須阻擋付款）。 */
export function activePrice(p: { priceTwd: number | null; isActive?: boolean; enabled?: boolean } | undefined | null): number | null {
  if (!p) return null;
  const on = p.isActive ?? p.enabled ?? false;
  return on && isPrice(p.priceTwd) ? p.priceTwd : null;
}

export function twdLabel(n: number | null, pending: boolean, fallback = "價格暫不可用"): string {
  if (n != null) return `NT$ ${n.toLocaleString()}`;
  return pending ? "價格載入中" : fallback;
}

/** 標準 AI創業家價格（給倒數/行銷元件共用）。 */
export function useEntrepreneurPrice() {
  const q = useCommercePricing();
  const price = activePrice(q.data?.entrepreneur);
  return { price, loading: q.loading, error: q.error, retry: q.retry, priceLabel: twdLabel(price, q.loading) };
}
