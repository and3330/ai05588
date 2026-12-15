import React from "react";
import { Link } from "wouter";
import { BadgeDollarSign, ExternalLink, RefreshCw } from "lucide-react";
import { formatTwd } from "@/lib/cohorts";

type Pricing = {
  version: string;
  entrepreneur: { priceTwd: number; isActive: boolean };
  starter: { priceTwd: number; isActive: boolean };
  staff: { priceTwd: number; livePriceTwd: number; physicalAlumniPriceTwd: number; liveAlumniPriceTwd: number; isActive: boolean };
  monthlyLive: { priceTwd: number; isActive: boolean };
  bundle: { priceTwd: number | null; enabled: boolean; standaloneTotalTwd?: number; savingsTwd?: number };
  discounts: { allowAlumniCouponStack: boolean };
};

type Draft = {
  entPrice: string; entActive: boolean;
  starterPrice: string; starterActive: boolean;
  staffPrice: string; staffOnlinePrice: string; staffPhysAlumni: string; staffLiveAlumni: string; staffActive: boolean;
  livePrice: string; liveActive: boolean;
  bundlePrice: string; bundleEnabled: boolean;
  allowStack: boolean;
};

const toDraft = (p: Pricing): Draft => ({
  entPrice: String(p.entrepreneur.priceTwd ?? ""), entActive: !!p.entrepreneur.isActive,
  starterPrice: String(p.starter.priceTwd ?? ""), starterActive: !!p.starter.isActive,
  staffPrice: String(p.staff.priceTwd ?? ""), staffPhysAlumni: String(p.staff.physicalAlumniPriceTwd ?? ""),
  staffOnlinePrice: String(p.staff.livePriceTwd ?? ""),
  staffLiveAlumni: String(p.staff.liveAlumniPriceTwd ?? ""), staffActive: !!p.staff.isActive,
  livePrice: String(p.monthlyLive.priceTwd ?? ""), liveActive: !!p.monthlyLive.isActive,
  bundlePrice: p.bundle.priceTwd == null ? "" : String(p.bundle.priceTwd), bundleEnabled: !!p.bundle.enabled,
  allowStack: p.discounts?.allowAlumniCouponStack === true,
});

const posInt = (s: string) => /^\d+$/.test(s.trim()) && Number(s) > 0 && Number.isSafeInteger(Number(s));

