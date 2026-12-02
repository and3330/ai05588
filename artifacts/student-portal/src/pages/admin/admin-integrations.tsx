import { useCallback, useEffect, useState } from "react";
import { useGetMe } from "@workspace/api-client-react";
import { AlertTriangle, CheckCircle2, Link2, Loader2, PlugZap, RefreshCw, ShieldCheck, Unplug } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

interface McpApp { id: string | number; clientName: string; scope: string; createdAt: string; revokedAt: string | null }
interface AppsRes { apps: McpApp[]; mcpUrl: string | null; configured: boolean; role: string }
interface Draft { id: string | number; postId: string | number; content: string; createdAt: string; status: string }
interface AuditEvent { id: string | number; action: string; outcome: string; createdAt: string; userId: string | number | null; clientId: string | null }
interface SellCaseConn { id: string | number; webinarId: string; webinarTitle: string | null; registrationUrl: string | null; canRegister: boolean; status: string; updatedAt: string }
interface SellCaseRes { configured: boolean; missingSettings: string[]; connection: SellCaseConn | null; message: string | null }

class ApiError extends Error {}
async function api<T>(path: string, method: "GET" | "POST" = "GET"): Promise<T> {
  const res = await fetch(path, {
    cache: "no-store",
    method, credentials: "include",
    headers: method === "POST" ? { "Content-Type": "application/json" } : undefined,
    body: method === "POST" ? "{}" : undefined,
  });
  let body: any = null;
  try { body = await res.json(); } catch { /* empty */ }
  if (!res.ok) {
    if (res.status === 401) throw new ApiError("登入已過期，請重新登入後再試。");
    if (res.status === 403) throw new ApiError("您沒有權限執行此操作。");
    throw new ApiError((body && typeof body.message === "string" && body.message) || "服務暫時無法使用，請稍後再試。");
  }
  return body as T;
}

const fmt = (s: string | null | undefined) => {
  if (!s) return "—";
  const d = new Date(s);
  return isNaN(d.getTime()) ? "—" : d.toLocaleString("zh-TW", { dateStyle: "medium", timeStyle: "short" });
};
const SCOPE_LABEL: Record<string, string> = { "forum:read": "讀取論壇", "forum:draft": "撰寫論壇回覆草稿", "courses:read": "讀取課程資訊", "finance:read": "讀取支出、課程損益與 ROAS", "finance:write": "新增支出記錄", "lessons:read": "讀取課程單元", "lessons:write": "新增／修改課程單元（不能解鎖或刪除）" };
const scopeText = (s: string) => s.split(/[\s,]+/).filter(Boolean).map((x) => SCOPE_LABEL[x] || x).join("、");
const STATUS_LABEL: Record<string, string> = { pending: "待確認", confirmed: "已發布", published: "已發布", rejected: "已拒絕", connected: "已連線", active: "已連線", error: "連線異常", expired: "授權已過期", disconnected: "已中斷" };

