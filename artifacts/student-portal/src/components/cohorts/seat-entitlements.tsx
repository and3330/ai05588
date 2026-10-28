import React from "react";
import { Ticket, MapPin, RefreshCw, CheckCircle2 } from "lucide-react";
import { type Cohort, ApiError, apiJson, formatSession, formatTaipeiDateTime } from "@/lib/cohorts";

export interface CourseSeat {
  id: number; bundleId: string | number; courseSlug: string; courseTitle: string;
  deliveryMode: "physical" | "live"; status: "available" | "redeemed"; registrationId: string | null; createdAt: string;
}
const MODE: Record<"physical" | "live", string> = { physical: "實體課", live: "直播課" };

/** Paid package entitlements: pick a matching open cohort, never charged again. */
export function SeatEntitlements({ onRedeemed }: { onRedeemed: () => void }) {
  const [seats, setSeats] = React.useState<CourseSeat[] | null>(null);
  const [err, setErr] = React.useState<string | null>(null);
  const load = React.useCallback(() => {
    setErr(null); setSeats(null);
    apiJson<{ seats: CourseSeat[] }>("/api/course-seats/me").then((d) => setSeats(d.seats || [])).catch((e: Error) => setErr(e.message));
  }, []);
  React.useEffect(load, [load]);
  const available = (seats || []).filter((s) => s.status === "available");
  if (seats && available.length === 0 && !err) return null;
  return (
    <section className="space-y-3" aria-labelledby="seats-h">
      <h2 id="seats-h" className="font-bold text-lg flex items-center gap-2"><Ticket className="w-5 h-5 text-primary" />待選日期的課程</h2>
      <p className="text-xs text-muted-foreground">以下為已付款套裝內含的上課資格。選擇日期不會再次收費；選定並送出前尚未保留座位。</p>
      {err && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 flex justify-between gap-2">{err}<button onClick={load} data-testid="button-retry-seats" className="font-bold underline inline-flex items-center gap-1"><RefreshCw className="w-3.5 h-3.5" />重試</button></div>}
      {!seats && !err && <div className="h-28 rounded-2xl bg-muted animate-pulse" />}
      {available.map((s) => <SeatCard key={s.id} seat={s} onDone={() => { load(); onRedeemed(); }} />)}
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
  const load = React.useCallback(() => {
    setErr(null); setCohorts(null);
    apiJson<{ cohorts: Cohort[] }>(`/api/cohorts?courseSlug=${encodeURIComponent(seat.courseSlug)}`)
      .then((d) => setCohorts((d.cohorts || []).filter((c) => c.status === "open" && c.courseSlug === seat.courseSlug && (c.deliveryMode ?? "physical") === seat.deliveryMode)))
      .catch((e: Error) => setErr(e.message));
  }, [seat.courseSlug, seat.deliveryMode]);
  React.useEffect(load, [load]);

  const redeem = async () => {
    if (picked == null || busy) return;
    setBusy(true); setActionErr(null);
    try {
      await apiJson<{ registrationId: string }>(`/api/course-seats/${seat.id}/redeem`, { method: "POST", body: JSON.stringify({ cohortId: picked }) });
      setDone(true); onDone();
    } catch (e) {
      setActionErr(e instanceof ApiError && e.status === 409 ? "此梯次剛額滿或資格已使用，已重新載入，請改選其他梯次。" : (e as Error).message);
      setPicked(null); load();
    } finally { setBusy(false); }
  };

  return (
    <div data-testid={`card-seat-${seat.id}`} className="rounded-2xl border border-primary/30 bg-primary/5 p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div><p className="text-xs text-muted-foreground">購買於 {formatTaipeiDateTime(seat.createdAt)}</p><h3 className="font-bold text-lg">{seat.courseTitle}・{MODE[seat.deliveryMode]}</h3></div>
        <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-amber-100 text-amber-800">尚未選日期</span>
      </div>
      {done && <p role="status" className="mt-3 flex items-center gap-1.5 text-sm font-bold text-emerald-700"><CheckCircle2 className="w-4 h-4" />已保留座位，請在「我的報名」查看。</p>}
      {err && <p role="alert" className="mt-3 text-sm text-red-700">{err} <button onClick={load} className="font-bold underline">重試</button></p>}
      {!cohorts && !err && <div className="mt-3 h-14 rounded-xl bg-muted animate-pulse" />}
      {cohorts && cohorts.length === 0 && <p data-testid={`text-seat-no-cohorts-${seat.id}`} className="mt-3 text-sm text-muted-foreground">目前沒有開放的{MODE[seat.deliveryMode]}梯次。新梯次公布後會顯示在這裡，資格會保留。</p>}
      {cohorts && cohorts.length > 0 && (
        <div className="mt-3 grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label="選擇梯次">
          {cohorts.map((k) => {
            const blocked = k.remainingSeats <= 0 || Date.parse(k.signupDeadline) < Date.now();
            const on = picked === k.id;
            return (
              <button key={k.id} type="button" role="radio" aria-checked={on} disabled={blocked} onClick={() => setPicked(k.id)} data-testid={`button-seat-cohort-${seat.id}-${k.id}`}
                className={`rounded-xl border p-3 text-left transition disabled:opacity-50 ${on ? "border-primary bg-background ring-2 ring-primary/30" : "border-border bg-background"}`}>
                <b className="block">{k.name}</b>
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
        <button onClick={() => void redeem()} disabled={picked == null || busy} data-testid={`button-redeem-seat-${seat.id}`}
          className="mt-3 rounded-lg bg-primary px-4 py-2 text-sm font-bold text-white disabled:opacity-50">{busy ? "保留中..." : "確認此日期（免費）"}</button>
      )}
    </div>
  );
}
