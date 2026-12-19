import { useEffect, useState } from "react";
import { ExternalLink, Loader2, Radio, Save } from "lucide-react";

type Mode = "purchase" | "seminar";
interface Setting {
  mode: Mode; webinarId: string | null; title: string | null;
  supported: boolean; embedUrl: string | null; thanksUrl: string;
}

/**
 * Per-course choice: the sales page sells directly, or it takes sign-ups for a SellCase
 * seminar. Each course has its own live room, so courses never share one by accident.
 */
export function CourseSeminarSetting({ courseSlug, courseTitle }: { courseSlug: string; courseTitle: string }) {
  const [saved, setSaved] = useState<Setting | null>(null);
  const [mode, setMode] = useState<Mode>("purchase");
  const [webinar, setWebinar] = useState("");
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const apply = (data: Setting) => {
    setSaved(data); setMode(data.mode); setWebinar(data.webinarId || ""); setTitle(data.title || `${courseTitle}免費說明會`);
  };
  useEffect(() => {
    let active = true;
    setSaved(null); setError(""); setMessage("");
    fetch(`/api/admin/course-seminars/${encodeURIComponent(courseSlug)}`, { credentials: "include" })
      .then(async response => {
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.message || "無法讀取報名方式設定");
        return data as Setting;
      })
      .then(data => { if (active) apply(data); })
      .catch(e => { if (active) setError(e instanceof Error ? e.message : "無法讀取報名方式設定"); });
    return () => { active = false; };
  }, [courseSlug]); // eslint-disable-line react-hooks/exhaustive-deps

  async function save() {
    if (!saved) return;
    if (mode === "seminar" && saved.mode !== "seminar" &&
        !window.confirm(`「${courseTitle}」銷售頁上的購買按鈕會收起來，改成「免費報名說明會」。結帳連結本身仍然有效。確定切換？`)) return;
    setBusy(true); setError(""); setMessage("");
    try {
      const response = await fetch(`/api/admin/course-seminars/${encodeURIComponent(courseSlug)}`, {
        method: "PUT", credentials: "include", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode, webinar, title }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || "儲存失敗");
      apply(data as Setting);
      setMessage(data.mode === "seminar" ? "已改成說明會報名，銷售頁立即生效。" : "已改回直接購買，銷售頁立即生效。");
    } catch (e) { setError(e instanceof Error ? e.message : "儲存失敗"); }
    finally { setBusy(false); }
  }

  const input = "w-full rounded-xl border border-border bg-background px-3 py-2 text-sm";
  return (
    <section className="rounded-2xl border border-border bg-card p-5 space-y-4" aria-labelledby="course-seminar-h" data-testid="panel-course-seminar">
      <div>
        <h2 id="course-seminar-h" className="text-lg font-bold flex items-center gap-2"><Radio className="h-4 w-4 text-primary" />報名方式</h2>
        <p className="mt-1 text-sm text-muted-foreground">決定這門課的銷售頁要直接賣課，還是先帶訪客報名 SellCase 說明會。每門課用自己的直播間。</p>
      </div>
      {error && <div role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700" data-testid="error-course-seminar">{error}</div>}
      {!saved ? (!error && <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />讀取中…</p>) : !saved.supported ? (
        <p className="rounded-xl bg-muted px-3 py-2 text-sm text-muted-foreground" data-testid="status-course-seminar-unsupported">
          這門課的銷售頁還沒有接上說明會報名，目前維持原本的按鈕。要開放請告訴工程。
        </p>
      ) : (
        <>
          <fieldset className="space-y-2" disabled={busy}>
            <legend className="sr-only">報名方式</legend>
            <label className="flex items-start gap-3 rounded-xl border border-border p-3">
              <input type="radio" name={`seminar-mode-${courseSlug}`} checked={mode === "purchase"} onChange={() => setMode("purchase")} className="mt-1 h-4 w-4 accent-primary" data-testid="radio-mode-purchase" />
              <span><span className="font-medium">直接購買</span><span className="block text-sm text-muted-foreground">銷售頁顯示購買按鈕，直接進結帳。</span></span>
            </label>
            <label className="flex items-start gap-3 rounded-xl border border-border p-3">
              <input type="radio" name={`seminar-mode-${courseSlug}`} checked={mode === "seminar"} onChange={() => setMode("seminar")} className="mt-1 h-4 w-4 accent-primary" data-testid="radio-mode-seminar" />
              <span><span className="font-medium">說明會（SellCase）</span><span className="block text-sm text-muted-foreground">銷售頁改成「免費報名說明會」，購買按鈕收起來。</span></span>
            </label>
          </fieldset>
          {(mode === "seminar" || webinar) && (
            <div className="space-y-3">
              <div>
                <label htmlFor="seminar-webinar" className="text-sm font-medium">SellCase 直播間連結</label>
                <input id="seminar-webinar" className={`${input} mt-1`} value={webinar} onChange={e => setWebinar(e.target.value)} disabled={busy}
                  placeholder="https://icta-webinar.com/…" data-testid="input-seminar-webinar" />
                <p className="mt-1 text-xs text-muted-foreground">從 SellCase 複製這個直播間的報名連結貼上即可，也可以只貼直播間 ID。</p>
              </div>
              <div>
                <label htmlFor="seminar-title" className="text-sm font-medium">說明會名稱</label>
                <input id="seminar-title" className={`${input} mt-1`} value={title} onChange={e => setTitle(e.target.value)} disabled={busy} maxLength={120} data-testid="input-seminar-title" />
                <p className="mt-1 text-xs text-muted-foreground">顯示在報名視窗和報名完成頁。</p>
              </div>
              <div className="rounded-xl bg-muted px-3 py-2 text-sm space-y-1">
                <p className="font-medium">SellCase 後台要先設定這兩項，報名完才會回到本站：</p>
                <p>1. 允許 noncodingai.com 嵌入報名表單。</p>
                <p>2. 報名完成後的導回網址設成：<code className="break-all font-mono text-xs" data-testid="text-seminar-thanks-url">{saved.thanksUrl}</code></p>
                {saved.embedUrl && <a href={saved.embedUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-primary underline" data-testid="link-seminar-preview">開啟目前的報名表單<ExternalLink className="h-3.5 w-3.5" /></a>}
              </div>
            </div>
          )}
          {message && <p role="status" className="rounded-xl border border-primary/20 bg-primary/5 px-3 py-2 text-sm" data-testid="status-course-seminar">{message}</p>}
          <div className="flex justify-end">
            <button type="button" onClick={save} disabled={busy} data-testid="button-save-course-seminar"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary text-white text-sm font-bold hover:bg-primary/90 disabled:opacity-50">
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}儲存報名方式
            </button>
          </div>
        </>
      )}
    </section>
  );
}
