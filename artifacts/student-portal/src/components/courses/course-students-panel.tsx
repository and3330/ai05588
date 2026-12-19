import React from "react";
import { Link, useLocation, useSearch } from "wouter";
import { keepPreviousData } from "@tanstack/react-query";
import {
  useGetAdminCourseStudents,
  getGetAdminCourseStudentsQueryKey,
  type CourseStudent,
  type CourseTimedRight,
  type CourseStudentRegistration,
} from "@workspace/api-client-react";
import {
  AlertTriangle, ChevronDown, ChevronLeft, ChevronRight, Info, Mail, RefreshCw, Search, ShieldCheck, Users, X,
} from "lucide-react";

const fmtDate = (s: string | null | undefined) => {
  if (!s) return "—";
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? s : d.toLocaleDateString("zh-TW", { timeZone: "Asia/Taipei", year: "numeric", month: "2-digit", day: "2-digit" });
};
const fmtDateTime = (s: string) => {
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? s : d.toLocaleString("zh-TW", { timeZone: "Asia/Taipei", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" });
};

const KIND_LABEL: Record<CourseTimedRight["kind"], string> = { recordings: "錄影回放", monthly_live: "每月直播" };
const TIMED_STATUS: Record<CourseTimedRight["status"], { label: string; cls: string }> = {
  active: { label: "有效中", cls: "bg-emerald-100 text-emerald-800" },
  upcoming: { label: "尚未開始", cls: "bg-sky-100 text-sky-800" },
  expired: { label: "已到期", cls: "bg-slate-200 text-slate-700" },
};
const REG_STATUS: Record<CourseStudentRegistration["status"], string> = {
  held: "保留中", confirmed: "已確認", expired: "保留逾期", cancelled: "已取消", needs_review: "待人工確認",
};
const PAY_STATUS: Record<CourseStudentRegistration["paymentStatus"], string> = { pending: "待付款", paid: "已付款", failed: "付款失敗" };
const MODE_LABEL = { physical: "實體", live: "線上直播", any: "通用（實體／直播）" } as const;

function useRosterParams() {
  const search = useSearch();
  const [location, setLocation] = useLocation();
  const params = React.useMemo(() => new URLSearchParams(search), [search]);
  const q = (params.get("studentsQ") || "").slice(0, 100);
  const rawPage = Number(params.get("studentsPage"));
  const page = Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 1;
  const update = React.useCallback((patch: { q?: string; page?: number }) => {
    const next = new URLSearchParams(search);
    if (patch.q !== undefined) { if (patch.q) next.set("studentsQ", patch.q); else next.delete("studentsQ"); }
    if (patch.page !== undefined) { if (patch.page > 1) next.set("studentsPage", String(patch.page)); else next.delete("studentsPage"); }
    setLocation(`${location}?${next.toString()}`, { replace: true });
  }, [search, location, setLocation]);
  return { q, page, update };
}

export function CourseStudentsPanel({ courseId }: { courseId: number; courseSlug?: string }) {
  const { q, page, update } = useRosterParams();
  const [draft, setDraft] = React.useState(q);
  React.useEffect(() => setDraft(q), [q]);
  const queryParams = React.useMemo(() => ({ ...(q ? { q } : {}), page }), [q, page]);
  const query = useGetAdminCourseStudents(courseId, queryParams, {
    query: { queryKey: getGetAdminCourseStudentsQueryKey(courseId, queryParams), placeholderData: keepPreviousData,
      staleTime: 0, refetchOnMount: true, refetchOnWindowFocus: true },
  });
  const { data, isLoading, isError, error, refetch, isFetching } = query;
  const pageCount = data ? Math.max(1, Math.ceil(data.total / (data.pageSize || 20))) : 1;

  // If URL page exceeds available pages (e.g. roster shrank), clamp back.
  React.useEffect(() => {
    if (data && !isFetching && data.total > 0 && page > pageCount) update({ page: pageCount });
  }, [data, isFetching, page, pageCount, update]);

  // 發電子報：先同步課程學員標籤（名單才是最新的），再帶著這門課的標籤到電子報編輯頁。寄出仍要在那邊按。
  const [, navigate] = useLocation();
  const [mailing, setMailing] = React.useState(false);
  const mailStudents = async () => {
    setMailing(true);
    try {
      const r = await fetch("/api/newsletter/subscribers/sync-course-students", { method: "POST", credentials: "include" });
      if (!r.ok) throw new Error();
      const body: { courses: { courseId: number; tag: string }[] } = await r.json();
      const tag = body.courses.find(c => c.courseId === courseId)?.tag;
      if (!tag) throw new Error();
      navigate(`/admin/newsletter/campaigns?tag=${encodeURIComponent(tag)}`);
    } catch {
      alert("準備學員名單失敗，請稍後再試。");
      setMailing(false);
    }
  };

  const submit = (e: React.FormEvent) => { e.preventDefault(); update({ q: draft.trim().slice(0, 100), page: 1 }); };
  const errMsg = error instanceof Error ? error.message : "讀取學員名單失敗";

  return (
    <section aria-labelledby="students-h" className="space-y-4" data-testid="panel-course-students">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="students-h" className="text-lg font-display font-bold flex items-center gap-2">
            <Users className="h-5 w-5 text-primary" />學員與權益
            {data && <span className="text-sm font-normal text-muted-foreground" data-testid="text-students-total">（{data.total} 人）</span>}
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">唯讀名單：只列買過這門課的人（本人付款，或同行方案裡的同行者）。後台手動開通、贈送、沒付款或已退款的不列。</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => void mailStudents()} disabled={mailing || !data?.total} data-testid="button-mail-students"
            title="先更新這門課的學員標籤，再開一封只寄給這門課學員的電子報草稿"
            className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3 py-2 text-sm font-bold text-primary-foreground hover:bg-primary/90 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <Mail className={`h-4 w-4 ${mailing ? "animate-pulse" : ""}`} />{mailing ? "準備名單中" : "發電子報給這門課學員"}
          </button>
          <Link href="/admin/users" className="rounded-xl border px-3 py-2 text-sm font-bold text-primary focus-visible:ring-2 focus-visible:ring-ring">管理學員權益</Link>
          <button type="button" onClick={() => void refetch()} disabled={isFetching} data-testid="button-refresh-students"
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-3 py-2 text-sm font-medium hover:bg-muted disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <RefreshCw className={`h-4 w-4 ${isFetching ? "animate-spin" : ""}`} />{isFetching ? "更新中" : "重新整理"}
          </button>
          <Link href={`/admin/cohorts?courseId=${courseId}`} data-testid="link-students-cohorts"
            className="inline-flex items-center gap-1.5 rounded-xl border border-primary/30 bg-primary/5 px-3 py-2 text-sm font-bold text-primary hover:bg-primary/10">
            前往梯次管理<ChevronRight className="h-4 w-4" />
          </Link>
        </div>
      </div>

      <details className="rounded-xl border border-primary/20 bg-primary/[0.04] px-4 py-3 text-sm" data-testid="panel-students-legend">
        <summary className="cursor-pointer font-bold text-primary flex items-center gap-1.5 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <Info className="h-4 w-4" />如何解讀這份名單
        </summary>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-muted-foreground">
          <li><b className="text-foreground">可讀單元數</b>是目前權益涵蓋的單元數；實際播放仍須符合上架時間與作業解鎖條件，免費試看不另計入。</li>
          <li><b className="text-foreground">永久開通</b>沒有到期日，但不代表能看全部單元，範圍依開通等級而定。</li>
          <li>錄影回放與每月直播是<b className="text-foreground">各自獨立的期間</b>，可能同時有已到期與永久權益並存。</li>
          <li>這裡顯示的是課程權益期間，<b className="text-foreground">不是帳號會員到期日</b>。</li>
          <li>梯次報名紀錄是歷史紀錄，本身不等於有效權益。管理員角色在系統中可讀全部內容。</li>
        </ul>
      </details>

      <form role="search" onSubmit={submit} className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <label htmlFor="students-search" className="sr-only">搜尋學員姓名或 Email</label>
          <input id="students-search" data-testid="input-students-search" value={draft} maxLength={100}
            onChange={(e) => setDraft(e.target.value)} placeholder="搜尋姓名或 Email"
            className="w-full rounded-xl border border-border bg-background py-2 pl-9 pr-9 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30" />
          {draft && (
            <button type="button" aria-label="清除搜尋" data-testid="button-clear-students-search"
              onClick={() => { setDraft(""); update({ q: "", page: 1 }); }}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
        <button type="submit" data-testid="button-students-search" className="rounded-xl bg-primary px-4 py-2 text-sm font-bold text-white hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2">搜尋</button>
      </form>

      {isError && (
        <div role="alert" className="flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700" data-testid="error-students">
          <span className="flex items-center gap-2"><AlertTriangle className="h-4 w-4 shrink-0" />{errMsg}</span>
          <button type="button" onClick={() => void refetch()} className="inline-flex items-center gap-1 font-bold underline" data-testid="button-retry-students"><RefreshCw className="h-3.5 w-3.5" />重試</button>
        </div>
      )}

      {isLoading && (
        <div className="space-y-2" aria-busy="true" aria-label="載入學員名單" data-testid="skeleton-students">
          {[0, 1, 2, 3].map((i) => <div key={i} className="h-16 rounded-xl bg-muted animate-pulse" />)}
        </div>
      )}

      {data && !isError && (
        <>
          {data.students.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border py-12 text-center" data-testid="text-students-empty">
              <Users className="mx-auto h-8 w-8 text-primary/40" />
              <p className="mt-2 font-bold">{q ? `沒有符合「${q}」的學員` : "這門課還沒有學員紀錄"}</p>
              <p className="mt-1 text-sm text-muted-foreground">{q ? "試試其他姓名或 Email 片段。" : "有人取得權益或報名梯次後會出現在這裡。"}</p>
            </div>
          ) : (
            <ul className={`divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card transition-opacity ${isFetching ? "opacity-60" : ""}`} data-testid="list-students" aria-busy={isFetching}>
              {data.students.map((s) => <StudentRow key={s.id} s={s} />)}
            </ul>
          )}
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground">
            <span data-testid="text-students-asof">資料時間 {fmtDateTime(data.asOf)}（台北時間）</span>
            {data.total > 0 && (
              <nav aria-label="學員名單分頁" className="flex items-center gap-2">
                <button type="button" disabled={page <= 1 || isFetching} onClick={() => update({ page: page - 1 })} data-testid="button-students-prev" aria-label="上一頁"
                  className="inline-flex items-center rounded-lg border border-border bg-background px-2 py-1.5 text-foreground hover:bg-muted disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><ChevronLeft className="h-4 w-4" /></button>
                <span className="tabular-nums text-foreground" aria-live="polite" data-testid="text-students-page">第 {data.page} / {pageCount} 頁</span>
                <button type="button" disabled={page >= pageCount || isFetching} onClick={() => update({ page: page + 1 })} data-testid="button-students-next" aria-label="下一頁"
                  className="inline-flex items-center rounded-lg border border-border bg-background px-2 py-1.5 text-foreground hover:bg-muted disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><ChevronRight className="h-4 w-4" /></button>
              </nav>
            )}
          </div>
        </>
      )}
    </section>
  );
}

function AccessSummary({ s }: { s: CourseStudent }) {
  const isAdmin = s.role === "admin" || s.role === "sub_admin";
  if (isAdmin) return <span className="rounded bg-primary/10 px-2 py-0.5 text-xs font-bold text-primary">管理員・全部可讀</span>;
  if (!s.enrolled) return <span className="rounded bg-slate-200 px-2 py-0.5 text-xs font-bold text-slate-700">目前未開通</span>;
  if (s.allowedLessonCount === 0) return <span className="rounded bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-800">已開通・0 堂可讀</span>;
  return <span className="rounded bg-emerald-100 px-2 py-0.5 text-xs font-bold text-emerald-800">已開通</span>;
}

function StudentRow({ s }: { s: CourseStudent }) {
  const [open, setOpen] = React.useState(false);
  const detailId = `student-detail-${s.id}`;
  const active = s.timedRights.filter((t) => t.status === "active").length;
  return (
    <li data-testid={`row-student-${s.id}`}>
      <button type="button" aria-expanded={open} aria-controls={detailId} onClick={() => setOpen((v) => !v)} data-testid={`button-toggle-student-${s.id}`}
        className="grid w-full grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1 px-4 py-3 text-left hover:bg-primary/[0.03] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:grid-cols-[minmax(0,1.6fr)_auto_minmax(0,1fr)_auto]">
        <span className="min-w-0">
          <span className="block truncate text-sm font-bold" data-testid={`text-student-name-${s.id}`}>{s.name}</span>
          <span className="block truncate font-mono text-xs text-muted-foreground">{s.email}</span>
        </span>
        <span className="col-start-2 row-start-1 sm:col-start-auto sm:row-start-auto"><AccessSummary s={s} /></span>
        <span className="col-span-2 flex flex-wrap items-center gap-x-3 text-xs text-muted-foreground sm:col-span-1">
          <span data-testid={`text-student-lessons-${s.id}`}>可讀 <b className="tabular-nums text-foreground">{s.allowedLessonCount}</b> / {s.totalLessonCount} 堂</span>
          {s.permanent && <span className="inline-flex items-center gap-1"><ShieldCheck className="h-3.5 w-3.5 text-primary" />永久</span>}
          {s.timedRights.length > 0 && <span>期間 {active}/{s.timedRights.length} 有效</span>}
        </span>
        <ChevronDown className={`hidden h-4 w-4 text-muted-foreground transition-transform sm:block ${open ? "rotate-180" : ""}`} aria-hidden="true" />
      </button>
      {open && (
        <div id={detailId} className="grid gap-4 border-t border-border/60 bg-muted/30 px-4 py-4 text-sm md:grid-cols-2" data-testid={`detail-student-${s.id}`}>
          <DetailBlock title="永久開通">
            {s.permanent ? (
              <div className="space-y-1">
                <p>{s.permanent.mode === "legacy" ? "舊制開通" : "依等級開通"}・開通於 {fmtDate(s.permanent.grantedAt)}{s.permanent.source ? `・來源 ${s.permanent.source}` : ""}</p>
                {s.permanent.levels.length > 0 && <p className="flex flex-wrap gap-1">{s.permanent.levels.map((l) => <span key={l} className="rounded bg-background px-1.5 py-0.5 font-mono text-xs border border-border">{l}</span>)}</p>}
                <p className="text-xs text-muted-foreground">無到期日，但實際可讀範圍以上方可讀單元數為準。</p>
              </div>
            ) : <Empty>沒有永久開通。</Empty>}
          </DetailBlock>
          <DetailBlock title="限期權益（各自獨立）">
            {s.timedRights.length ? (
              <ul className="space-y-1.5">
                {s.timedRights.map((t) => (
                  <li key={t.id} className="flex flex-wrap items-center gap-2" data-testid={`timed-right-${t.id}`}>
                    <span className="font-medium">{KIND_LABEL[t.kind]}</span>
                    <span className={`rounded px-1.5 py-0.5 text-[11px] font-bold ${TIMED_STATUS[t.status].cls}`}>{TIMED_STATUS[t.status].label}</span>
                    <span className="tabular-nums text-xs text-muted-foreground">{fmtDateTime(t.startsAt)} 至 {fmtDateTime(t.expiresAt)}（台北時間）・{t.lessonCount} 堂・<span className="font-mono break-all">{t.planCode}</span></span>
                  </li>
                ))}
              </ul>
            ) : <Empty>沒有錄影或直播期間。</Empty>}
          </DetailBlock>
          <DetailBlock title="梯次名額">
            {s.seats.length ? (
              <ul className="space-y-1">
                {s.seats.map((x) => (
                  <li key={x.id} data-testid={`seat-${x.id}`}>{MODE_LABEL[x.deliveryMode]}名額・{x.registrationId ? <span>已綁定報名 <span className="font-mono text-xs">{x.registrationId}</span></span> : <span className="font-bold text-amber-700">待選日期</span>}</li>
                ))}
              </ul>
            ) : <Empty>沒有梯次名額。</Empty>}
          </DetailBlock>
          <DetailBlock title="報名紀錄（歷史，不等於有效權益）">
            {s.registrations.length ? (
              <ul className="space-y-1">
                {s.registrations.map((r) => (
                  <li key={r.id} className="flex flex-wrap items-center gap-x-2" data-testid={`registration-${r.id}`}>
                    <span className="font-medium">{r.cohortName}</span>
                    <span className="text-xs text-muted-foreground">{MODE_LABEL[r.deliveryMode]}・{REG_STATUS[r.status]}・{PAY_STATUS[r.paymentStatus]}</span>
                  </li>
                ))}
              </ul>
            ) : <Empty>沒有報名紀錄。</Empty>}
          </DetailBlock>
        </div>
      )}
    </li>
  );
}

function DetailBlock({ title, children }: { title: string; children: React.ReactNode }) {
  return <div><h3 className="mb-1.5 text-xs font-bold tracking-wide text-primary">{title}</h3>{children}</div>;
}
function Empty({ children }: { children: React.ReactNode }) {
  return <p className="text-xs text-muted-foreground">{children}</p>;
}