/** 統一價格管理：四主商品 + 年度直播 + 合購上架 + 舊生優惠碼併用。唯一可修改這些 SKU 售價與上架狀態的位置。 */
export function CommercePricingPanel() {
  const [server, setServer] = React.useState<Pricing | null>(null);
  const [draft, setDraft] = React.useState<Draft | null>(null);
  const [loadErr, setLoadErr] = React.useState("");
  const [err, setErr] = React.useState("");
  const [fieldErr, setFieldErr] = React.useState<Partial<Record<keyof Draft, string>>>({});
  const [msg, setMsg] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  const [loading, setLoading] = React.useState(true);

  const load = React.useCallback(async () => {
    setLoading(true); setLoadErr("");
    try {
      const r = await fetch("/api/admin/commerce-pricing", { credentials: "include" });
      const d = await r.json().catch(() => null);
      if (!r.ok) throw new Error(d?.message || `讀取價格設定失敗（HTTP ${r.status}）`);
      if (!d || typeof d.version !== "string" || !d.entrepreneur || !d.staff || !d.bundle) throw new Error("價格設定格式不正確");
      setServer(d); setDraft(toDraft(d)); setFieldErr({});
    } catch (e) { setLoadErr(e instanceof Error ? e.message : "讀取價格設定失敗"); }
    finally { setLoading(false); }
  }, []);
  React.useEffect(() => { void load(); }, [load]);
  React.useEffect(() => {
    if (draft && window.location.hash === "#commerce-pricing") document.getElementById("commerce-pricing")?.scrollIntoView({ block: "start" });
  }, [!!draft]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (patch: Partial<Draft>) => {
    setDraft((d) => d && { ...d, ...patch }); setMsg(""); setErr("");
    setFieldErr((f) => { const n = { ...f }; for (const k of Object.keys(patch)) delete n[k as keyof Draft]; return n; });
  };

  function validate(d: Draft) {
    const fe: Partial<Record<keyof Draft, string>> = {};
    const req: Array<[keyof Draft, string]> = [["entPrice", "AI創業家售價"], ["starterPrice", "入門版售價"], ["staffPrice", "AI 超級員工新客價"], ["staffPhysAlumni", "實體舊生價"], ["staffLiveAlumni", "直播舊生價"], ["livePrice", "年度直播售價"]];
    for (const [k, label] of req) if (!posInt(String(d[k]))) fe[k] = `${label}須為大於 0 的 TWD 整數`;
    if (!posInt(d.staffOnlinePrice)) fe.staffOnlinePrice = "線上新客價須為正整數";
    if (d.bundlePrice.trim() && !posInt(d.bundlePrice)) fe.bundlePrice = "合購價須為大於 0 的 TWD 整數，或留空";
    if (d.bundleEnabled && !d.bundlePrice.trim()) fe.bundlePrice = "合購價留空時不可上架，請填價格或取消上架";
    return fe;
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!draft || !server || saving) return;
    const fe = validate(draft);
    setFieldErr(fe);
    if (Object.keys(fe).length) { setErr("有欄位需要修正，尚未儲存。"); return; }
    setSaving(true); setErr(""); setMsg("");
    try {
      const body = {
        version: server.version,
        entrepreneur: { priceTwd: Number(draft.entPrice), isActive: draft.entActive },
        starter: { priceTwd: Number(draft.starterPrice), isActive: draft.starterActive },
        staff: { priceTwd: Number(draft.staffPrice), livePriceTwd: Number(draft.staffOnlinePrice), physicalAlumniPriceTwd: Number(draft.staffPhysAlumni), liveAlumniPriceTwd: Number(draft.staffLiveAlumni), isActive: draft.staffActive },
        monthlyLive: { priceTwd: Number(draft.livePrice), isActive: draft.liveActive },
        bundle: { priceTwd: draft.bundlePrice.trim() ? Number(draft.bundlePrice) : null, enabled: draft.bundleEnabled },
        discounts: { allowAlumniCouponStack: draft.allowStack },
      };
      const r = await fetch("/api/admin/commerce-pricing", { method: "PUT", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const d = await r.json().catch(() => null);
      if (r.status === 409) { await load(); setErr(d?.message || "價格已被其他人修改，已重新載入最新設定。請確認後再儲存。"); return; }
      if (!r.ok) throw new Error(d?.message || `儲存失敗（HTTP ${r.status}）`);
      await load();
      setMsg("價格設定已儲存，前台與結帳將使用新價格。");
    } catch (e) { setErr(e instanceof Error ? e.message : "儲存失敗"); }
    finally { setSaving(false); }
  }

  const field = "h-10 w-full rounded-lg border border-input bg-background px-3 text-sm tabular-nums aria-[invalid=true]:border-destructive";
  const card = "rounded-xl border border-border bg-background p-4 space-y-3";

  function priceInput(k: keyof Draft, label: string, help?: string) {
    const id = `cp-${k}`; const e = fieldErr[k];
    return <div key={id}>
      <label htmlFor={id} className="mb-1 block text-xs font-medium">{label}</label>
      <div className="relative">
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">NT$</span>
        <input id={id} className={`${field} pl-11`} inputMode="numeric" value={String(draft![k])} aria-invalid={!!e} aria-describedby={e || help ? `${id}-d` : undefined}
          onChange={(ev) => set({ [k]: ev.target.value.replace(/[^\d]/g, "") } as Partial<Draft>)} disabled={saving} data-testid={`input-${id}`} />
      </div>
      {(e || help) && <p id={`${id}-d`} className={`mt-1 text-[11px] ${e ? "font-medium text-destructive" : "text-muted-foreground"}`}>{e || help}</p>}
    </div>;
  }
  function toggle(k: keyof Draft, label: string) {
    const id = `cp-${k}`;
    return <label htmlFor={id} className="flex items-center gap-2 text-sm">
      <input id={id} type="checkbox" className="h-4 w-4 accent-[hsl(var(--primary))]" checked={!!draft![k]} disabled={saving} onChange={(e) => set({ [k]: e.target.checked } as Partial<Draft>)} data-testid={`checkbox-${id}`} />{label}
    </label>;
  }
  const status = (on: boolean) => <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${on ? "bg-emerald-100 text-emerald-800" : "bg-muted text-muted-foreground"}`}>{on ? "販售中" : "未上架"}</span>;

  const bundlePreview = draft && server ? (() => {
    const p = draft.bundlePrice.trim() ? Number(draft.bundlePrice) : null;
    const standalone = (Number(draft.staffPrice) || 0) + (Number(draft.entPrice) || 0);
    return { p, standalone, saving: p != null ? standalone - p : null };
  })() : null;

  return (
    <section id="commerce-pricing" aria-labelledby="commerce-pricing-h" className="scroll-mt-20 space-y-4 rounded-2xl border-2 border-primary/30 bg-primary/[0.03] p-4 sm:p-5" data-testid="panel-commerce-pricing">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="max-w-2xl">
          <p className="text-xs font-bold tracking-[0.2em] text-primary">PRICING · 唯一價格來源</p>
          <h2 id="commerce-pricing-h" className="mt-1 flex items-center gap-2 text-lg font-bold"><BadgeDollarSign className="h-5 w-5 text-primary" aria-hidden />統一價格管理</h2>
          <p className="mt-1 text-sm text-muted-foreground">AI創業家、入門版、AI 超級員工、每月直播年度方案與合購的售價與上架狀態，只在這裡設定。銷售頁、倒數區塊與結帳都會讀取這裡的價格；下方方案表中這些方案的售價為唯讀，其餘內容與權益仍在方案編輯中修改。</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/admin/promo-codes" className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-medium hover:bg-muted" data-testid="link-promo-codes">優惠碼管理<ExternalLink className="h-3 w-3" aria-hidden /></Link>
          <button type="button" onClick={() => void load()} disabled={loading || saving} className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-1.5 text-xs hover:bg-muted disabled:opacity-50" data-testid="button-reload-commerce-pricing"><RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} aria-hidden />重新載入</button>
        </div>
      </div>

      {loadErr && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800" data-testid="commerce-pricing-load-error">{loadErr}{!draft && <button type="button" className="ml-2 font-bold underline" onClick={() => void load()}>重試</button>}</div>}

      {!draft ? (loading && <div className="grid gap-3 md:grid-cols-2" role="status" aria-label="讀取價格設定中">{[0, 1, 2, 3].map((i) => <div key={i} className="h-36 animate-pulse rounded-xl bg-muted" />)}</div>) : (
        <form noValidate onSubmit={save} className="space-y-4" aria-busy={saving}>
          <div className="grid gap-3 md:grid-cols-2">
            <fieldset className={card}>
              <legend className="flex items-center gap-2 px-1 text-sm font-bold">AI創業家（標準新客價）{status(draft.entActive)}</legend>
              {priceInput("entPrice", "售價", "/checkout 標準結帳與倒數區塊顯示此價格。")}
              {toggle("entActive", "開放販售")}
            </fieldset>
            <fieldset className={card}>
              <legend className="flex items-center gap-2 px-1 text-sm font-bold">AI創業家基礎班{status(draft.starterActive)}</legend>
              {priceInput("starterPrice", "售價")}
              {toggle("starterActive", "開放販售")}
            </fieldset>
            <fieldset className={`${card} md:col-span-2`}>
              <legend className="flex items-center gap-2 px-1 text-sm font-bold">AI 超級員工（錄播 + 一堂實體或直播課）{status(draft.staffActive)}</legend>
              <div className="grid gap-3 sm:grid-cols-3">
                {priceInput("staffPrice", "新客價・實體班")}
                {priceInput("staffOnlinePrice", "新客價・線上同步直播班")}
                {priceInput("staffPhysAlumni", "舊生價・實體課", "已購任一課程的學員登入後自動套用。")}
                {priceInput("staffLiveAlumni", "舊生價・直播課")}
              </div>
              {toggle("staffActive", "開放販售")}
            </fieldset>
            <fieldset className={card}>
              <legend className="px-1 text-sm font-bold">每月直播一年・學員贈品</legend>
              <p className="text-sm text-muted-foreground">不開放單獨購買。保留內部方案供贈品開通與歷史訂單使用。</p>
            </fieldset>
            <fieldset className={card}>
              <legend className="flex items-center gap-2 px-1 text-sm font-bold">AI創業家 + AI 超級員工大套裝 {status(draft.bundleEnabled && !!draft.bundlePrice)}</legend>
              {priceInput("bundlePrice", "合購價（可留空，留空不可上架）")}
              {bundlePreview && <p className="text-[11px] text-muted-foreground" data-testid="text-bundle-preview">單買合計 {formatTwd(bundlePreview.standalone)}{bundlePreview.saving != null && bundlePreview.saving > 0 ? `・合購省 ${formatTwd(bundlePreview.saving)}` : ""}（以新客價試算，儲存後以伺服器計算為準）</p>}
              {toggle("bundleEnabled", "上架合購")}
            </fieldset>
          </div>

          <fieldset className={card}>
            <legend className="px-1 text-sm font-bold">優惠併用</legend>
            {toggle("allowStack", "允許舊生價再疊加優惠碼（預設關閉）")}
            <p className="text-xs text-muted-foreground">目前只影響 AI 超級員工套裝：關閉時，已自動套用舊生價的學員輸入優惠碼會顯示不適用。好友推薦積分規則不受此設定影響，推薦碼不等於現金折扣。優惠碼本身請到 <Link href="/admin/promo-codes" className="font-medium text-primary underline-offset-2 hover:underline">優惠碼管理</Link> 建立。</p>
          </fieldset>

          {err && <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive" data-testid="commerce-pricing-error">{err}</p>}
          {msg && <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-900" data-testid="commerce-pricing-saved">{msg}</p>}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-[11px] text-muted-foreground" data-testid="text-commerce-pricing-version">版本 {server?.version}</span>
            <button type="submit" disabled={saving} className="rounded-xl bg-primary px-5 py-2 text-sm font-bold text-primary-foreground disabled:opacity-60" data-testid="button-save-commerce-pricing">{saving ? "儲存中…" : "儲存價格設定"}</button>
          </div>
        </form>
      )}
    </section>
  );
}
