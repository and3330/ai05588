import React from "react";
import { Package, RefreshCw } from "lucide-react";
import { ApiError, apiJson, formatTwd } from "@/lib/cohorts";

type Mode = "physical" | "live";
interface AdminPkg { planCode?: string; title?: string; deliveryMode: Mode; newStudentPriceTwd: number; alumniPriceTwd: number; isActive: boolean }
type Draft = Record<Mode, { newStudentPriceTwd: string; alumniPriceTwd: string; isActive: boolean }>;
const MODES: Mode[] = ["physical", "live"];
const LABEL: Record<Mode, string> = { physical: "實體課方案", live: "直播課方案" };

/** AI 超級主理人 package prices (online course + one class). No cohort dates are held by this config. */
export function StaffPackageConfig() {
  const [version, setVersion] = React.useState<number | null>(null);
  const [draft, setDraft] = React.useState<Draft | null>(null);
  const [err, setErr] = React.useState<string | null>(null);
  const [msg, setMsg] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);

  const load = React.useCallback(async () => {
    setErr(null);
    try {
      const d = await apiJson<{ packages: AdminPkg[]; version: number }>("/api/admin/staff-packages");
      const get = (m: Mode) => d.packages.find((p) => p.deliveryMode === m);
      const next = {} as Draft;
      for (const m of MODES) { const p = get(m); next[m] = { newStudentPriceTwd: String(p?.newStudentPriceTwd ?? 0), alumniPriceTwd: String(p?.alumniPriceTwd ?? 0), isActive: !!p?.isActive }; }
      setDraft(next); setVersion(d.version);
    } catch (e) { setErr((e as Error).message); }
  }, []);
  React.useEffect(() => { void load(); }, [load]);

  const set = (m: Mode, patch: Partial<Draft[Mode]>) => setDraft((d) => d && { ...d, [m]: { ...d[m], ...patch } });

  const save = async () => {
    if (!draft || version == null) return;
    setMsg(null); setErr(null);
    for (const m of MODES) {
      const n = Number(draft[m].newStudentPriceTwd), a = Number(draft[m].alumniPriceTwd);
      if (!Number.isSafeInteger(n) || !Number.isSafeInteger(a) || n < 0 || a < 0) return setErr(`${LABEL[m]}：價格需為非負整數（TWD）`);
      if (draft[m].isActive && (n <= 0 || a <= 0)) return setErr(`${LABEL[m]}：啟用前新學員價與學員價都必須大於 0`);
    }
    setSaving(true);
    try {
      await apiJson("/api/admin/staff-packages", { method: "PUT", body: JSON.stringify({
        version,
        packages: MODES.map((m) => ({ deliveryMode: m, newStudentPriceTwd: Number(draft[m].newStudentPriceTwd), alumniPriceTwd: Number(draft[m].alumniPriceTwd), isActive: draft[m].isActive })),
      }) });
      setMsg("已儲存套裝價格。"); await load();
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) { await load(); setErr("價格已被其他人修改，已重新載入最新設定，請確認後再儲存。"); }
      else setErr((e as Error).message);
    } finally { setSaving(false); }
  };

  const field = "w-full rounded-lg border border-border bg-background px-3 py-2 text-sm";
  return (
    <section aria-labelledby="staff-pkg-h" className="rounded-2xl border border-border bg-card p-5 space-y-4" data-testid="panel-staff-packages">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 id="staff-pkg-h" className="font-bold text-lg flex items-center gap-2"><Package className="w-5 h-5 text-primary" />AI 超級主理人套裝價格</h2>
          <p className="text-xs text-muted-foreground mt-1">套裝 = 線上課程 + 一堂對應上課方式的梯次。此設定只決定價格，不保留任何梯次日期或座位；學員選日期時才佔用梯次名額。學員價適用於擁有任一門課程的學員。</p>
        </div>
        <button onClick={() => void load()} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border text-xs hover:bg-muted" data-testid="button-reload-staff-packages"><RefreshCw className="w-3.5 h-3.5" />重新載入</button>
      </div>
      {err && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{err}</div>}
      {msg && <div role="status" className="rounded-xl border border-primary/20 bg-primary/5 p-3 text-sm">{msg}</div>}
      {!draft ? (!err && <div className="h-28 rounded-xl bg-muted animate-pulse" />) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {MODES.map((m) => (
            <fieldset key={m} className="rounded-xl border border-border p-4 space-y-3">
              <legend className="px-1 text-sm font-bold">{LABEL[m]}</legend>
              <label className="block text-xs">新學員價（TWD）
                <input className={field} inputMode="numeric" value={draft[m].newStudentPriceTwd} onChange={(e) => set(m, { newStudentPriceTwd: e.target.value.replace(/[^\d]/g, "") })} data-testid={`input-staff-${m}-new`} /></label>
              <label className="block text-xs">學員價（任一課程學員，TWD）
                <input className={field} inputMode="numeric" value={draft[m].alumniPriceTwd} onChange={(e) => set(m, { alumniPriceTwd: e.target.value.replace(/[^\d]/g, "") })} data-testid={`input-staff-${m}-alumni`} /></label>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={draft[m].isActive} onChange={(e) => set(m, { isActive: e.target.checked })} data-testid={`checkbox-staff-${m}-active`} />開放販售</label>
              <p className="text-xs text-muted-foreground">目前：{formatTwd(Number(draft[m].newStudentPriceTwd) || 0)}／學員 {formatTwd(Number(draft[m].alumniPriceTwd) || 0)}・{draft[m].isActive ? "販售中" : "未開放"}</p>
            </fieldset>
          ))}
        </div>
      )}
      <div className="flex justify-end">
        <button onClick={() => void save()} disabled={!draft || saving} className="px-4 py-2 rounded-xl bg-primary text-white text-sm font-bold disabled:opacity-60" data-testid="button-save-staff-packages">{saving ? "儲存中..." : "儲存套裝價格"}</button>
      </div>
    </section>
  );
}
