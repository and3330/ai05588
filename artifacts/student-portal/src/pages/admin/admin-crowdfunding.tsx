import { useEffect, useMemo, useState } from "react";
import { Link } from "wouter";
import { AlertTriangle, ArrowLeft, Archive, RefreshCw, Search } from "lucide-react";

type Dependencies = {
  purchaseCount?: number; orderCount?: number; bundleCount?: number; registrationCount?: number;
  seatCount?: number; entitlementCount?: number; pendingCount?: number; legacyUnsnapshottedCount?: number;
  hasReferences?: boolean; rightsLocked?: boolean;
};

type Plan = {
  id: number;
  code: string;
  title: string;
  price: number;
  originalPrice: number | null;
  grantsCourseCodes?: string[] | null;
  isActive: boolean;
  paidCount?: number;
  dependencies?: Dependencies;
};

type Product = {
  id: number;
  slug: string;
  title: string;
  subtitle: string | null;
  currency: string;
  isActive: boolean;
  deadline?: string;
  realCount?: number;
  plans: Plan[];
};

const COUNT_LABELS: Array<[keyof Dependencies, string]> = [
  ["orderCount", "訂單"], ["purchaseCount", "購買"], ["pendingCount", "待付款"], ["bundleCount", "組合"],
  ["registrationCount", "報名"], ["seatCount", "座位"], ["entitlementCount", "權益"],
];

function money(n: number, currency: string) {
  return `${currency} ${Number(n).toLocaleString()}`;
}

function StatusPill({ active }: { active: boolean }) {
  return (
    <span className={`inline-flex items-center rounded border px-1.5 py-0.5 text-[11px] font-medium ${active ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-slate-200 bg-slate-100 text-slate-700"}`}>
      {active ? "啟用" : "停用"}
    </span>
  );
}

