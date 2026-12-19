import React from "react";
import type { AdminVoucherBookingInput, VoucherBookingResult } from "@workspace/api-client-react";
import { type Cohort, formatTaipeiDateTime } from "@/lib/cohorts";
import { type CourseSeat, voucherApi } from "./seat-entitlements";

export type BookingVoucher = CourseSeat & { name: string | null; email: string | null };

/** Inline confirmation, scoped to the selected voucher and its actual owner. */
export function AdminVoucherBooking({ voucher, onBooked, onCancel }: {
  voucher: BookingVoucher; onBooked: () => void; onCancel: () => void;
}) {
  const [cohorts, setCohorts] = React.useState<Cohort[] | null>(null);
  const [cohortId, setCohortId] = React.useState("");
  const [reason, setReason] = React.useState("");
  const [loadingError, setLoadingError] = React.useState("");
  const [error, setError] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const sending = React.useRef(false);
  const heading = React.useRef<HTMLHeadingElement>(null);
  const load = React.useCallback(async () => {
    setLoadingError(""); setCohorts(null); setCohortId("");
    try {
      const data = await voucherApi<{ cohorts: Cohort[] }>("/api/admin/cohorts", { cache: "no-store" });
      setCohorts(data.cohorts.filter(c => c.courseId === voucher.courseId && c.deliveryMode === "physical"));
    } catch (e) { setLoadingError(e instanceof Error ? e.message : "讀取梯次失敗"); }
  }, [voucher.courseId]);
  React.useEffect(() => { heading.current?.focus(); void load(); }, [load]);
  const now = Date.now();
  const available = (cohorts ?? []).filter(c => c.status === "open" && c.remainingSeats > 0 &&
    Date.parse(c.signupDeadline) > now && c.sessions.length > 0 &&
    c.sessions.every(s => Date.parse(s.startsAt) > now && Date.parse(s.endsAt) > Date.parse(s.startsAt)));
  const selected = available.find(c => String(c.id) === cohortId);

  async function book() {
    if (!selected || !reason.trim() || sending.current) return;
    sending.current = true; setBusy(true); setError("");
    try {
      const body: AdminVoucherBookingInput = { cohortId: selected.id, reason: reason.trim() };
      await voucherApi<VoucherBookingResult>(`/api/admin/course-vouchers/${encodeURIComponent(voucher.id)}/redeem`, {
        method: "POST", body: JSON.stringify(body),
      });
      onBooked();
    } catch (e) {
      setError(e instanceof Error ? e.message : "代選失敗");
      // Capacity/status may have changed since the form opened. Never auto-retry.
      await load();
    } finally { sending.current = false; setBusy(false); }
  }

  const inputClass = "w-full rounded-lg border border-border bg-background p-2 focus-visible:ring-2 focus-visible:ring-primary";
  return <form className="rounded-xl border border-primary/30 p-4 space-y-3" aria-labelledby="admin-voucher-booking-title"
    data-testid="form-admin-voucher-booking" onSubmit={e => { e.preventDefault(); void book(); }}>
    <h3 id="admin-voucher-booking-title" ref={heading} tabIndex={-1} className="font-bold focus-visible:outline focus-visible:outline-primary">替學員選實體課</h3>
    <p className="text-sm break-words">{voucher.name || "學員"}・{voucher.email}・{voucher.courseTitle}</p>
    <p className="text-sm text-muted-foreground">確認後使用這張選課券並佔用一個名額，不另外收款。仍須符合券的課程、效期、兌換開關與梯次資格。</p>
    {cohorts === null && !loadingError && <p role="status" className="text-sm">讀取實體梯次中…</p>}
    {loadingError && <div role="alert" className="text-sm text-red-700">{loadingError}
      <button type="button" onClick={() => void load()} disabled={busy} className="ml-3 underline focus-visible:ring-2 focus-visible:ring-primary">重新讀取</button>
    </div>}
    <label className="block text-sm space-y-1"><span>實體課梯次</span>
      <select required value={cohortId} disabled={busy || !available.length} onChange={e => { setCohortId(e.target.value); setError(""); }}
        className={inputClass} data-testid="select-admin-voucher-cohort">
        <option value="">請選擇實體梯次</option>
        {available.map(c => <option key={c.id} value={c.id}>{c.name}・{formatTaipeiDateTime(c.sessions[0].startsAt)}・剩 {c.remainingSeats} 位</option>)}
      </select>
    </label>
    {cohorts && !available.length && <p className="text-sm" role="status">目前沒有開放報名且有名額的同課程實體梯次。</p>}
    {selected && <div className="rounded-lg bg-muted p-3 text-sm space-y-1" data-testid="admin-voucher-cohort-summary">
      <p className="font-bold">{selected.name}</p>
      <p>地點：{selected.location}</p>
      {selected.sessions.map((s, index) => <p key={index}>{formatTaipeiDateTime(s.startsAt)} ～ {formatTaipeiDateTime(s.endsAt)}（台北時間）</p>)}
      <p>確認後將使用 1 張選課券、扣除 1 個名額。</p>
    </div>}
    <label className="block text-sm space-y-1"><span>代選原因（留存管理員紀錄）</span>
      <textarea required maxLength={500} value={reason} disabled={busy} onChange={e => setReason(e.target.value)}
        className={inputClass} data-testid="input-admin-voucher-booking-reason" />
    </label>
    {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    <div className="flex flex-wrap gap-2">
      <button type="submit" disabled={busy || !selected || !reason.trim()} data-testid="button-confirm-admin-voucher-booking"
        className="rounded-lg bg-primary px-3 py-2 text-white disabled:opacity-50 focus-visible:ring-2 focus-visible:ring-ring">{busy ? "代選中…" : "確認使用選課券報名"}</button>
      <button type="button" disabled={busy} onClick={onCancel} className="rounded-lg border px-3 py-2 focus-visible:ring-2 focus-visible:ring-ring">取消</button>
    </div>
  </form>;
}
