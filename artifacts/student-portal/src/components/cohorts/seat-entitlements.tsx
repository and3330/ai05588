import React from "react";
import { Ticket, MapPin, RefreshCw, CheckCircle2, History, CalendarClock } from "lucide-react";
import { type Cohort, ApiError, apiJson, formatSession, formatTaipeiDate, formatTaipeiDateTime } from "@/lib/cohorts";

/** One row of the existing seat ledger (選課券). Same record whether purchased or admin-issued. */
export interface CourseSeat {
  id: string;
  bundleId: string | number | null;
  courseId?: number;
  courseSlug: string;
  courseTitle: string;
  deliveryMode: "physical" | "live" | "any";
  expiresAt: string | null;
  createdAt: string;
  source?: "purchase" | "admin" | "upsell";
  status: "available" | "redeemed" | "expired" | "revoked";
  registrationId: string | null;
}

export const SEAT_MODE: Record<CourseSeat["deliveryMode"], string> = { physical: "實體課", live: "直播課", any: "通用（實體／直播）" };
export const SEAT_STATUS: Record<CourseSeat["status"], { label: string; cls: string }> = {
  available: { label: "可使用", cls: "bg-emerald-100 text-emerald-800" },
  redeemed: { label: "已使用", cls: "bg-slate-200 text-slate-700" },
  expired: { label: "已過期", cls: "bg-red-100 text-red-700" },
  revoked: { label: "已收回", cls: "bg-red-100 text-red-700" },
};
export const LEGACY_EXPIRY_TEXT = "原有名額依原權益保留";

/** Taipei-time expiry text; legacy null expiry is never given an invented year. */
export function seatExpiryText(seat: Pick<CourseSeat, "expiresAt">): string {
  return seat.expiresAt ? `${formatTaipeiDate(seat.expiresAt)} 前有效（台北時間）` : LEGACY_EXPIRY_TEXT;
}

/** Thin alias so voucher calls share one client. */
export function voucherApi<T>(url: string, init?: RequestInit): Promise<T> {
  return apiJson<T>(url, init);
}

function effectiveStatus(s: CourseSeat): CourseSeat["status"] {
  if (s.status === "available" && s.expiresAt && Date.parse(s.expiresAt) < Date.now()) return "expired";
  return s.status;
}

