import React from "react";
import { Layers, RefreshCw, Radio, Film } from "lucide-react";
import { ApiError, apiJson } from "@/lib/cohorts";
import { MONTHLY_LIVE_SALE_PATH } from "@/lib/course-center";

type Kind = "recording" | "monthly_live";
interface Level { id: number; courseSlug: string; title: string }
interface Lesson { id: number; courseSlug: string; title: string; contentKind: Kind; isPublic: boolean }
interface Config { version: number; staffAccessLevelId: number | null; entrepreneurAccessLevelId: number | null; monthlyLiveEnabled: boolean; levels: Level[]; lessons: Lesson[] }

const STAFF = "ai-staff-gorkbot";
const ENTRE = "vibecoding";
const COURSE_LABEL: Record<string, string> = { [STAFF]: "AI 超級主理人", [ENTRE]: "AI創業家" };

/** Content scope for the AI 超級主理人 package: which recorded lessons are included and which units are monthly-live. */
export function StaffContentConfig() {
  const [cfg, setCfg] = React.useState<Config | null>(null);
  const [staffLv, setStaffLv] = React.useState("");
  const [entreLv, setEntreLv] = React.useState("");
  const [liveOn, setLiveOn] = React.useState(false);
  const [err, setErr] = React.useState<string | null>(null);
  const [msg, setMsg] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [busyLesson, setBusyLesson] = React.useState<number | null>(null);
  const [lessonErr, setLessonErr] = React.useState<{ id: number; text: string; isPublic?: boolean } | null>(null);
  const [course, setCourse] = React.useState<string>(STAFF);

  const load = React.useCallback(async () => {
    setErr(null);
    try {
      const d = await apiJson<Config>("/api/admin/staff-content");
      if (!d || !Array.isArray(d.levels) || !Array.isArray(d.lessons) || typeof d.version !== "number") throw new Error("內容範圍設定資料格式錯誤");
      setCfg(d);
      setStaffLv(d.staffAccessLevelId == null ? "" : String(d.staffAccessLevelId));
      setEntreLv(d.entrepreneurAccessLevelId == null ? "" : String(d.entrepreneurAccessLevelId));
      setLiveOn(!!d.monthlyLiveEnabled);
    } catch (e) { setErr((e as Error).message); }
  }, []);
  React.useEffect(() => { void load(); }, [load]);

  const save = async () => {
    if (!cfg) return;
    setSaving(true); setErr(null); setMsg(null);
    try {
      await apiJson("/api/admin/staff-content", { method: "PUT", body: JSON.stringify({
        version: cfg.version, staffAccessLevelId: staffLv ? Number(staffLv) : null,
        entrepreneurAccessLevelId: entreLv ? Number(entreLv) : null, monthlyLiveEnabled: liveOn,
      }) });
      setMsg("已儲存內容範圍，僅套用於之後的新購買。"); await load();
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) { await load(); setErr("設定已被其他人修改，已重新載入最新設定，請確認後再儲存。"); }
      else setErr((e as Error).message);
    } finally { setSaving(false); }
  };

  const classify = async (l: Lesson, contentKind: Kind) => {
    if (contentKind === "monthly_live" && l.isPublic) { setLessonErr({ id: l.id, text: "公開單元不能標為每月直播。", isPublic: true }); return; }
    setBusyLesson(l.id); setLessonErr(null);
    try {
      await apiJson(`/api/admin/staff-content/lessons/${l.id}`, { method: "PATCH", body: JSON.stringify({ contentKind }) });
      setCfg((c) => c && { ...c, lessons: c.lessons.map((x) => x.id === l.id ? { ...x, contentKind } : x) });
    } catch (e) { setLessonErr({ id: l.id, text: (e as Error).message, isPublic: l.isPublic }); }
    finally { setBusyLesson(null); }
  };

  const field = "w-full rounded-lg border border-border bg-background px-3 py-2 text-sm";
  const levelSelect = (slug: string, value: string, onChange: (v: string) => void, testid: string) => (
    <label className="block text-xs">{COURSE_LABEL[slug]} 錄播範圍
      <select className={field} value={value} onChange={(e) => onChange(e.target.value)} data-testid={testid}>
        <option value="">全部錄播單元（預設）</option>
        {cfg!.levels.filter((l) => l.courseSlug === slug).map((l) => <option key={l.id} value={l.id}>僅限級別：{l.title}</option>)}
      </select>
    </label>
  );
  const lessons = (cfg?.lessons || []).filter((l) => l.courseSlug === course);
  const liveCount = (cfg?.lessons || []).filter((l) => l.contentKind === "monthly_live").length;

  return (
    <section aria-labelledby="staff-content-h" className="rounded-2xl border border-border bg-card p-5 space-y-4" data-testid="panel-staff-content">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 id="staff-content-h" className="font-bold text-lg flex items-center gap-2"><Layers className="w-5 h-5 text-primary" />AI 超級主理人內容範圍</h2>
          <p className="text-xs text-muted-foreground mt-1">套裝含 AI 超級主理人與 AI創業家錄播單元，自付款成功起一年；不含 AI商業影音實戰班與每月直播單元。座位權益不變。</p>
        </div>
        <button onClick={() => void load()} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border text-xs hover:bg-muted" data-testid="button-reload-staff-content"><RefreshCw className="w-3.5 h-3.5" />重新載入</button>
      </div>
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 space-y-1" data-testid="text-staff-content-notice">
        <p><b>錄播範圍與年度直播開關</b>只套用於之後的新購買，不改動已付款訂單。</p>
        <p><b>單元分類（錄播／每月直播）</b>會立即影響目前的內容權限判斷；過去獨立購買的永久課程權益不受影響。</p>
      </div>
      {err && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{err}</div>}
      {msg && <div role="status" className="rounded-xl border border-primary/20 bg-primary/5 p-3 text-sm">{msg}</div>}
      {!cfg ? (!err && <div className="h-40 rounded-xl bg-muted animate-pulse" />) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            {levelSelect(STAFF, staffLv, setStaffLv, "select-staff-level")}
            {levelSelect(ENTRE, entreLv, setEntreLv, "select-entrepreneur-level")}
          </div>
          <label className="flex items-start gap-2 rounded-xl border border-border p-3 text-sm">
            <input type="checkbox" className="mt-1" checked={liveOn} onChange={(e) => setLiveOn(e.target.checked)} data-testid="checkbox-monthly-live-enabled" />
            <span><b>開放每月直播課年度加購內容</b><span className="block text-xs text-muted-foreground">一次付清 12 個月，不自動續約。售價與上架請至「統一價格管理」設定；此處只管理內容權益，不會重設售價。可於套裝結帳時加購，或由既有學員單獨購買。</span><span className="mt-1 block text-xs">單獨購買銷售連結：<a href={MONTHLY_LIVE_SALE_PATH} target="_blank" rel="noopener noreferrer" className="break-all font-mono font-bold text-primary underline" data-testid="link-monthly-live-sale">{MONTHLY_LIVE_SALE_PATH}</a></span></span>
          </label>
          <div className="flex justify-end">
            <button onClick={() => void save()} disabled={saving} className="px-4 py-2 rounded-xl bg-primary text-white text-sm font-bold disabled:opacity-60" data-testid="button-save-staff-content">{saving ? "儲存中..." : "儲存內容範圍"}</button>
          </div>

          <div className="border-t border-border pt-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-bold">單元分類 <span className="font-normal text-muted-foreground">・目前 {liveCount} 個每月直播單元</span></p>
              <div className="flex gap-1.5" role="tablist">
                {[STAFF, ENTRE].map((s) => (
                  <button key={s} role="tab" aria-selected={course === s} onClick={() => setCourse(s)} data-testid={`tab-content-course-${s}`}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold border ${course === s ? "bg-foreground text-background border-foreground" : "border-border text-muted-foreground hover:bg-muted"}`}>{COURSE_LABEL[s]}</button>
                ))}
              </div>
            </div>
            {lessons.length === 0 ? <p className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">此課程尚無單元。</p> : (
              <ul className="divide-y divide-border rounded-xl border border-border max-h-96 overflow-y-auto">
                {lessons.map((l) => (
                  <li key={l.id} className="p-3 text-sm" data-testid={`row-content-lesson-${l.id}`}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="min-w-0 flex-1">{l.title}{l.isPublic && <span className="ml-2 text-[11px] font-bold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-700">公開</span>}</span>
                      <div className="inline-flex rounded-lg border border-border p-0.5" role="radiogroup" aria-label={`${l.title} 分類`}>
                        {([["recording", "錄播", Film], ["monthly_live", "每月直播", Radio]] as const).map(([k, label, Icon]) => (
                          <button key={k} role="radio" aria-checked={l.contentKind === k} disabled={busyLesson === l.id} onClick={() => l.contentKind !== k && void classify(l, k)}
                            data-testid={`button-lesson-${l.id}-${k}`}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-bold disabled:opacity-50 ${l.contentKind === k ? "bg-primary text-white" : "text-muted-foreground hover:bg-muted"}`}>
                            <Icon className="w-3.5 h-3.5" />{label}
                          </button>
                        ))}
                      </div>
                    </div>
                    {lessonErr?.id === l.id && (
                      <p role="alert" className="mt-2 text-xs text-red-700" data-testid={`text-lesson-error-${l.id}`}>
                        {lessonErr.text}{lessonErr.isPublic && <> 請先到 <a href={`${import.meta.env.BASE_URL}admin/courses`} className="font-bold underline">課程單元管理</a> 關閉公開後再分類。</>}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}
    </section>
  );
}
