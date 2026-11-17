import React from "react";
import { Ticket, RefreshCw, Search, Loader2, AlertTriangle, CheckCircle2 } from "lucide-react";
import { formatTaipeiDateTime } from "@/lib/cohorts";
import { type CourseSeat, SEAT_MODE, SEAT_STATUS, seatExpiryText, voucherApi } from "./seat-entitlements";
import { AdminVoucherBooking } from "./admin-voucher-booking";

type AdminVoucher = CourseSeat & { name: string | null; email: string | null; issuedByActorId: number | null; reason: string | null; revokeReason?: string | null; revokedAt?: string | null; revokedByActorId?: number | null };
type Mode = CourseSeat["deliveryMode"];

function newKey() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID()
    : "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) => (Number(c) ^ (Math.random() * 16) >> (Number(c) / 4)).toString(16));
}

/** Admin: list (max 100 newest) and issue 選課券 for one course. Same seat ledger as purchases. */
export function AdminCourseVouchers({ courseId, courseTitle, onBooked }: { courseId: number; courseTitle: string; onBooked?: () => void }) {
  const [vouchers, setVouchers] = React.useState<AdminVoucher[] | null>(null);
  const [err, setErr] = React.useState<string | null>(null);
  const [emailDraft, setEmailDraft] = React.useState("");
  const [emailQ, setEmailQ] = React.useState("");
  const [revoking, setRevoking] = React.useState<AdminVoucher | null>(null);
  const [revokeReason, setRevokeReason] = React.useState("");
  const [revokeBusy, setRevokeBusy] = React.useState(false);
  const [revokeError, setRevokeError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState("");
  const [booking, setBooking] = React.useState<AdminVoucher | null>(null);
  async function revoke() {
    if (!revoking || revokeBusy || !revokeReason.trim()) return;
    setRevokeBusy(true); setRevokeError(null);
    try {
      await voucherApi(`/api/admin/course-vouchers/${encodeURIComponent(revoking.id)}/revoke`, {method:"POST",body:JSON.stringify({reason:revokeReason.trim()})});
      setRevoking(null); setRevokeReason(""); setNotice("選課券已收回。訂單、付款與已開通課程不變。"); await load();
    } catch (e) { setRevokeError(e instanceof Error ? e.message : "收回失敗"); }
    finally { setRevokeBusy(false); }
  }

  const load = React.useCallback(async () => {
    setErr(null); setVouchers(null);
    const qs = new URLSearchParams({ courseId: String(courseId) });
    if (emailQ) qs.set("email", emailQ);
    try {
      const d = await voucherApi<{ vouchers: AdminVoucher[] }>(`/api/admin/course-vouchers?${qs}`);
      setVouchers(Array.isArray(d.vouchers) ? d.vouchers : []);
    } catch (e) { setErr(e instanceof Error ? e.message : "讀取選課券失敗"); }
  }, [courseId, emailQ]);
  React.useEffect(() => { void load(); }, [load]);

  return (
    <section aria-labelledby="vouchers-h" className="rounded-2xl border border-border bg-card p-5 space-y-4" data-testid="panel-course-vouchers">
      <div>
        <h2 id="vouchers-h" className="text-lg font-display font-bold flex items-center gap-2"><Ticket className="h-5 w-5 text-primary" />選課券</h2>
        <p className="mt-1 text-sm text-muted-foreground">補發一張選課券給既有帳號，效期一年。補發不建立購課紀錄、不開放錄播課程。學員可自行選課，管理員也可使用有效的實體券或通用券代選實體課。</p>
      </div>

      <IssueForm courseId={courseId} courseTitle={courseTitle} onIssued={() => void load()} />
      {notice && <p role="status" className="text-sm text-emerald-700">{notice}</p>}
      {booking && <AdminVoucherBooking key={booking.id} voucher={booking} onCancel={() => setBooking(null)}
        onBooked={() => { setBooking(null); setNotice("已使用選課券替學員報名實體課，名額已扣除。可至「梯次與報名」查看名單。"); void load(); onBooked?.(); }} />}
      {revoking && <form className="rounded-xl border border-red-200 bg-red-50 p-4 space-y-3" onSubmit={e => {e.preventDefault(); void revoke();}}>
        <h3 className="font-bold">確認收回選課券</h3>
        <p className="text-sm">{revoking.email}・{SEAT_MODE[revoking.deliveryMode]}。收回後不能兌換，不會退款或取消錄播權限；紀錄仍保留。</p>
        <label htmlFor="voucher-revoke-reason" className="block text-sm">收回原因</label>
        <input id="voucher-revoke-reason" value={revokeReason} onChange={e=>setRevokeReason(e.target.value)} required maxLength={500} disabled={revokeBusy} className="w-full rounded-lg border p-2 focus-visible:ring-2 focus-visible:ring-primary" />
        <div className="flex gap-2">
          <button type="submit" disabled={revokeBusy || !revokeReason.trim()} className="rounded-lg bg-red-700 text-white px-3 py-2 disabled:opacity-50">{revokeBusy ? "收回中…" : "確認收回"}</button>
          <button type="button" disabled={revokeBusy} onClick={()=>setRevoking(null)} className="rounded-lg border px-3 py-2">取消</button>
        </div>
        {revokeError && <p role="alert" className="text-sm text-red-700">{revokeError}</p>}
      </form>}

      <div className="space-y-2">
        <form role="search" className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); setEmailQ(emailDraft.trim()); }}>
          <label htmlFor="voucher-email-q" className="sr-only">以 Email 精確搜尋</label>
          <div className="relative flex-1 min-w-[200px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input id="voucher-email-q" type="email" value={emailDraft} onChange={(e) => setEmailDraft(e.target.value)} placeholder="Email 精確搜尋（留空顯示最新 100 筆）"
              data-testid="input-voucher-email-search" className="w-full rounded-xl border border-border bg-background py-2 pl-9 pr-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30" />
          </div>
          <button type="submit" data-testid="button-voucher-search" className="rounded-xl border border-border px-3 py-2 text-sm font-bold hover:bg-muted">搜尋</button>
          {emailQ && <button type="button" onClick={() => { setEmailDraft(""); setEmailQ(""); }} className="rounded-xl px-3 py-2 text-sm text-muted-foreground hover:bg-muted" data-testid="button-voucher-search-clear">清除</button>}
        </form>

        {err && (
          <div role="alert" className="flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            <span className="flex items-center gap-2"><AlertTriangle className="h-4 w-4 shrink-0" />{err}</span>
            <button type="button" onClick={() => void load()} className="inline-flex items-center gap-1 font-bold underline" data-testid="button-retry-vouchers"><RefreshCw className="h-3.5 w-3.5" />重試</button>
          </div>
        )}
        {!vouchers && !err && <div className="space-y-1.5">{[0, 1, 2].map((i) => <div key={i} className="h-10 rounded-lg bg-muted animate-pulse" />)}</div>}
        {vouchers && vouchers.length === 0 && (
          <p className="rounded-xl border border-dashed border-border py-8 text-center text-sm text-muted-foreground" data-testid="text-vouchers-empty">{emailQ ? `找不到 ${emailQ} 的選課券。` : "這門課還沒有任何選課券。"}</p>
        )}
        {vouchers && vouchers.length > 0 && (
          <div className="overflow-x-auto rounded-xl border border-border">
            <table className="w-full text-sm" data-testid="table-vouchers">
              <caption className="sr-only">選課券清單（最新 100 筆）</caption>
              <thead className="bg-muted/50 text-xs text-muted-foreground">
                <tr><th scope="col" className="px-3 py-2 text-left font-medium">學員</th><th scope="col" className="px-3 py-2 text-left font-medium">方式</th><th scope="col" className="px-3 py-2 text-left font-medium">狀態</th><th scope="col" className="px-3 py-2 text-left font-medium">來源</th><th scope="col" className="px-3 py-2 text-left font-medium">建立</th><th scope="col" className="px-3 py-2 text-left font-medium">效期</th><th scope="col" className="px-3 py-2 text-left font-medium">操作</th></tr>
              </thead>
              <tbody className="divide-y divide-border">
                {vouchers.map((v) => {
                  const st = SEAT_STATUS[v.status] ?? SEAT_STATUS.available;
                  return (
                    <tr key={v.id} data-testid={`row-voucher-${v.id}`}>
                      <td className="px-3 py-2"><span className="block font-medium">{v.name || "—"}</span><span className="block text-xs text-muted-foreground break-all">{v.email || "—"}</span></td>
                      <td className="px-3 py-2 whitespace-nowrap">{SEAT_MODE[v.deliveryMode]}</td>
                      <td className="px-3 py-2"><span className={`text-[11px] font-bold px-2 py-0.5 rounded ${st.cls}`}>{st.label}</span></td>
                      <td className="px-3 py-2 text-xs">{v.source === "admin" ? <>補發{v.reason && <span className="block text-muted-foreground">{v.reason}</span>}</> : v.source === "upsell" ? "跨課程加購贈券" : "購買"}</td>
                      <td className="px-3 py-2 text-xs tabular-nums whitespace-nowrap">{formatTaipeiDateTime(v.createdAt)}</td>
                      <td className="px-3 py-2 text-xs">{seatExpiryText(v)}</td>
                      <td className="px-3 py-2 text-xs">
                        {v.status === "available" && !v.registrationId && v.deliveryMode !== "live" &&
                          (!v.expiresAt || Date.parse(v.expiresAt) > Date.now()) &&
                          <button type="button" data-testid={`button-book-${v.id}`} disabled={!!booking || !!revoking} onClick={() => { setBooking(v); setNotice(""); }}
                            className="mb-1 mr-2 whitespace-nowrap rounded-lg border border-primary px-3 py-2 text-primary disabled:opacity-50 focus-visible:ring-2 focus-visible:ring-ring">代選實體課</button>}
                        {!v.registrationId && v.status !== "revoked" && <button type="button" disabled={!!booking || !!revoking} data-testid={`button-revoke-${v.id}`} onClick={()=>{setRevoking(v);setRevokeReason("");setRevokeError(null);setNotice("");}} className="rounded-lg border border-red-200 px-3 py-2 text-red-700 disabled:opacity-50 focus-visible:ring-2 focus-visible:ring-ring">收回</button>}
                        {v.status === "revoked" && <span>收回原因：{v.revokeReason}<br />{v.revokedAt && formatTaipeiDateTime(v.revokedAt)}・管理員 #{v.revokedByActorId}</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {vouchers && vouchers.length >= 100 && <p className="text-xs text-muted-foreground">僅顯示最新 100 筆，請以 Email 搜尋特定學員。</p>}
      </div>
    </section>
  );
}

function IssueForm({ courseId, courseTitle, onIssued }: { courseId: number; courseTitle: string; onIssued: () => void }) {
  const [email, setEmail] = React.useState("");
  const [mode, setMode] = React.useState<Mode | "">("");
  const [reason, setReason] = React.useState("");
  const [confirming, setConfirming] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [err, setErr] = React.useState<string | null>(null);
  const [ok, setOk] = React.useState<string | null>(null);
  // Same requestKey is reused on retry until the inputs change or the issue succeeds.
  const inFlight = React.useRef(false);
  const keyRef = React.useRef<string>(newKey());
  const sig = React.useRef("");
  const curSig = JSON.stringify([courseId, email.trim().toLowerCase(), mode, reason.trim()]);
  if (sig.current !== curSig) { sig.current = curSig; keyRef.current = newKey(); }

  const validation = !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ? "請輸入既有帳號的 Email。"
    : !mode ? "請選擇授課方式。" : reason.trim().length < 2 ? "請填寫補發原因。" : null;

  async function issue() {
    if (busy || validation || inFlight.current) return;
    inFlight.current = true; setBusy(true); setErr(null); setOk(null);
    try {
      await voucherApi<{ voucher: CourseSeat }>("/api/admin/course-vouchers", {
        method: "POST",
        body: JSON.stringify({ courseId, userEmail: email.trim(), deliveryMode: mode, reason: reason.trim(), requestKey: keyRef.current }),
      });
      setOk(`已補發 ${SEAT_MODE[mode as Mode]}選課券給 ${email.trim()}。`);
      setEmail(""); setMode(""); setReason(""); setConfirming(false);
      onIssued();
    } catch (e) {
      setErr(`${e instanceof Error ? e.message : "補發失敗"}　重試會沿用同一請求編號，不會重複補發。`);
    } finally { inFlight.current = false; setBusy(false); }
  }

  const inp = "w-full rounded-xl border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30";
  return (
    <form className="rounded-xl border border-primary/20 bg-primary/[0.03] p-4 space-y-3" aria-labelledby="issue-h" data-testid="form-issue-voucher"
      onSubmit={(e) => { e.preventDefault(); if (validation) { setErr(validation); return; } setErr(null); setConfirming(true); }}>
      <h3 id="issue-h" className="text-sm font-bold">補發一張選課券</h3>
      <div className="grid gap-3 sm:grid-cols-[1.4fr_1fr]">
        <div>
          <label htmlFor="issue-email" className="block text-xs font-medium mb-1">學員 Email（既有帳號）</label>
          <input id="issue-email" type="email" autoComplete="off" value={email} disabled={busy} onChange={(e) => { setEmail(e.target.value); setConfirming(false); setOk(null); }} className={inp} data-testid="input-issue-email" />
        </div>
        <fieldset>
          <legend className="block text-xs font-medium mb-1">授課方式</legend>
          <div className="flex flex-wrap gap-2">
            {(["physical", "live", "any"] as const).map((m) => (
              <label key={m} className={`flex-1 cursor-pointer rounded-xl border px-3 py-2 text-sm text-center focus-within:ring-2 focus-within:ring-ring ${mode === m ? "border-primary bg-background font-bold text-primary" : "border-border bg-background"}`}>
                <input type="radio" name="issue-mode" value={m} checked={mode === m} disabled={busy} onChange={() => { setMode(m); setConfirming(false); setOk(null); }} className="sr-only" data-testid={`radio-issue-mode-${m}`} />{SEAT_MODE[m]}
              </label>
            ))}
          </div>
          <p className="mt-2 text-xs text-muted-foreground">通用券限本課程，實體或直播擇一使用一次，不跨課程。</p>
        </fieldset>
      </div>
      <div>
        <label htmlFor="issue-reason" className="block text-xs font-medium mb-1">補發原因（會留存紀錄）</label>
        <input id="issue-reason" value={reason} maxLength={200} disabled={busy} onChange={(e) => { setReason(e.target.value); setConfirming(false); setOk(null); }} placeholder="例如：梯次取消補償" className={inp} data-testid="input-issue-reason" />
      </div>
      {confirming && !validation ? (
        <div role="group" aria-label="確認補發" className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm space-y-2" data-testid="confirm-issue-voucher">
          <p>確認補發 <b>{courseTitle}・{SEAT_MODE[mode as Mode]}</b> 選課券一張給 <b className="break-all">{email.trim()}</b>？效期一年，不建立購課紀錄、不開放錄播。</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => void issue()} disabled={busy} data-testid="button-confirm-issue" className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-sm font-bold text-white disabled:opacity-50">
              {busy && <Loader2 className="h-4 w-4 animate-spin" />}{err ? "以同一請求重試" : "確認補發"}
            </button>
            <button type="button" onClick={() => { setConfirming(false); setErr(null); }} disabled={busy} className="rounded-lg border border-border bg-background px-3 py-1.5 text-sm" data-testid="button-cancel-issue">取消</button>
          </div>
        </div>
      ) : (
        <button type="submit" className="rounded-lg bg-primary px-3 py-1.5 text-sm font-bold text-white" data-testid="button-issue-voucher">補發選課券</button>
      )}
      {err && <p role="alert" className="text-sm text-red-700" data-testid="error-issue-voucher">{err}</p>}
      {ok && <p role="status" className="flex items-center gap-1.5 text-sm font-bold text-emerald-700" data-testid="status-issue-voucher"><CheckCircle2 className="h-4 w-4" />{ok}</p>}
    </form>
  );
}
