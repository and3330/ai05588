import React from "react";
import { Link } from "wouter";
import { SeatEntitlements } from "@/components/cohorts/seat-entitlements";
import { CourseAccessRights, MONTHLY_LIVE_HREF } from "@/components/cohorts/course-access-rights";
import { CalendarDays, MapPin, Clock, CheckCircle2, AlertTriangle, XCircle, Hourglass, ArrowRight, RefreshCw, ChevronDown, Video } from "lucide-react";
import { cohortReplayHref, fetchMyReplayCohorts } from "@/lib/cohort-replays";
import { type RegionId, REGION_LABEL, REGION_ORDER, regionOf } from "@/lib/cohort-regions";
import {
  type BookingState, type Cohort, type MyRegistration, apiJson, classifyBooking, formatSession,
  formatTaipeiDateTime, formatTwd, physicalClassHref, physicalClassStatusHref,
} from "@/lib/cohorts";

interface OwnedCourse { id: number; slug: string; title: string; enrolled: boolean; canBookAsAlumni?: boolean }

const STATE_META: Record<BookingState, { label: string; cls: string; icon: React.ElementType; hint: (r: MyRegistration) => string }> = {
  confirmed: { label: "報名成功", cls: "bg-emerald-100 text-emerald-700", icon: CheckCircle2, hint: () => "付款已確認，期待現場見。" },
  pending: { label: "待付款（尚未完成）", cls: "bg-amber-100 text-amber-700", icon: Hourglass, hint: (r) => `名額暫時保留至 ${formatTaipeiDateTime(r.expiresAt)}，逾時未付款將自動釋出。` },
  expired: { label: "保留已逾期", cls: "bg-muted text-muted-foreground", icon: Clock, hint: () => "付款期限已過，名額已釋出。如仍有名額可重新報名。" },
  review: { label: "付款待人工確認", cls: "bg-sky-100 text-sky-700", icon: AlertTriangle, hint: () => "我們收到的付款晚於保留期限，客服將人工確認名額並與你聯繫，目前尚未視為報名成功。" },
  cancelled: { label: "已取消", cls: "bg-red-100 text-red-700", icon: XCircle, hint: () => "此報名已取消。如有退款問題請聯繫客服。" },
};

