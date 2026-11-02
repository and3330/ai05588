import React from "react";
import { Download, Loader2, RefreshCw, Users } from "lucide-react";
import { type AdminRegistration, type Cohort, apiJson, formatTaipeiDateTime, formatTwd } from "@/lib/cohorts";

const STATUS_STYLE: Record<string, string> = {
  confirmed: "bg-emerald-100 text-emerald-700",
  held: "bg-amber-100 text-amber-700",
  pending: "bg-amber-100 text-amber-700",
  expired: "bg-muted text-muted-foreground",
  cancelled: "bg-red-100 text-red-700",
};

export function CohortRoster({ cohort, onChanged }: { cohort: Cohort; onChanged?: () => void }) {
  const [rows, setRows] = React.useState<AdminRegistration[] | null>(null);
  const [err, setErr] = React.useState<string | null>(null);
  const [downloading, setDownloading] = React.useState(false);
  const [moving, setMoving] = React.useState<AdminRegistration | null>(null);
  const [options, setOptions] = React.useState<Cohort[]>([]);
  const [target, setTarget] = React.useState("");
  const [reason, setReason] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [moveError, setMoveError] = React.useState("");
  const [success, setSuccess] = React.useState("");
  const [cancelling, setCancelling] = React.useState<AdminRegistration | null>(null);
  const [cancelReason, setCancelReason] = React.useState("");
  const [cancelError, setCancelError] = React.useState("");
  const cancelHold = async () => {
    if (!cancelling || busy || !cancelReason.trim()) return;
    setBusy(true);setCancelError("");
    try {
      await apiJson(`/api/admin/cohorts/${cohort.id}/registrations/${cancelling.id}/cancel-hold`,{
        method:"POST",body:JSON.stringify({reason:cancelReason}),
      });
      setCancelling(null);setSuccess("已取消未付款保留，名額已釋放；訂單紀錄保留，未執行退款。");load();onChanged?.();
    } catch(e) {setCancelError((e as Error).message);}
    finally {setBusy(false);}
  };
  const beginMove = async (row: AdminRegistration) => {
    setMoving(row); setTarget(""); setReason(""); setMoveError(""); setOptions([]); setBusy(true);
    try {
      const data = await apiJson<{ cohorts: Cohort[] }>("/api/admin/cohorts", { cache: "no-store" });
      setOptions(data.cohorts.filter(c => c.id !== cohort.id && c.courseId === cohort.courseId &&
        (c.deliveryMode ?? "physical") === (cohort.deliveryMode ?? "physical") && c.status === "open" &&
        c.remainingSeats > 0 && Date.parse(c.signupDeadline) > Date.now()));
    } catch (e) { setMoveError((e as Error).message); }
    finally { setBusy(false); }
  };
  const move = async () => {
    if (!moving || !target || !reason.trim()) return;
    setBusy(true); setMoveError("");
    try {
      await apiJson(`/api/admin/cohorts/${cohort.id}/registrations/${moving.id}/transfer`, {
        method: "POST", body: JSON.stringify({ targetCohortId: Number(target), reason, transferCount: moving.transfers?.length ?? 0 }),
      });
      setMoving(null); setSuccess("已換梯次，原訂單與選課券保留，不另收費。"); load(); onChanged?.();
    } catch (e) { setMoveError((e as Error).message); }
    finally { setBusy(false); }
  };

  const load = React.useCallback(() => {
    setErr(null); setRows(null);
    apiJson<{ registrations: AdminRegistration[] }>(`/api/admin/cohorts/${cohort.id}/registrations`)
      .then((d) => setRows(d.registrations || []))
      .catch((e: Error) => setErr(e.message));
  }, [cohort.id]);
  React.useEffect(load, [load]);

  const exportCsv = async () => {
    setDownloading(true);
    try {
      const res = await fetch(`/api/admin/cohorts/${cohort.id}/registrations.csv`, { credentials: "include" });
      if (!res.ok) throw new Error(`匯出失敗（${res.status}）`);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = `cohort-${cohort.id}-roster.csv`;
      document.body.appendChild(a); a.click(); a.remove();
      URL.revokeObjectURL(url);
    } catch (e) {
      setErr((e as Error).message);
    } finally { setDownloading(false); }
  };

  return (
    <div className="space-y-3">
      {success && <p role="status" className="text-sm text-primary">{success}</p>}
      {cancelling && <form className="rounded-xl border border-red-200 p-4 space-y-3" onSubmit={e=>{e.preventDefault();void cancelHold();}}>
        <h3 className="font-bold">取消 {cancelling.name || `#${cancelling.userId}`} 的未付款保留</h3>
        <p className="text-sm">立即釋放此梯次名額，不刪訂單、不退款，也不會作廢金流繳費單。若之後付款，將標記人工處理，不自動確認座位。合購訂單的其他保留不會一起取消。</p>
        <label className="block text-sm">取消原因
          <textarea required maxLength={500} disabled={busy} value={cancelReason} onChange={e=>setCancelReason(e.target.value)} className="block w-full rounded-lg border p-2 bg-background" />
        </label>
        {cancelError && <p role="alert" className="text-sm text-red-700">{cancelError}</p>}
        <div className="flex gap-3">
          <button disabled={busy || !cancelReason.trim()} className="rounded-lg bg-red-700 px-3 py-2 text-white disabled:opacity-50">{busy?"處理中…":"確認取消保留"}</button>
          <button type="button" disabled={busy} onClick={()=>setCancelling(null)} className="rounded-lg border px-3 py-2">返回</button>
        </div>
      </form>}
      {moving && <div className="rounded-xl border border-primary p-4 space-y-3">
        <h3 className="font-bold">替 {moving.name || `#${moving.userId}`} 換梯次</h3>
        <p className="text-sm">僅限同課程、同授課方式。確認成功後才釋放原名額；不退款、不重複發券。</p>
        <label className="block text-sm">新梯次
          <select value={target} onChange={e => setTarget(e.target.value)} disabled={busy} className="block w-full rounded-lg border p-2 bg-background">
            <option value="">請選擇梯次</option>
            {options.map(c => <option key={c.id} value={c.id}>{c.name} · {c.sessions[0] ? formatTaipeiDateTime(c.sessions[0].startsAt) : ""} · 剩 {c.remainingSeats} 位</option>)}
          </select>
        </label>
        {!busy && !options.length && <p className="text-sm">目前沒有符合條件且有名額的梯次。</p>}
        <label className="block text-sm">換班原因
          <textarea maxLength={500} value={reason} onChange={e => setReason(e.target.value)} disabled={busy} className="block w-full rounded-lg border p-2 bg-background" />
        </label>
        {moveError && <p role="alert" className="text-sm text-red-700">{moveError}</p>}
        <div className="flex gap-3">
          <button disabled={busy || !target || !reason.trim()} onClick={move} className="rounded-lg bg-primary px-3 py-2 text-white disabled:opacity-50">{busy ? "處理中…" : "確認換梯次"}</button>
          <button disabled={busy} onClick={() => setMoving(null)} className="rounded-lg border px-3 py-2">返回</button>
        </div>
      </div>}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-sm text-muted-foreground">
          已確認 <b className="text-foreground">{cohort.confirmedCount}</b> ・ 保留中 <b className="text-foreground">{cohort.heldCount}</b> ・ 剩餘 <b className="text-foreground">{cohort.remainingSeats}</b> / {cohort.capacity}
        </div>
        <div className="flex gap-2">
          <button onClick={load} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border text-xs font-medium hover:bg-muted"><RefreshCw className="w-3.5 h-3.5" />重新整理</button>
          <button onClick={exportCsv} disabled={downloading} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary text-white text-xs font-bold disabled:opacity-60">
            {downloading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}匯出 CSV
          </button>
        </div>
      </div>
      {err && <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700 flex justify-between">{err}<button onClick={load} className="font-bold underline">重試</button></div>}
      {!rows && !err && <div className="space-y-2">{[0, 1, 2].map((i) => <div key={i} className="h-10 rounded-lg bg-muted animate-pulse" />)}</div>}
      {rows && rows.length === 0 && (
        <div className="flex flex-col items-center gap-2 py-8 text-center text-sm text-muted-foreground">
          <Users className="w-8 h-8 opacity-40" />尚無報名紀錄
        </div>
      )}
      {rows && rows.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-xs text-muted-foreground">
              <tr>{["學員", "聯絡", "狀態", "付款", "金額", "報名時間", "操作"].map((h) => <th key={h} className="px-3 py-2 text-left font-bold whitespace-nowrap">{h}</th>)}</tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} data-testid={`roster-registration-${r.id}`} className="border-t border-border">
                  <td className="px-3 py-2 font-medium whitespace-nowrap">{r.name || `#${r.userId}`}</td>
                  <td className="px-3 py-2 text-xs text-muted-foreground">{r.email}<br />{r.phone}</td>
                  <td className="px-3 py-2"><span className={`text-[11px] font-bold px-2 py-0.5 rounded ${STATUS_STYLE[r.status] || "bg-muted"}`}>{r.status === "needs_review" ? "待安排／處理" : r.status}</span>{r.reviewReason && <p className="mt-1 text-xs">{r.reviewReason}</p>}</td>
                  <td className="px-3 py-2 text-xs">{r.paymentStatus}</td>
                  <td className="px-3 py-2">
                    <div className="whitespace-nowrap">{r.bundleId ? "合購訂單總額 " : ""}{formatTwd(r.amountTwd)}</div>
                    {r.bundleId && (
                      <p className="mt-1 min-w-40 max-w-xs break-all text-xs text-muted-foreground">合購訂單 {r.bundleId}：共用付款，非此梯次單獨費用，各列金額不可加總。</p>
                    )}
                  </td>
                  <td className="px-3 py-2 text-xs whitespace-nowrap">{formatTaipeiDateTime(r.createdAt)}</td>
                  <td className="px-3 py-2 text-xs min-w-40">
                    {r.status === "held" && r.paymentStatus === "pending" && <button disabled={busy} onClick={()=>{setMoving(null);setCancelling(r);setCancelReason("");setCancelError("");}} className="rounded-lg border border-red-200 px-3 py-2 font-bold text-red-700">取消保留</button>}
                    {r.holdCancellation && <p className="mt-2">已取消保留：{r.holdCancellation.reason}<br />{formatTaipeiDateTime(r.holdCancellation.at)}・管理員 #{r.holdCancellation.actorId}</p>}
                    {r.paymentStatus === "paid" && ((r.status === "confirmed" && !r.needsReview) ||
                      (cohort.status === "cancelled" && r.status === "needs_review" && r.needsReview &&
                        r.reviewReason === "班次已取消，款項需人工處理；尚未退款")) &&
                      <button disabled={busy} onClick={() => void beginMove(r)} className="rounded-lg border px-3 py-2 font-bold">換梯次</button>}
                    {!!r.transfers?.length && <details className="mt-2"><summary className="cursor-pointer">換班紀錄（{r.transfers.length}）</summary>
                      {r.transfers.map((t, i) => <p key={i} className="mt-2">{formatTaipeiDateTime(t.at)}：{t.fromName} → {t.toName}<br />原因：{t.reason}（管理員 #{t.actorId}）</p>)}
                    </details>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