function Panel({ title, desc, children, id }: { title: string; desc?: string; children: React.ReactNode; id: string }) {
  return (
    <section aria-labelledby={`h-${id}`} className="rounded-2xl border border-border bg-card p-5 sm:p-6 shadow-sm" data-testid={`section-${id}`}>
      <h2 id={`h-${id}`} className="text-lg font-bold text-foreground">{title}</h2>
      {desc && <p className="mt-1 text-sm text-muted-foreground">{desc}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}
function Loading({ label }: { label: string }) {
  return <div role="status" aria-live="polite" className="space-y-2"><span className="sr-only">{label}</span>{[0, 1].map((i) => <div key={i} className="h-14 rounded-xl bg-muted animate-pulse" />)}</div>;
}
function ErrorBox({ msg, onRetry, testId }: { msg: string; onRetry?: () => void; testId: string }) {
  return (
    <div role="alert" data-testid={testId} className="flex flex-wrap items-start gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
      <AlertTriangle aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />
      <p className="flex-1">{msg}</p>
      {onRetry && <button type="button" onClick={onRetry} className="rounded-lg border border-destructive/40 px-3 py-1 font-medium hover:bg-destructive/10 focus-visible:outline focus-visible:outline-2" data-testid={`${testId}-retry`}>重試</button>}
    </div>
  );
}
function Empty({ text, testId }: { text: string; testId: string }) {
  return <p data-testid={testId} className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">{text}</p>;
}
const btn = "inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2";
const btnPrimary = `${btn} bg-primary text-primary-foreground hover:bg-primary/90`;
const btnGhost = `${btn} border border-border hover:bg-muted`;
const btnDanger = `${btn} border border-destructive/40 text-destructive hover:bg-destructive/10`;

interface Confirm { title: string; body: string; action: string; danger?: boolean; run: () => Promise<void> }

function ConfirmDialog({ c, onClose }: { c: Confirm | null; onClose: () => void }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => { setErr(null); setBusy(false); }, [c]);
  return (
    <Dialog open={!!c} onOpenChange={(o) => { if (!o && !busy) onClose(); }}>
      <DialogContent data-testid="dialog-confirm">
        <DialogHeader>
          <DialogTitle>{c?.title}</DialogTitle>
          <DialogDescription>{c?.body}</DialogDescription>
        </DialogHeader>
        {err && <ErrorBox msg={err} testId="error-confirm" />}
        <DialogFooter className="gap-2">
          <button type="button" className={btnGhost} onClick={onClose} disabled={busy} data-testid="button-confirm-cancel">取消</button>
          <button type="button" className={c?.danger ? `${btn} bg-destructive text-destructive-foreground hover:bg-destructive/90` : btnPrimary} disabled={busy} data-testid="button-confirm-ok"
            onClick={async () => {
              if (!c) return;
              setBusy(true); setErr(null);
              try { await c.run(); onClose(); } catch (e) { setErr(e instanceof Error ? e.message : "操作失敗，請稍後再試。"); setBusy(false); }
            }}>
            {busy && <Loader2 aria-hidden className="h-4 w-4 animate-spin" />}{c?.action}
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function useLoad<T>(path: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(!!path);
  const load = useCallback(async () => {
    if (!path) return;
    setLoading(true); setError(null);
    try { setData(await api<T>(path)); } catch (e) { setError(e instanceof Error ? e.message : "載入失敗"); } finally { setLoading(false); }
  }, [path]);
  useEffect(() => { void load(); }, [load]);
  return { data, setData, error, loading, load };
}

export default function AdminIntegrations() {
  const { data: me, isLoading } = useGetMe();
  const role = (me as any)?.role as string | undefined;
  const isAdmin = role === "admin";
  const allowed = role === "admin" || role === "sub_admin";
  const [confirm, setConfirm] = useState<Confirm | null>(null);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(() => {
    const q = new URLSearchParams(window.location.search).get("sellcase");
    if (q === "connected") return { ok: true, text: "SellCase 已連線，請確認下方選定的說明會。" };
    if (q === "error") return { ok: false, text: "SellCase 連線未完成，請再試一次或稍後重試。" };
    return null;
  });

  const apps = useLoad<AppsRes>(allowed ? "/api/admin/mcp/apps" : null);
  const drafts = useLoad<{ drafts: Draft[] }>(isAdmin ? "/api/admin/mcp/drafts" : null);
  const audit = useLoad<{ events: AuditEvent[] }>(isAdmin ? "/api/admin/mcp/audit" : null);
  const sc = useLoad<SellCaseRes>(isAdmin ? "/api/admin/sellcase" : null);
  const [scBusy, setScBusy] = useState<string | null>(null);
  const [scErr, setScErr] = useState<string | null>(null);

  if (isLoading) return <main className="p-6"><Loading label="載入中" /></main>;
  if (!allowed) return <main className="p-6"><ErrorBox msg="此頁面僅限管理員使用。" testId="error-forbidden" /></main>;

  const connectSellCase = async () => {
    setScBusy("connect"); setScErr(null);
    try {
      const r = await api<{ authorizationUrl: string }>("/api/admin/sellcase/connect", "POST");
      if (!/^https:\/\//.test(r.authorizationUrl) && !r.authorizationUrl.startsWith("/")) throw new ApiError("取得的授權網址無效。");
      window.location.assign(r.authorizationUrl);
    } catch (e) { setScErr(e instanceof Error ? e.message : "無法開始連線"); setScBusy(null); }
  };
  const refreshSellCase = async () => {
    setScBusy("refresh"); setScErr(null);
    try { sc.setData(await api<SellCaseRes>("/api/admin/sellcase/refresh", "POST")); setNotice({ ok: true, text: "已重新檢查 SellCase 狀態。" }); }
    catch (e) { setScErr(e instanceof Error ? e.message : "重新整理失敗"); }
    finally { setScBusy(null); }
  };

  const conn = sc.data?.connection;

  return (
    <main className="mx-auto max-w-4xl space-y-6 p-4 sm:p-6" data-testid="page-admin-integrations">
      <header>
        <h1 className="text-2xl font-display font-bold text-foreground">已連結應用程式</h1>
        <p className="mt-1 text-sm text-muted-foreground">查看哪些外部 AI 助理可以代表您操作，並隨時撤銷。{isAdmin && "管理員也可在此審核論壇回覆草稿、查看操作紀錄與管理 SellCase 說明會連線。"}</p>
      </header>

      {notice && (
        <div role="status" data-testid="notice" className={`flex items-start gap-2 rounded-xl border p-3 text-sm ${notice.ok ? "border-primary/30 bg-primary/5 text-foreground" : "border-destructive/30 bg-destructive/5 text-destructive"}`}>
          {notice.ok ? <CheckCircle2 aria-hidden className="mt-0.5 h-4 w-4 text-primary" /> : <AlertTriangle aria-hidden className="mt-0.5 h-4 w-4" />}
          <p className="flex-1">{notice.text}</p>
          <button type="button" className="text-xs underline" onClick={() => setNotice(null)} data-testid="button-dismiss-notice">關閉</button>
        </div>
      )}

      <Panel id="apps" title="我授權的應用程式" desc="只顯示您本人授權的應用程式。撤銷後，該應用程式需重新取得您的同意才能再使用。">
        {apps.loading ? <Loading label="正在載入應用程式" /> : apps.error ? <ErrorBox msg={apps.error} onRetry={apps.load} testId="error-apps" /> : apps.data && (
          <>
            {!apps.data.configured && <p role="status" data-testid="status-mcp-not-configured" className="mb-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">連結服務尚未啟用：系統環境設定尚未完成，請聯絡技術人員。目前無法新增授權。</p>}
            {apps.data.apps.length === 0 ? <Empty testId="empty-apps" text="目前沒有授權任何應用程式。" /> : (
              <ul className="divide-y divide-border">
                {apps.data.apps.map((a) => (
                  <li key={a.id} className="flex flex-wrap items-center gap-3 py-3" data-testid={`row-app-${a.id}`}>
                    <PlugZap aria-hidden className="h-5 w-5 text-primary" />
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-foreground">{a.clientName}</p>
                      <p className="text-xs text-muted-foreground">權限：{scopeText(a.scope) || "—"}　授權於 {fmt(a.createdAt)}</p>
                    </div>
                    {a.revokedAt ? <span className="rounded-full bg-muted px-2.5 py-1 text-xs text-muted-foreground" data-testid={`status-app-${a.id}`}>已撤銷（{fmt(a.revokedAt)}）</span> : (
                      <button type="button" className={btnDanger} data-testid={`button-revoke-${a.id}`} onClick={() => setConfirm({
                        title: `撤銷「${a.clientName}」的授權？`, body: "撤銷後此應用程式將立即無法代表您讀取或建立任何內容。此動作無法復原，若要再使用需重新授權。", action: "確認撤銷", danger: true,
                        run: async () => { await api(`/api/admin/mcp/apps/${encodeURIComponent(String(a.id))}/revoke`, "POST"); await apps.load(); setNotice({ ok: true, text: `已撤銷「${a.clientName}」。` }); },
                      })}>撤銷</button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </Panel>

      {isAdmin && (
        <Panel id="drafts" title="論壇回覆草稿" desc="AI 助理只能建立草稿，必須由您確認後才會公開發布到論壇。">
          {drafts.loading ? <Loading label="正在載入草稿" /> : drafts.error ? <ErrorBox msg={drafts.error} onRetry={drafts.load} testId="error-drafts" /> : (drafts.data?.drafts.length ?? 0) === 0 ? <Empty testId="empty-drafts" text="目前沒有待審核的草稿。" /> : (
            <ul className="space-y-3">
              {drafts.data!.drafts.map((d) => (
                <li key={d.id} className="rounded-xl border border-border p-4" data-testid={`row-draft-${d.id}`}>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    <a className="underline" href={`${import.meta.env.BASE_URL}forum/${d.postId}`} data-testid={`link-draft-post-${d.id}`}>論壇文章 #{d.postId}</a>
                    <span>{fmt(d.createdAt)}</span>
                    <span className="rounded-full bg-muted px-2 py-0.5" data-testid={`status-draft-${d.id}`}>{STATUS_LABEL[d.status] || d.status}</span>
                  </div>
                  <p className="mt-2 whitespace-pre-wrap text-sm text-foreground">{d.content}</p>
                  {d.status === "pending" && (
                    <button type="button" className={`${btnPrimary} mt-3`} data-testid={`button-publish-draft-${d.id}`} onClick={() => setConfirm({
                      title: "以您的名義公開發布此回覆？", body: `這則回覆將以您的帳號公開發布在論壇文章 #${d.postId}，所有學員都看得到。請先確認內容正確。`, action: "確認發布",
                      run: async () => { await api(`/api/admin/mcp/drafts/${encodeURIComponent(String(d.id))}/confirm`, "POST"); await drafts.load(); setNotice({ ok: true, text: "回覆已發布到論壇。" }); },
                    })}>發布到論壇</button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Panel>
      )}

      {isAdmin && (
        <Panel id="sellcase" title="SellCase 說明會連線" desc="連結 SellCase 帳號後，可選定一場說明會作為「AI 超級主理人」銷售頁的報名按鈕。不會影響其他頁面或付款。">
          {sc.loading ? <Loading label="正在載入 SellCase 狀態" /> : sc.error ? <ErrorBox msg={sc.error} onRetry={sc.load} testId="error-sellcase" /> : sc.data && (
            <div className="space-y-4">
              {scErr && <ErrorBox msg={scErr} testId="error-sellcase-action" />}
              {!sc.data.configured ? (
                <div role="status" data-testid="status-sellcase-not-configured" className="rounded-xl bg-amber-50 p-4 text-sm text-amber-900">
                  <p className="font-medium">SellCase 尚未設定完成，暫時無法連線。</p>
                  {sc.data.missingSettings.length > 0 && <>
                    <p className="mt-1">請技術人員在系統環境設定中補上以下項目（不需在此輸入）：</p>
                    <ul className="mt-1 list-disc pl-5 font-mono text-xs" data-testid="list-missing-settings">{sc.data.missingSettings.map((m) => <li key={m}>{m}</li>)}</ul>
                  </>}
                </div>
              ) : !conn ? (
                <div className="space-y-3">
                  <Empty testId="empty-sellcase" text="尚未連結 SellCase。連結後即可選擇要公開的說明會。" />
                  <button type="button" className={btnPrimary} disabled={!!scBusy} onClick={connectSellCase} data-testid="button-sellcase-connect">
                    {scBusy === "connect" ? <Loader2 aria-hidden className="h-4 w-4 animate-spin" /> : <Link2 aria-hidden className="h-4 w-4" />}連結 SellCase
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  <dl className="grid gap-2 rounded-xl border border-border p-4 text-sm sm:grid-cols-[8rem_1fr]">
                    <dt className="text-muted-foreground">說明會</dt><dd data-testid="text-webinar-title">{conn.webinarTitle || "（尚未選定）"}</dd>
                    <dt className="text-muted-foreground">狀態</dt><dd data-testid="status-sellcase">{STATUS_LABEL[conn.status] || conn.status}</dd>
                    <dt className="text-muted-foreground">可報名</dt><dd data-testid="status-can-register">{conn.canRegister ? "是，報名頁正常" : "否，報名頁暫不可用"}</dd>
                    <dt className="text-muted-foreground">最後更新</dt><dd>{fmt(conn.updatedAt)}</dd>
                  </dl>
                  {sc.data.message && <p role="status" className="text-sm text-muted-foreground" data-testid="text-sellcase-message">{sc.data.message}</p>}
                  <div className="flex flex-wrap gap-2">
                    <button type="button" className={btnPrimary} disabled={!!scBusy || !conn.canRegister} data-testid="button-sellcase-publish"
                      aria-describedby={!conn.canRegister ? "publish-hint" : undefined}
                      onClick={() => setConfirm({
                        title: "設為公開報名按鈕？", body: `「${conn.webinarTitle || "此說明會"}」將成為「AI 超級主理人」銷售頁上唯一的報名按鈕，訪客點擊後會前往 SellCase 報名頁。其他頁面不受影響。`, action: "確認公開",
                        run: async () => { await api("/api/admin/sellcase/publish", "POST"); await sc.load(); setNotice({ ok: true, text: "已設為公開報名按鈕。" }); },
                      })}><ShieldCheck aria-hidden className="h-4 w-4" />設為公開報名</button>
                    <button type="button" className={btnGhost} disabled={!!scBusy} onClick={refreshSellCase} data-testid="button-sellcase-refresh">
                      <RefreshCw aria-hidden className={`h-4 w-4 ${scBusy === "refresh" ? "animate-spin" : ""}`} />重新檢查
                    </button>
                    <button type="button" className={btnGhost} disabled={!!scBusy} onClick={connectSellCase} data-testid="button-sellcase-reselect">
                      <Link2 aria-hidden className="h-4 w-4" />重新選擇說明會
                    </button>
                    <button type="button" className={btnDanger} disabled={!!scBusy} data-testid="button-sellcase-disconnect" onClick={() => setConfirm({
                      title: "中斷 SellCase 連線？", body: "中斷後，銷售頁上的說明會報名按鈕會立即改為「暫不開放」，並刪除此連線授權。之後可再重新連結。", action: "確認中斷", danger: true,
                      run: async () => { await api("/api/admin/sellcase/disconnect", "POST"); await sc.load(); setNotice({ ok: true, text: "已中斷 SellCase 連線。" }); },
                    })}><Unplug aria-hidden className="h-4 w-4" />中斷連線</button>
                  </div>
                  {!conn.canRegister && <p id="publish-hint" className="text-xs text-muted-foreground">報名頁目前不可用，請先重新檢查或重新選擇說明會。</p>}
                </div>
              )}
            </div>
          )}
        </Panel>
      )}

      {isAdmin && (
        <Panel id="audit" title="操作紀錄" desc="最近 100 筆應用程式操作，只記錄動作與結果，不含內容或個人資料。">
          {audit.loading ? <Loading label="正在載入操作紀錄" /> : audit.error ? <ErrorBox msg={audit.error} onRetry={audit.load} testId="error-audit" /> : (audit.data?.events.length ?? 0) === 0 ? <Empty testId="empty-audit" text="目前沒有操作紀錄。" /> : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <caption className="sr-only">應用程式操作紀錄</caption>
                <thead><tr className="text-left text-xs text-muted-foreground"><th scope="col" className="py-2 pr-3">時間</th><th scope="col" className="pr-3">動作</th><th scope="col" className="pr-3">結果</th><th scope="col">使用者</th></tr></thead>
                <tbody className="divide-y divide-border">
                  {audit.data!.events.map((e) => (
                    <tr key={e.id} data-testid={`row-audit-${e.id}`}>
                      <td className="py-2 pr-3 whitespace-nowrap">{fmt(e.createdAt)}</td>
                      <td className="pr-3 font-mono text-xs">{e.action}</td>
                      <td className="pr-3">{e.outcome === "success" || e.outcome === "ok" ? "成功" : e.outcome === "denied" ? "已拒絕" : e.outcome === "error" ? "失敗" : e.outcome}</td>
                      <td>#{e.userId ?? "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      )}

      <ConfirmDialog c={confirm} onClose={() => setConfirm(null)} />
    </main>
  );
}