export default function MyCohorts() {
  const focusSlug = React.useMemo(() => new URLSearchParams(window.location.search).get("courseSlug") || "", []);
  const [regs, setRegs] = React.useState<MyRegistration[] | null>(null);
  const [regErr, setRegErr] = React.useState<string | null>(null);
  const [owned, setOwned] = React.useState<OwnedCourse[] | null>(null);
  const [ownedErr, setOwnedErr] = React.useState<string | null>(null);
  // How many class recordings each of my cohorts has; only the link below depends on it.
  const [replayCounts, setReplayCounts] = React.useState<Record<number, number>>({});
  React.useEffect(() => {
    fetchMyReplayCohorts()
      .then((list) => setReplayCounts(Object.fromEntries(list.map((c) => [c.cohortId, c.replays.length]))))
      .catch(() => undefined);
  }, []);

  const loadRegs = React.useCallback(() => {
    setRegErr(null); setRegs(null);
    apiJson<{ registrations: MyRegistration[] }>("/api/cohort-registrations/me")
      .then((d) => setRegs(d.registrations || []))
      .catch((e: Error) => setRegErr(e.message));
  }, []);
  const loadOwned = React.useCallback(() => {
    setOwnedErr(null); setOwned(null);
    apiJson<OwnedCourse[] | { courses: OwnedCourse[] }>("/api/courses").then((d) => {
      // Use the API's per-course enrollment, never account-wide tier or the
      // originating plan's add-on flag. Checkout rechecks eligibility and price.
      const all = Array.isArray(d) ? d : d.courses;
      const hasCourse = all.some((c) => c.enrolled === true);
      const list = all.map((c) => ({
        ...c, canBookAsAlumni: c.enrolled === true || (c.slug === "ai-staff-gorkbot" && hasCourse),
      })).filter((c) => c.canBookAsAlumni);
      list.sort((a, b) => (a.slug === focusSlug ? -1 : b.slug === focusSlug ? 1 : 0));
      setOwned(list);
    }).catch((e: Error) => setOwnedErr(e.message));
  }, [focusSlug]);
  React.useEffect(() => { loadRegs(); }, [loadRegs]);
  React.useEffect(() => {
    loadOwned();
    window.addEventListener("focus", loadOwned);
    return () => window.removeEventListener("focus", loadOwned);
  }, [loadOwned]);

  return (
    <div className="space-y-10">
      <div>
        <h1 className="text-2xl sm:text-3xl font-display font-bold flex items-center gap-2"><CalendarDays className="w-7 h-7 text-primary" />選課與報名</h1>
        <p className="text-sm text-muted-foreground mt-1">已購買的線上課程不會重複收費，加報梯次只需支付該梯次費用。請確認授課方式，時間皆為台北時間。</p>
      </div>

      <SeatEntitlements onRedeemed={loadRegs} />

      <CourseAccessRights />

      <section className="space-y-3">
        <h2 className="font-bold text-lg">我的報名</h2>
        {regErr && <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 flex justify-between">{regErr}<button onClick={loadRegs} className="font-bold underline inline-flex items-center gap-1"><RefreshCw className="w-3.5 h-3.5" />重試</button></div>}
        {!regs && !regErr && <div className="space-y-3">{[0, 1].map((i) => <div key={i} className="h-32 rounded-2xl bg-muted animate-pulse" />)}</div>}
        {regs && regs.length === 0 && (
          <div className="rounded-2xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">還沒有報名任何梯次，可以從下方選擇。</div>
        )}
        {regs && regs.map((r) => {
          const state = classifyBooking(r);
          const meta = STATE_META[state];
          const Icon = meta.icon;
          return (
            <div key={r.id} data-testid={`registration-${r.id}`} className="rounded-2xl border border-border bg-card p-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-xs text-muted-foreground">{r.courseTitle}</p>
                  <h3 className="font-bold text-lg">{r.cohortName}</h3>
                </div>
                <span className={`inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-full ${meta.cls}`}><Icon className="w-3.5 h-3.5" />{meta.label}</span>
              </div>
              <div className="mt-3 grid gap-1 text-sm">
                <p className="flex items-center gap-1.5 text-muted-foreground"><MapPin className="w-3.5 h-3.5" />{r.deliveryMode === "live" ? "直播課 · 平台：" : "實體課 · 地點："}{r.location}</p>
                {r.sessions.map((s, i) => <p key={i} className="text-xs tabular-nums">第 {i + 1} 天　{formatSession(s)}</p>)}
                <p className="text-xs text-muted-foreground">{r.bundleId ? "合購訂單總額" : "梯次費用"} {formatTwd(r.amountTwd)} ・ 報名於 {formatTaipeiDateTime(r.createdAt)}</p>
                {r.bundleId && (
                  <p className="text-xs text-muted-foreground break-all">合購訂單 {r.bundleId}：同一訂單的報名共用一筆付款，非此梯次單獨費用，請勿將各列金額加總。</p>
                )}
              </div>
              <p className="mt-3 text-xs rounded-lg bg-muted/50 px-3 py-2">{meta.hint(r)}</p>
              {r.notes && <p className="mt-2 text-xs text-muted-foreground whitespace-pre-line">{r.notes}</p>}
              {state === "confirmed" && replayCounts[r.cohortId] > 0 && (
                <Link href={cohortReplayHref(r.cohortId)} data-testid={`link-cohort-replays-${r.cohortId}`} className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-bold text-white hover:bg-primary/90">
                  <Video className="w-4 h-4" />看課堂重播（{replayCounts[r.cohortId]} 支）
                </Link>
              )}
              {state === "pending" && (
                <a href={physicalClassStatusHref(r.id, r.bundleId)} className="mt-3 inline-flex items-center gap-1 text-sm font-bold text-primary hover:underline">前往完成付款{r.bundleId ? "（合購訂單）" : ""} <ArrowRight className="w-4 h-4" /></a>
              )}
            </div>
          );
        })}
      </section>

      <section className="space-y-4">
        <h2 className="font-bold text-lg">可加報的梯次</h2>
        <p className="text-xs text-muted-foreground">以下舊生價適用於已擁有該門線上課權限的學員，實際資格與金額以結帳時系統確認為準。</p>
        {ownedErr && <div role="alert" data-testid="error-cohort-course-access" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{ownedErr} <button onClick={loadOwned} data-testid="button-retry-cohort-course-access" className="font-bold underline">重試</button></div>}
        {!owned && !ownedErr && <div className="h-24 rounded-2xl bg-muted animate-pulse" />}
        {owned && owned.length === 0 && (
          <div className="rounded-2xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
            需先購買線上課程才能使用學員加報。<Link href="/my-courses" className="ml-1 font-bold text-primary">前往課程</Link>
          </div>
        )}
        {owned?.map((c) => <CourseCohorts key={c.id} course={c} highlight={c.slug === focusSlug} />)}
      </section>
    </div>
  );
}

function CourseCohorts({ course, highlight }: { course: OwnedCourse; highlight: boolean }) {
  if (course.slug === "ai-staff-gorkbot") return <StaffPackageCard highlight={highlight} />;
  return <RegularCourseCohorts course={course} highlight={highlight} />;
}

// AI 超級主理人 is sold only as a package; route learners to the sales registration
// (alumni price applied after login) instead of the per-cohort alumni checkout.
function StaffPackageCard({ highlight }: { highlight: boolean }) {
  return (
    <div data-testid="card-staff-package" className={`rounded-2xl border p-5 ${highlight ? "border-primary/40 bg-primary/5" : "border-border bg-card"}`}>
      <h3 className="font-bold">AI 超級主理人</h3>
      <p className="mt-1 text-sm text-muted-foreground">以套裝方案報名：AI 超級主理人與 AI創業家錄播課程一年 + 一堂實體或直播課（不含每月直播課與 AI商業影音實戰班）。你已是 AI大學學員，登入後自動套用學員價；可現在選日期或付款後再選。已購買套裝者請在上方「我的選課券」直接選日期，不需再付款。</p>
      <a data-testid="link-staff-package-register" href="/physical-classes/checkout" className="mt-3 inline-flex items-center gap-1 rounded-lg bg-primary px-4 py-2 text-sm font-bold text-white hover:bg-primary/90">查看套裝方案 <ArrowRight className="w-4 h-4" /></a>
      <p className="mt-3 text-xs text-muted-foreground">已是學員也可單獨加購每月直播課年度方案（一次付清 12 個月，不自動續約）。 <a data-testid="link-monthly-live-offer" href={MONTHLY_LIVE_HREF} className="font-bold text-primary underline">查看每月直播年度方案</a></p>
    </div>
  );
}

function RegularCourseCohorts({ course, highlight }: { course: OwnedCourse; highlight: boolean }) {
  const [cohorts, setCohorts] = React.useState<Cohort[] | null>(null);
  const [err, setErr] = React.useState<string | null>(null);
  const load = React.useCallback(() => {
    setErr(null); setCohorts(null);
    apiJson<{ cohorts: Cohort[] }>(`/api/cohorts?courseSlug=${encodeURIComponent(course.slug)}`)
      .then((d) => setCohorts((d.cohorts || []).filter((x) => x.status === "open" && x.courseId === course.id && x.courseSlug === course.slug && (course.enrolled === true || course.canBookAsAlumni === true))))
      .catch((e: Error) => setErr(e.message));
  }, [course.id, course.slug, course.enrolled, course.canBookAsAlumni]);
  React.useEffect(load, [load]);
  const [region, setRegion] = React.useState<RegionId | "all">("all");
  // Ones that can still be booked first, each part in date order.
  const bookableFirst = React.useMemo(() => {
    const now = Date.now();
    const start = (k: Cohort) => Date.parse(k.sessions[0]?.startsAt ?? "") || Number.POSITIVE_INFINITY;
    const shut = (k: Cohort) => (k.remainingSeats <= 0 || Date.parse(k.signupDeadline) < now ? 1 : 0);
    return [...(cohorts ?? [])].sort((a, b) => shut(a) - shut(b) || start(a) - start(b));
  }, [cohorts]);
  const regionsPresent = REGION_ORDER.filter((id) => bookableFirst.some((k) => regionOf(k) === id));
  const shown = bookableFirst.filter((k) => region === "all" || regionOf(k) === region);

  return (
    <div className={`rounded-2xl border p-5 ${highlight ? "border-primary/40 bg-primary/5" : "border-border bg-card"}`}>
      <h3 className="font-bold">{course.title}</h3>
      {err && <p className="mt-2 text-sm text-red-700">{err} <button onClick={load} className="font-bold underline">重試</button></p>}
      {!cohorts && !err && <div className="mt-3 h-14 rounded-xl bg-muted animate-pulse" />}
      {cohorts && cohorts.length === 0 && <p className="mt-2 text-sm text-muted-foreground">目前沒有開放報名的梯次，新梯次公布後會顯示在這裡。</p>}
      {regionsPresent.length > 1 && (
        <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="上課地區" data-testid={`cohort-region-filter-${course.slug}`}>
          {(["all", ...regionsPresent] as const).map((id) => (
            <button key={id} type="button" onClick={() => setRegion(id)} aria-pressed={region === id}
              className={`rounded-full border px-3 py-1.5 text-xs font-bold transition-colors ${region === id ? "border-primary bg-primary text-white" : "border-border text-muted-foreground hover:bg-muted"}`}>
              {id === "all" ? "全部" : REGION_LABEL[id]}
              <span className="ml-1 opacity-70">{id === "all" ? bookableFirst.length : bookableFirst.filter((k) => regionOf(k) === id).length}</span>
            </button>
          ))}
        </div>
      )}
      <div className="mt-3 space-y-2">
        {shown.map((k) => {
          const full = k.remainingSeats <= 0;
          const closed = Date.parse(k.signupDeadline) < Date.now();
          const validPrice = Number.isSafeInteger(k.alumniPriceTwd) && k.alumniPriceTwd > 0;
          const first = k.sessions[0];
          return (
            <details key={k.id} data-testid={`card-cohort-${k.id}`} className={`group rounded-xl border border-border bg-background ${full || closed ? "opacity-70" : ""}`}>
              <summary className="flex cursor-pointer list-none items-center gap-3 p-3 [&::-webkit-details-marker]:hidden">
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <b className="text-sm">{k.name}</b>
                    <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-bold text-muted-foreground">{REGION_LABEL[regionOf(k)]}</span>
                  </p>
                  <p className="mt-0.5 text-xs tabular-nums text-muted-foreground">
                    {first ? formatSession(first) : "日期待公布"}{k.sessions.length > 1 && ` 起・共 ${k.sessions.length} 堂`}
                  </p>
                </div>
                <span className={`shrink-0 text-xs font-bold ${full || closed ? "text-muted-foreground" : k.remainingSeats <= 5 ? "text-amber-600" : "text-emerald-600"}`}>
                  {full ? "已額滿" : closed ? "已截止" : `剩 ${k.remainingSeats} 位`}
                </span>
                <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" />
              </summary>
              <div className="flex flex-col gap-2 border-t border-border/70 px-3 pb-3 pt-2">
                <div className="flex justify-between gap-2"><span className="text-xs text-muted-foreground">舊生價</span><span data-testid={`text-cohort-alumni-price-${k.id}`} className="text-sm font-bold">{validPrice ? `舊生 ${formatTwd(k.alumniPriceTwd)}` : "舊生價格無法讀取"}</span></div>
                <p className="text-xs text-muted-foreground flex items-center gap-1"><MapPin className="w-3 h-3" />{k.deliveryMode === "live" ? "直播課 · 平台：" : "實體課 · 地點："}{k.location}</p>
                {k.sessions.map((s, i) => <p key={i} className="text-xs tabular-nums">{formatSession(s)}</p>)}
                <p className="text-xs text-muted-foreground">剩餘 {Math.max(0, k.remainingSeats)} 位 ・ 截止 {formatTaipeiDateTime(k.signupDeadline)}</p>
                {full || closed || !validPrice ? (
                  <span className="mt-1 text-center text-xs font-bold rounded-lg bg-muted py-2 text-muted-foreground">{full ? "已額滿" : closed ? "已截止" : "暫無法報名，請重新整理或聯繫客服"}</span>
                ) : (
                  <a data-testid={`link-cohort-book-${k.id}`} href={physicalClassHref(course.slug, k.id)} className="mt-1 text-center text-sm font-bold rounded-lg bg-primary text-white py-2 hover:bg-primary/90">報名此梯次</a>
                )}
              </div>
            </details>
          );
        })}
      </div>
    </div>
  );
}
