import React from "react";
import { ArrowDown, ArrowUp, Eye, EyeOff, Loader2, Pencil, Plus, RefreshCw, Trash2, Video } from "lucide-react";
import { VimeoPlayer } from "@/components/vimeo-player";
import { type Cohort, apiJson } from "@/lib/cohorts";
import type { AdminCohortReplay } from "@/lib/cohort-replays";

const inputCls = "w-full rounded-lg border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30";
const iconBtn = "inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border text-muted-foreground hover:bg-muted disabled:opacity-40";

/** Cohort management: paste Vimeo links of the class recordings learners of this cohort may rewatch. */
export function CohortReplaysAdmin({ cohort, onChanged }: { cohort: Cohort; onChanged?: () => void }) {
  const [rows, setRows] = React.useState<AdminCohortReplay[] | null>(null);
  const [err, setErr] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [title, setTitle] = React.useState("");
  const [url, setUrl] = React.useState("");
  const [editing, setEditing] = React.useState<{ id: number; title: string; vimeoUrl: string } | null>(null);
  const [previewId, setPreviewId] = React.useState<number | null>(null);
  const [deletingId, setDeletingId] = React.useState<number | null>(null);

  const load = React.useCallback(() => {
    setErr(null);
    apiJson<{ replays: AdminCohortReplay[] }>(`/api/admin/cohorts/${cohort.id}/replays`, { cache: "no-store" })
      .then((d) => setRows(d.replays || []))
      .catch((e: Error) => setErr(e.message));
  }, [cohort.id]);
  React.useEffect(load, [load]);

  /** Runs one change, then shows the list the server now has. */
  const change = async (work: () => Promise<unknown>) => {
    if (busy) return false;
    setBusy(true); setErr(null);
    try {
      await work();
      const d = await apiJson<{ replays: AdminCohortReplay[] }>(`/api/admin/cohorts/${cohort.id}/replays`, { cache: "no-store" });
      setRows(d.replays || []);
      onChanged?.();
      return true;
    } catch (e) {
      setErr((e as Error).message);
      return false;
    } finally { setBusy(false); }
  };

  const add = async (event: React.FormEvent) => {
    event.preventDefault();
    const ok = await change(() => apiJson(`/api/admin/cohorts/${cohort.id}/replays`, {
      method: "POST", body: JSON.stringify({ title: title.trim() || `第 ${(rows?.length ?? 0) + 1} 支課堂重播`, vimeoUrl: url.trim() }),
    }));
    if (ok) { setTitle(""); setUrl(""); }
  };
  const saveEdit = async () => {
    if (!editing) return;
    const ok = await change(() => apiJson(`/api/admin/cohort-replays/${editing.id}`, {
      method: "PATCH", body: JSON.stringify({ title: editing.title, vimeoUrl: editing.vimeoUrl }),
    }));
    if (ok) setEditing(null);
  };
  const move = (index: number, step: -1 | 1) => {
    if (!rows) return;
    const ids = rows.map((r) => r.id);
    const other = index + step;
    if (other < 0 || other >= ids.length) return;
    [ids[index], ids[other]] = [ids[other], ids[index]];
    void change(() => apiJson(`/api/admin/cohorts/${cohort.id}/replays/order`, { method: "POST", body: JSON.stringify({ ids }) }));
  };

  return (
    <div className="space-y-4" data-testid={`cohort-replays-admin-${cohort.id}`}>
      <p className="text-sm text-muted-foreground">
        貼上 Vimeo 影片連結即可。只有報名這個梯次、且報名成功的學員，會在自己的課程裡看到這些重播；其他梯次的學員看不到。
      </p>

      {err && (
        <div role="alert" className="flex items-start justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          <span>{err}</span>
          <button onClick={load} className="inline-flex shrink-0 items-center gap-1 font-bold underline"><RefreshCw className="h-3.5 w-3.5" />重新載入</button>
        </div>
      )}

      {!rows && !err && <div className="h-24 animate-pulse rounded-xl bg-muted" />}
      {rows && rows.length === 0 && (
        <div className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">這個梯次還沒有重播影片。</div>
      )}

      {rows && rows.length > 0 && (
        <ol className="space-y-2">
          {rows.map((row, index) => (
            <li key={row.id} data-testid={`cohort-replay-row-${row.id}`} className="rounded-xl border border-border bg-card p-3">
              {editing?.id === row.id ? (
                <div className="space-y-2">
                  <input aria-label="標題" className={inputCls} value={editing.title} maxLength={120} onChange={(e) => setEditing({ ...editing, title: e.target.value })} />
                  <input aria-label="Vimeo 連結" className={inputCls} value={editing.vimeoUrl} maxLength={500} onChange={(e) => setEditing({ ...editing, vimeoUrl: e.target.value })} />
                  <div className="flex justify-end gap-2">
                    <button type="button" onClick={() => setEditing(null)} className="rounded-lg border border-border px-3 py-1.5 text-sm hover:bg-muted">取消</button>
                    <button type="button" onClick={() => void saveEdit()} disabled={busy} className="rounded-lg bg-primary px-3 py-1.5 text-sm font-bold text-white hover:bg-primary/90 disabled:opacity-50">儲存</button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">{index + 1}</span>
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2 text-sm font-bold">
                      <span className="break-words">{row.title}</span>
                      {!row.isPublished && <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-bold text-muted-foreground">已隱藏，學員看不到</span>}
                    </p>
                    <a href={row.vimeoUrl} target="_blank" rel="noreferrer" className="block truncate text-xs text-muted-foreground hover:text-primary hover:underline">{row.vimeoUrl}</a>
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center gap-1">
                    <button type="button" className={iconBtn} disabled={busy || index === 0} onClick={() => move(index, -1)} aria-label="往上移" title="往上移"><ArrowUp className="h-4 w-4" /></button>
                    <button type="button" className={iconBtn} disabled={busy || index === rows.length - 1} onClick={() => move(index, 1)} aria-label="往下移" title="往下移"><ArrowDown className="h-4 w-4" /></button>
                    <button type="button" className={iconBtn} onClick={() => setPreviewId(previewId === row.id ? null : row.id)} aria-label="預覽影片" title="預覽影片"><Video className="h-4 w-4" /></button>
                    <button type="button" className={iconBtn} disabled={busy}
                      onClick={() => void change(() => apiJson(`/api/admin/cohort-replays/${row.id}`, { method: "PATCH", body: JSON.stringify({ isPublished: !row.isPublished }) }))}
                      aria-label={row.isPublished ? "隱藏，學員看不到" : "顯示給學員"} title={row.isPublished ? "隱藏，學員看不到" : "顯示給學員"}>
                      {row.isPublished ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                    </button>
                    <button type="button" className={iconBtn} disabled={busy} onClick={() => { setDeletingId(null); setEditing({ id: row.id, title: row.title, vimeoUrl: row.vimeoUrl }); }} aria-label="修改" title="修改"><Pencil className="h-4 w-4" /></button>
                    {deletingId === row.id ? (
                      <>
                        <button type="button" disabled={busy} onClick={() => void change(() => apiJson(`/api/admin/cohort-replays/${row.id}`, { method: "DELETE" })).then(() => setDeletingId(null))}
                          className="rounded-lg bg-red-600 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-50">確定刪除</button>
                        <button type="button" onClick={() => setDeletingId(null)} className="rounded-lg border border-border px-2.5 py-1.5 text-xs hover:bg-muted">取消</button>
                      </>
                    ) : (
                      <button type="button" className={`${iconBtn} border-red-200 text-red-600 hover:bg-red-50`} disabled={busy} onClick={() => setDeletingId(row.id)} aria-label="刪除" title="刪除"><Trash2 className="h-4 w-4" /></button>
                    )}
                  </div>
                </div>
              )}
              {previewId === row.id && editing?.id !== row.id && <div className="mt-3"><VimeoPlayer url={row.vimeoUrl} title={row.title} /></div>}
            </li>
          ))}
        </ol>
      )}

      <form onSubmit={(e) => void add(e)} className="space-y-2 rounded-xl border border-border bg-muted/30 p-3">
        <p className="text-sm font-bold">新增重播影片</p>
        <input aria-label="Vimeo 連結" data-testid="input-replay-url" className={inputCls} placeholder="貼上 Vimeo 連結，例如 https://vimeo.com/123456789" value={url} maxLength={500} onChange={(e) => setUrl(e.target.value)} required />
        <input aria-label="標題" data-testid="input-replay-title" className={inputCls} placeholder={`標題（不填會用「第 ${(rows?.length ?? 0) + 1} 支課堂重播」）`} value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} />
        <div className="flex justify-end">
          <button type="submit" data-testid="button-add-replay" disabled={busy || !url.trim() || !rows} className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-bold text-white hover:bg-primary/90 disabled:opacity-50">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}新增
          </button>
        </div>
      </form>
    </div>
  );
}