/** 我的選課券: available vouchers to redeem (no payment) plus used/expired history. */
export function SeatEntitlements({ onRedeemed }: { onRedeemed: () => void }) {
  const [seats, setSeats] = React.useState<CourseSeat[] | null>(null);
  const [err, setErr] = React.useState<string | null>(null);
  const load = React.useCallback(() => {
    setErr(null); setSeats(null);
    voucherApi<{ seats: CourseSeat[] }>("/api/course-seats/me").then((d) => setSeats(d.seats || [])).catch((e: Error) => setErr(e.message));
  }, []);
  React.useEffect(load, [load]);
  const available = (seats || []).filter((s) => effectiveStatus(s) === "available");
  const history = (seats || []).filter((s) => effectiveStatus(s) !== "available");
  if (seats && seats.length === 0 && !err) return null;
  return (
    <section className="space-y-3" aria-labelledby="seats-h" data-testid="section-course-vouchers">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="seats-h" className="font-bold text-lg flex items-center gap-2"><Ticket className="w-5 h-5 text-primary" />我的選課券</h2>
        {seats && <span className="text-xs text-muted-foreground" data-testid="text-voucher-count">可使用 {available.length} 張・歷史 {history.length} 張</span>}
      </div>
      <p className="text-xs text-muted-foreground">每張選課券可免費兌換一個對應授課方式的梯次，不需再付款。送出選擇前尚未保留座位；時間皆為台北時間。</p>
      {err && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 flex justify-between gap-2">{err}<button type="button" onClick={load} data-testid="button-retry-seats" className="font-bold underline inline-flex items-center gap-1"><RefreshCw className="w-3.5 h-3.5" />重試</button></div>}
      {!seats && !err && <div className="h-28 rounded-2xl bg-muted animate-pulse" />}
      {seats && available.length === 0 && (
        <p className="rounded-2xl border border-dashed border-border p-5 text-sm text-muted-foreground" data-testid="text-no-available-vouchers">目前沒有可使用的選課券。</p>
      )}
      {available.map((s) => <SeatCard key={s.id} seat={s} onDone={() => { load(); onRedeemed(); }} />)}
      {history.length > 0 && (
        <details className="rounded-2xl border border-border bg-card" data-testid="details-voucher-history">
          <summary className="cursor-pointer px-4 py-3 text-sm font-bold flex items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-2xl">
            <History className="w-4 h-4 text-muted-foreground" />已使用／已過期／已收回（{history.length}）
          </summary>
          <ul className="divide-y divide-border border-t border-border">
            {history.map((s) => {
              const st = SEAT_STATUS[effectiveStatus(s)];
              return (
                <li key={s.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5 text-sm" data-testid={`row-voucher-history-${s.id}`}>
                  <span className={`text-[11px] font-bold px-2 py-0.5 rounded ${st.cls}`}>{st.label}</span>
                  <span className="font-medium">{s.courseTitle}・{SEAT_MODE[s.deliveryMode]}</span>
                  <span className="text-xs text-muted-foreground">{s.source === "admin" ? "客服補發" : s.source === "upsell" ? "跨課程加購贈券" : "購買取得"} {formatTaipeiDate(s.createdAt)}</span>
                  <span className="text-xs text-muted-foreground ml-auto">{seatExpiryText(s)}</span>
                </li>
              );
            })}
          </ul>
        </details>
      )}
    </section>
  );
}

function SeatCard({ seat, onDone }: { seat: CourseSeat; onDone: () => void }) {
  const [cohorts, setCohorts] = React.useState<Cohort[] | null>(null);
  const [err, setErr] = React.useState<string | null>(null);
  const [picked, setPicked] = React.useState<number | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [actionErr, setActionErr] = React.useState<string | null>(null);
  const [done, setDone] = React.useState(false);
  const inFlight = React.useRef(false);
  const radioRefs = React.useRef<Record<number, HTMLButtonElement | null>>({});
  const groupId = `seat-${seat.id}`;
  const load = React.useCallback(() => {
    setErr(null); setCohorts(null);
    apiJson<{ cohorts: Cohort[] }>(`/api/cohorts?courseSlug=${encodeURIComponent(seat.courseSlug)}`)
      .then((d) => setCohorts((d.cohorts || []).filter((c) => c.status === "open" && c.courseSlug === seat.courseSlug && (seat.deliveryMode === "any" || (c.deliveryMode ?? "physical") === seat.deliveryMode))))
      .catch((e: Error) => setErr(e.message));
  }, [seat.courseSlug, seat.deliveryMode]);
  React.useEffect(load, [load]);

  const isBlocked = (k: Cohort) => k.remainingSeats <= 0 || Date.parse(k.signupDeadline) < Date.now();
  const selectable = (cohorts || []).filter((k) => !isBlocked(k));
  const focusId = picked ?? selectable[0]?.id ?? null;

  const onRadioKey = (e: React.KeyboardEvent, id: number) => {
    const keys = ["ArrowRight", "ArrowDown", "ArrowLeft", "ArrowUp", " ", "Enter"];
    if (!keys.includes(e.key)) return;
    e.preventDefault();
    if (e.key === " " || e.key === "Enter") { setPicked(id); return; }
    const idx = selectable.findIndex((k) => k.id === id);
    const step = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : -1;
    const next = selectable[(idx + step + selectable.length) % selectable.length];
    if (next) { setPicked(next.id); radioRefs.current[next.id]?.focus(); }
  };

  const redeem = async () => {
    if (picked == null || busy || inFlight.current) return;
    inFlight.current = true; setBusy(true); setActionErr(null);
    try {
      await voucherApi<{ registrationId: string }>(`/api/course-seats/${encodeURIComponent(seat.id)}/redeem`, { method: "POST", body: JSON.stringify({ cohortId: picked }) });
      setDone(true); onDone();
    } catch (e) {
      setActionErr(e instanceof ApiError && e.status === 409 ? "此梯次剛額滿，或選課券已使用／已過期。已重新載入，請改選其他梯次。" : (e as Error).message);
      setPicked(null); load();
    } finally { inFlight.current = false; setBusy(false); }
  };

  return (
    <div data-testid={`card-seat-${seat.id}`} className="rounded-2xl border border-primary/30 bg-primary/5 p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-xs text-muted-foreground">{seat.source === "admin" ? "客服補發" : seat.source === "upsell" ? "跨課程加購贈券" : "購買取得"}於 {formatTaipeiDateTime(seat.createdAt)}</p>
          <h3 className="font-bold text-lg">{seat.courseTitle}・{SEAT_MODE[seat.deliveryMode]}選課券</h3>
          {seat.deliveryMode === "any" && <p className="mt-1 text-xs text-muted-foreground">限本課程，實體或直播擇一兌換一次；確認後不會再取得另一張券。</p>}
          <p className={`mt-0.5 text-xs flex items-center gap-1 ${seat.expiresAt ? "text-foreground" : "text-muted-foreground"}`} data-testid={`text-seat-expiry-${seat.id}`}>
            <CalendarClock className="w-3.5 h-3.5" />{seatExpiryText(seat)}
          </p>
        </div>
        <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-amber-100 text-amber-800">尚未選日期</span>
      </div>
      {done && <p role="status" className="mt-3 flex items-center gap-1.5 text-sm font-bold text-emerald-700"><CheckCircle2 className="w-4 h-4" />已保留座位，請在「我的報名」查看。</p>}
      {err && <p role="alert" className="mt-3 text-sm text-red-700">{err} <button type="button" onClick={load} className="font-bold underline">重試</button></p>}
      {!cohorts && !err && <div className="mt-3 h-14 rounded-xl bg-muted animate-pulse" />}
      {cohorts && cohorts.length === 0 && <p data-testid={`text-seat-no-cohorts-${seat.id}`} className="mt-3 text-sm text-muted-foreground">目前沒有開放的{SEAT_MODE[seat.deliveryMode]}梯次。新梯次公布後會顯示在這裡，選課券會保留。</p>}
      {cohorts && cohorts.length > 0 && (
        <div className="mt-3 grid gap-2 sm:grid-cols-2" role="radiogroup" aria-labelledby={`${groupId}-label`}>
          <span id={`${groupId}-label`} className="sr-only">選擇 {seat.courseTitle} 梯次（方向鍵切換）</span>
          {cohorts.map((k) => {
            const blocked = isBlocked(k);
            const on = picked === k.id;
            return (
              <button key={k.id} ref={(el) => { radioRefs.current[k.id] = el; }} type="button" role="radio" aria-checked={on} aria-disabled={blocked} disabled={blocked}
                tabIndex={!blocked && focusId === k.id ? 0 : -1} onKeyDown={(e) => onRadioKey(e, k.id)}
                onClick={() => setPicked(k.id)} data-testid={`button-seat-cohort-${seat.id}-${k.id}`}
                className={`rounded-xl border p-3 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 ${on ? "border-primary bg-background ring-2 ring-primary/30" : "border-border bg-background"}`}>
                <span className="flex items-center justify-between gap-2"><b>{k.name}</b><span aria-hidden className={`h-3.5 w-3.5 shrink-0 rounded-full border-2 ${on ? "border-primary bg-primary" : "border-muted-foreground/40"}`} /></span>
                <span className="block text-xs font-bold text-primary">{SEAT_MODE[k.deliveryMode ?? "physical"]}</span>
                <span className="text-xs text-muted-foreground flex items-center gap-1"><MapPin className="w-3 h-3" />{k.location}</span>
                {k.sessions.map((s, i) => <span key={i} className="block text-xs tabular-nums">{formatSession(s)}</span>)}
                <span className="block text-xs text-muted-foreground">{k.remainingSeats <= 0 ? "已額滿" : blocked ? "已截止" : `剩餘 ${k.remainingSeats} 位・不另收費`}</span>
              </button>
            );
          })}
        </div>
      )}
      {actionErr && <p role="alert" className="mt-3 rounded-lg bg-red-50 p-2 text-sm text-red-700">{actionErr}</p>}
      {cohorts && cohorts.length > 0 && (
        <button type="button" onClick={() => void redeem()} disabled={picked == null || busy} data-testid={`button-redeem-seat-${seat.id}`}
          className="mt-3 rounded-lg bg-primary px-4 py-2 text-sm font-bold text-white disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2">{busy ? "保留中..." : "使用選課券確認此日期（免費）"}</button>
      )}
    </div>
  );
}
