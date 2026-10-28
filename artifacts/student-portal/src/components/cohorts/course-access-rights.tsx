import React from "react";
import { KeyRound, RefreshCw, ArrowRight } from "lucide-react";
import { apiJson, formatTaipeiDateTime } from "@/lib/cohorts";

interface Right { id: number; courseSlug: string; courseTitle: string; kind: "recordings" | "monthly_live"; startsAt: string; expiresAt: string; expired: boolean }

export const MONTHLY_LIVE_HREF = "/physical-classes/register?courseSlug=ai-staff-gorkbot&offer=monthly-live";

/** Timed content rights the student purchased (incl. expired). Permanent purchases are not listed here and are unaffected. */
export function CourseAccessRights() {
  const [rights, setRights] = React.useState<Right[] | null>(null);
  const [err, setErr] = React.useState<string | null>(null);
  const load = React.useCallback(async () => {
    setErr(null);
    try { const d = await apiJson<{ rights: Right[] }>("/api/course-access/me"); setRights(Array.isArray(d?.rights) ? d.rights : []); }
    catch (e) { setErr((e as Error).message); }
  }, []);
  React.useEffect(() => { void load(); }, [load]);

  if (rights && rights.length === 0) return null;
  return (
    <section aria-labelledby="access-rights-h" className="rounded-2xl border border-border bg-card p-5 space-y-3" data-testid="panel-course-access-rights">
      <div>
        <h2 id="access-rights-h" className="font-bold text-lg flex items-center gap-2"><KeyRound className="w-5 h-5 text-primary" />有期限的課程權限</h2>
        <p className="text-xs text-muted-foreground mt-1">僅列出有到期日的權限；其他單獨購買的永久課程權限不受這裡的到期影響。每月直播續購會從你目前最晚的直播到期日往後延長 12 個月，不會損失剩餘天數。時間為台北時間。</p>
      </div>
      {err && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700 flex justify-between gap-2">{err}<button onClick={() => void load()} className="font-bold underline inline-flex items-center gap-1"><RefreshCw className="w-3.5 h-3.5" />重試</button></div>}
      {!rights && !err && <div className="h-20 rounded-xl bg-muted animate-pulse" />}
      {rights && (
        <ul className="divide-y divide-border rounded-xl border border-border">
          {rights.map((r) => (
            <li key={r.id} className="p-3 text-sm flex flex-wrap items-center justify-between gap-2" data-testid={`row-access-right-${r.id}`}>
              <div className="min-w-0">
                <p className="font-bold">{r.courseTitle}・{r.kind === "monthly_live" ? "每月直播課" : "錄播課程"}</p>
                <p className="text-xs text-muted-foreground tabular-nums" data-testid={`text-access-expiry-${r.id}`}>{formatTaipeiDateTime(r.startsAt)} 起 ～ {formatTaipeiDateTime(r.expiresAt)}{r.expired ? " 已到期" : " 到期"}</p>
              </div>
              <div className="flex items-center gap-2">
                <span className={`text-[11px] font-bold px-2 py-0.5 rounded ${r.expired ? "bg-muted text-muted-foreground" : "bg-emerald-100 text-emerald-700"}`}>{r.expired ? "已到期" : "有效"}</span>
                {r.kind === "monthly_live" && (
                  <a href={MONTHLY_LIVE_HREF} data-testid={`link-renew-monthly-live-${r.id}`} className="inline-flex items-center gap-1 rounded-lg border border-primary/40 px-3 py-1.5 text-xs font-bold text-primary hover:bg-primary/5">{r.expired ? "重新購買" : "續購一年"}<ArrowRight className="w-3.5 h-3.5" /></a>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