export default function AdminCrowdfunding() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState("");

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/crowdfunding", { credentials: "include" });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.message || `讀取失敗（HTTP ${res.status}）`);
      setProducts(Array.isArray(data) ? data : []);
    } catch (e) {
      setProducts([]);
      setError(e instanceof Error ? e.message : "網路錯誤");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term) return products;
    return products
      .map((p) => {
        const hit = [p.title, p.slug, p.subtitle || ""].some((v) => v.toLowerCase().includes(term));
        if (hit) return p;
        return { ...p, plans: p.plans.filter((pl) => [pl.title, pl.code, ...(pl.grantsCourseCodes || [])].some((v) => v.toLowerCase().includes(term))) };
      })
      .filter((p) => p.plans.length > 0 || [p.title, p.slug].some((v) => v.toLowerCase().includes(term)));
  }, [products, q]);

  return (
    <main className="mx-auto max-w-6xl space-y-5 p-4 md:p-6">
      <header className="space-y-3">
        <Link href="/admin/products" className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-primary" data-testid="link-back-products">
          <ArrowLeft className="h-4 w-4" aria-hidden />返回方案與套裝
        </Link>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="flex items-center gap-2 text-2xl font-bold"><Archive className="h-5 w-5 text-muted-foreground" aria-hidden />舊版募資資料（唯讀）</h1>
            <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
              本頁僅供查閱，無法新增、編輯、停用或刪除。所有修改請至
              <Link href="/admin/products" className="mx-1 font-medium text-primary hover:underline" data-testid="link-canonical-products">方案與套裝</Link>
              ；訂單明細請至
              <Link href="/admin/orders" className="mx-1 font-medium text-primary hover:underline" data-testid="link-canonical-orders">訂單管理</Link>。
            </p>
          </div>
          <button type="button" onClick={load} disabled={loading} className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-sm hover:bg-muted disabled:opacity-50" data-testid="button-reload">
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} aria-hidden />重新整理
          </button>
        </div>
        <div role="note" className="flex gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed text-amber-900" data-testid="notice-legacy-scope">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <div>
            這裡顯示的是<b>目前共用的產品與方案資料</b>（與「方案與套裝」同一份），加上歷史訂單統計；<b>不是</b>當初銷售時的原始描述存檔。
            標題、說明、售價可能已在之後修改過。部分舊訂單只記錄方案代碼與金額，未保存當時的權益快照，金額本身也不代表完整權益內容，實際開通依現行方案設定與權益紀錄判讀。
            各項數量彼此重疊，請勿加總視為不重複購買人數。
          </div>
        </div>
      </header>

      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <label htmlFor="legacy-search" className="sr-only">搜尋產品、方案代碼或課程代碼</label>
        <input id="legacy-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="搜尋產品、方案代碼或課程代碼" className="h-9 w-full rounded-lg border border-input bg-card pl-9 pr-3 text-sm" data-testid="input-search" />
      </div>

      {loading ? (
        <div className="space-y-3" role="status" aria-label="讀取中" data-testid="state-loading">
          {[0, 1].map((i) => (
            <div key={i} className="animate-pulse space-y-3 rounded-xl border border-border bg-card p-4">
              <div className="h-5 w-1/3 rounded bg-muted" />
              <div className="h-4 w-full rounded bg-muted" />
              <div className="h-4 w-5/6 rounded bg-muted" />
            </div>
          ))}
        </div>
      ) : error ? (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800" data-testid="state-error">
          <span>讀取舊版募資資料失敗：{error}</span>
          <button type="button" onClick={load} className="rounded-lg border border-red-300 bg-card px-3 py-1.5 text-sm font-medium hover:bg-red-100" data-testid="button-retry">重試</button>
        </div>
      ) : products.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-card p-8 text-center text-sm text-muted-foreground" data-testid="state-empty">
          沒有任何產品資料。目前產品請至「方案與套裝」管理。
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-card p-6 text-center text-sm text-muted-foreground" data-testid="state-no-results">
          找不到符合「{q}」的產品或方案。
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((p) => (
            <section key={p.id} className="overflow-hidden rounded-xl border border-border bg-card" aria-labelledby={`legacy-product-${p.id}`} data-testid={`card-product-${p.id}`}>
              <div className="flex flex-wrap items-center gap-2 border-b border-border bg-muted/40 px-4 py-3">
                <h2 id={`legacy-product-${p.id}`} className="text-base font-bold">{p.title}</h2>
                <span className="font-mono text-xs text-muted-foreground">{p.slug}</span>
                <StatusPill active={p.isActive} />
                <span className="text-xs text-muted-foreground">幣別 {p.currency}{typeof p.realCount === "number" ? `．已付款 ${p.realCount}` : ""}{p.deadline ? `．截止 ${p.deadline.slice(0, 10)}` : ""}</span>
              </div>
              {p.plans.length === 0 ? (
                <p className="px-4 py-3 text-sm text-muted-foreground">此產品沒有方案。</p>
              ) : (
                <ul className="divide-y divide-border">
                  {p.plans.map((pl) => {
                    const d = pl.dependencies;
                    const counts = d ? COUNT_LABELS.filter(([k]) => Number(d[k]) > 0) : [];
                    return (
                      <li key={pl.id} className="grid gap-2 px-4 py-3 text-sm md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,2fr)]" data-testid={`row-plan-${pl.id}`}>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-medium">{pl.title}</span>
                            <StatusPill active={pl.isActive} />
                          </div>
                          <div className="font-mono text-xs text-primary">{pl.code}</div>
                          <div className="mt-1 text-xs text-muted-foreground">
                            授課：{pl.grantsCourseCodes?.length ? <span className="font-mono">{pl.grantsCourseCodes.join(", ")}</span> : "未設定"}
                          </div>
                        </div>
                        <div>
                          <div className="font-semibold" data-testid={`text-price-${pl.id}`}>{money(pl.price, p.currency)}</div>
                          {pl.originalPrice != null && <div className="text-xs text-muted-foreground line-through">{money(pl.originalPrice, p.currency)}</div>}
                          <div className="text-[11px] text-muted-foreground">現行售價</div>
                        </div>
                        <div className="space-y-1 text-xs">
                          <div className="flex flex-wrap gap-1">
                            {typeof pl.paidCount === "number" && <span className="rounded border border-border px-1.5 py-0.5">已付款 {pl.paidCount}</span>}
                            {counts.map(([k, label]) => <span key={k} className="rounded border border-border px-1.5 py-0.5">{label} {Number(d![k])}</span>)}
                            {d?.rightsLocked && <span className="rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-amber-800">權益鎖定</span>}
                          </div>
                          {!!d?.legacyUnsnapshottedCount && (
                            <p className="text-amber-700" data-testid={`text-legacy-unsnapshotted-${pl.id}`}>{d.legacyUnsnapshottedCount} 筆舊資料無權益快照</p>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          ))}
        </div>
      )}
    </main>
  );
}
