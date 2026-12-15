import React from "react";
import { useGetMe } from "@workspace/api-client-react";
import { Link, useLocation, useSearch } from "wouter";
import { CalendarDays, Copy, Plus, MapPin, Edit, Trash2, Users, RefreshCw, AlertTriangle, Lock, PlayCircle, Ban, ShieldAlert, ArrowLeft, Layers, ChevronDown, Video } from "lucide-react";
import { CohortBatchDialog } from "@/components/cohorts/cohort-batch-dialog";
import { type RegionId, REGION_LABEL, REGION_ORDER, regionOf } from "@/lib/cohort-regions";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { CohortForm, type CourseOption } from "@/components/cohorts/cohort-form";
import { STAFF_COURSE_SLUG, STAFF_SALES_HREF, courseWorkspaceHref } from "@/lib/course-center";
import { CohortRoster } from "@/components/cohorts/cohort-roster";
import { CohortReplaysAdmin } from "@/components/cohorts/cohort-replays-admin";
import {
  type Cohort, type CohortFormValues, type CohortStatus, ApiError, COHORT_STATUS_LABEL, apiJson,
  cohortToForm, emptyCohortForm, newPhysicalCohortForm, formToInput, formatSession, formatTaipeiDateTime, formatTwd, validateCohortForm,
} from "@/lib/cohorts";

const STATUS_STYLE: Record<CohortStatus, string> = {
  draft: "bg-muted text-muted-foreground",
  open: "bg-emerald-100 text-emerald-700",
  closed: "bg-amber-100 text-amber-700",
  cancelled: "bg-red-100 text-red-700",
};

type Editing = { mode: "new" } | { mode: "edit" | "copy"; cohort: Cohort } | null;
type Pending = { cohort: Cohort; action: "open" | "closed" | "cancelled" | "delete" } | null;

export default function AdminCohorts() {
  const { data: me, isLoading: meLoading } = useGetMe();
  if (meLoading) return <div className="h-40 rounded-2xl bg-muted animate-pulse" />;
  if (!["admin", "sub_admin"].includes((me as any)?.role)) {
    return (
      <div className="flex flex-col items-center gap-3 py-20 text-center">
        <ShieldAlert className="w-10 h-10 text-muted-foreground" />
        <h1 className="text-xl font-display font-bold">沒有權限</h1>
        <p className="text-sm text-muted-foreground">梯次與報名管理僅限管理員或子管理員使用。</p>
      </div>
    );
  }
  return <CohortsManager />;
}

/** Cross-course calendar/roster. When scopeCourseId is given (course workspace), the list is locked to that course. */
export function CohortsManager({ scopeCourseId, embedded = false, refreshVersion = 0 }: { scopeCourseId?: number; embedded?: boolean; refreshVersion?: number } = {}) {
  const { data: me } = useGetMe();
  const readOnlyPricing = me?.role !== "admin";
  const search = useSearch();
  const [, setLocation] = useLocation();
  const urlCourseId = React.useMemo(() => {
    const raw = new URLSearchParams(search).get("courseId");
    const n = raw ? Number(raw) : NaN;
    return Number.isInteger(n) && n > 0 ? n : null;
  }, [search]);
  const courseFilter = embedded ? (scopeCourseId ?? null) : urlCourseId;
  const setCourseFilter = (id: number | null) => {
    const params = new URLSearchParams(search);
    if (id) params.set("courseId", String(id)); else params.delete("courseId");
    const qs = params.toString();
    setLocation(`/admin/cohorts${qs ? `?${qs}` : ""}`, { replace: true });
  };
  const [cohorts, setCohorts] = React.useState<Cohort[] | null>(null);
  const [courses, setCourses] = React.useState<CourseOption[]>([]);
  const [loadErr, setLoadErr] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);
  const [filter, setFilter] = React.useState<CohortStatus | "all">("all");
  const [region, setRegion] = React.useState<RegionId | "all">("all");
  const [batchTemplate, setBatchTemplate] = React.useState<Cohort | null>(null);
  const [editing, setEditing] = React.useState<Editing>(null);
  const [newTemplateId, setNewTemplateId] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  const [formErr, setFormErr] = React.useState<string | null>(null);
  const [roster, setRoster] = React.useState<Cohort | null>(null);
  const [replaysOf, setReplaysOf] = React.useState<Cohort | null>(null);
  const [replayCounts, setReplayCounts] = React.useState<Record<string, number>>({});
  // The button label only; a failure here must not block the cohort list.
  const loadReplayCounts = React.useCallback(() => {
    apiJson<{ counts: Record<string, number> }>("/api/admin/cohort-replay-counts", { cache: "no-store" })
      .then(d => setReplayCounts(d.counts || {})).catch(() => undefined);
  }, []);
  React.useEffect(loadReplayCounts, [loadReplayCounts, refreshVersion]);
  const [pending, setPending] = React.useState<Pending>(null);
  const [actionErr, setActionErr] = React.useState<string | null>(null);
  const [refreshing, setRefreshing] = React.useState(false);
  const loadSequence = React.useRef(0);
  const physicalTemplates = (cohorts ?? []).filter(c =>
    (c.deliveryMode ?? "physical") === "physical" && (courseFilter == null || c.courseId === courseFilter));
  const newTemplate = physicalTemplates.find(c => String(c.id) === newTemplateId);

  const load = React.useCallback(async () => {
    const sequence = ++loadSequence.current;
    setRefreshing(true);
    setLoadErr(null);
    try {
      await Promise.all([
        apiJson<{ cohorts: Cohort[] }>("/api/admin/cohorts", { cache: "no-store" }).then(c => {
          if (sequence === loadSequence.current) setCohorts(c.cohorts || []);
        }),
        apiJson<any>("/api/admin/courses", { cache: "no-store" }).then(cs => {
          if (sequence !== loadSequence.current) return;
          const list = Array.isArray(cs) ? cs : cs?.courses || [];
          setCourses(list.map((x: any) => ({ id: x.id, title: x.title, slug: x.slug })));
        }),
      ]);
    } catch (e) {
      if (sequence === loadSequence.current) setLoadErr((e as Error).message);
    } finally {
      if (sequence === loadSequence.current) setRefreshing(false);
    }
  }, []);
  React.useEffect(() => { void load(); }, [load, refreshVersion]);

  const handleConflict = (e: unknown) => {
    if (e instanceof ApiError && e.status === 409) {
      setNotice(`${e.message}。正在重新載入資料，請確認後再操作。`);
      void load();
      return true;
    }
    return false;
  };

  const save = async (v: CohortFormValues) => {
    setSaving(true); setFormErr(null);
    try {
      if (editing?.mode === "edit") {
        await apiJson(`/api/admin/cohorts/${editing.cohort.id}`, { method: "PATCH", body: JSON.stringify(formToInput(v, editing.cohort.version)) });
      } else {
        const template = editing?.mode === "copy" ? editing.cohort : newTemplate;
        if (readOnlyPricing && !template) throw new Error("請先選擇管理員已設定價格的實體梯次");
        await apiJson("/api/admin/cohorts", { method: "POST", body: JSON.stringify({
          ...formToInput(editing?.mode === "copy" || readOnlyPricing ? { ...v, status: "draft" } : v),
          ...(readOnlyPricing && template ? { templateCohortId: template.id } : {}),
        }) });
        setFilter(editing?.mode === "copy" || readOnlyPricing ? "draft" : v.status);
      }
      setEditing(null); setNotice("已儲存梯次。");
      void load();
    } catch (e) {
      if (handleConflict(e)) { setEditing(null); } else setFormErr((e as Error).message);
    } finally { setSaving(false); }
  };

  const runAction = async () => {
    if (!pending) return;
    const { cohort, action } = pending;
    setSaving(true); setActionErr(null);
    try {
      if (action === "delete") {
        await apiJson(`/api/admin/cohorts/${cohort.id}?version=${cohort.version}`, { method: "DELETE", body: JSON.stringify({ version: cohort.version }) });
        ++loadSequence.current;
        setCohorts(list => list?.filter(c => c.id !== cohort.id) ?? null);
      } else {
        if (action === "open") {
          const errs = validateCohortForm({ ...cohortToForm(cohort), status: "open" });
          if (errs.length) throw new Error(`尚未完整設定，無法開放報名：${errs.join("、")}`);
        }
        // Status changes must not round-trip dates through minute-only form fields.
        const input = { version: cohort.version, status: action };
        const result = await apiJson<{ cohort: Cohort }>(`/api/admin/cohorts/${cohort.id}`, { method: "PATCH", body: JSON.stringify(input) });
        ++loadSequence.current;
        setCohorts(list => list?.map(c => c.id === cohort.id ? result.cohort : c) ?? null);
      }
      setPending(null);
      setNotice(action === "delete" ? "已刪除草稿。" : `已將梯次設為「${COHORT_STATUS_LABEL[action]}」。`);
      void load();
    } catch (e) {
      if (handleConflict(e)) setPending(null); else setActionErr((e as Error).message);
    } finally { setSaving(false); }
  };

  const scoped = (cohorts || []).filter((c) => courseFilter == null || c.courseId === courseFilter);
  const firstStart = (c: Cohort) => c.sessions.length ? Math.min(...c.sessions.map((s) => Date.parse(s.startsAt))) : Number.POSITIVE_INFINITY;
  const byStatus = scoped.filter((c) => filter === "all" || c.status === filter);
  const regionsPresent = REGION_ORDER.filter((id) => byStatus.some((c) => regionOf(c) === id));
  const visible = byStatus.filter((c) => region === "all" || regionOf(c) === region);
  // Classes grouped by where they are held, each group in date order.
  const groups = REGION_ORDER.map((id) => ({ id, items: visible.filter((c) => regionOf(c) === id).sort((a, b) => firstStart(a) - firstStart(b)) }))
    .filter((group) => group.items.length > 0);
  const filterCourse = courses.find((c) => c.id === courseFilter) || null;
  const isStaffCourse = (courseId: number | string) => courses.find((c) => String(c.id) === String(courseId))?.slug === STAFF_COURSE_SLUG;
  const newForm = () => ({ ...emptyCohortForm(), courseId: courseFilter ? String(courseFilter) : "" });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          {!embedded && filterCourse && (
            <Link href={courseWorkspaceHref(filterCourse.slug, "cohorts")} className="mb-2 inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-primary" data-testid="link-back-course-workspace"><ArrowLeft className="w-4 h-4" />返回課程工作區</Link>
          )}
          {embedded ? <h2 className="text-lg font-display font-bold flex items-center gap-2"><CalendarDays className="w-5 h-5 text-primary" />梯次與報名</h2>
            : <h1 className="text-2xl sm:text-3xl font-display font-bold flex items-center gap-2"><CalendarDays className="w-7 h-7 text-primary" />{filterCourse ? "梯次與報名" : "全課程排程"}</h1>}
          <p className="text-sm text-muted-foreground mt-1">直播／實體梯次的日期、名額與報名名單。所有時間皆以台北時間（UTC+8）顯示與輸入。</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => void load()} disabled={refreshing || saving} aria-busy={refreshing} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-border text-sm hover:bg-muted disabled:opacity-50"><RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`} />{refreshing ? "更新中…" : "重新整理"}</button>
          <button onClick={() => { setFormErr(null); setNewTemplateId(""); setEditing({ mode: "new" }); }} disabled={saving || refreshing} data-testid="button-new-cohort" className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary text-white text-sm font-bold hover:bg-primary/90 disabled:opacity-50"><Plus className="w-4 h-4" />{readOnlyPricing ? "新增實體梯次" : "新增梯次"}</button>
        </div>
      </div>

      {!embedded && (
        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="cohort-course-filter" className="text-sm font-medium">課程</label>
          <select id="cohort-course-filter" data-testid="select-cohort-course-filter" value={courseFilter ?? ""} onChange={(e) => setCourseFilter(e.target.value ? Number(e.target.value) : null)}
            className="rounded-xl border border-border bg-background px-3 py-1.5 text-sm">
            <option value="">全部課程</option>
            {courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
          </select>
        </div>
      )}

      {!readOnlyPricing && filterCourse?.slug === STAFF_COURSE_SLUG && (
        <div className="rounded-xl border border-primary/20 bg-primary/5 p-3 text-sm" data-testid="note-staff-pricing">
          AI 超級主理人的套裝價格、內容範圍與每月直播年度加購，由課程的
          <Link href={STAFF_SALES_HREF} className="mx-1 font-bold text-primary underline" data-testid="link-staff-sales">銷售方案</Link>
          設定。此處只管理日期、名額與名單。
        </div>
      )}

      <div className="flex flex-wrap gap-1.5">
        {(["all", "draft", "open", "closed", "cancelled"] as const).map((s) => (
          <button key={s} onClick={() => setFilter(s)}
            className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-colors ${filter === s ? "bg-foreground text-background border-foreground" : "border-border text-muted-foreground hover:bg-muted"}`}>
            {s === "all" ? "全部" : COHORT_STATUS_LABEL[s]}
            {cohorts && <span className="ml-1 opacity-60">{s === "all" ? scoped.length : scoped.filter((c) => c.status === s).length}</span>}
          </button>
        ))}
      </div>

      {regionsPresent.length > 1 && (
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="上課地區" data-testid="cohort-region-filter">
          <span className="mr-1 text-xs font-bold text-muted-foreground">地區</span>
          {(["all", ...regionsPresent] as const).map((id) => (
            <button key={id} onClick={() => setRegion(id)} aria-pressed={region === id}
              className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-colors ${region === id ? "bg-primary text-white border-primary" : "border-border text-muted-foreground hover:bg-muted"}`}>
              {id === "all" ? "全部地區" : REGION_LABEL[id]}
              <span className="ml-1 opacity-60">{id === "all" ? byStatus.length : byStatus.filter((c) => regionOf(c) === id).length}</span>
            </button>
          ))}
        </div>
      )}

      {notice && (
        <div className="flex items-start justify-between gap-3 rounded-xl border border-primary/20 bg-primary/5 p-3 text-sm">
          <span>{notice}</span><button onClick={() => setNotice(null)} className="text-xs font-bold text-primary">關閉</button>
        </div>
      )}

      {loadErr && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 flex items-center justify-between">
          {loadErr}<button onClick={() => void load()} className="font-bold underline">重試</button>
        </div>
      )}

      {!cohorts && !loadErr && (
        <div className="grid gap-3 lg:grid-cols-2">{[0, 1, 2, 3].map((i) => <div key={i} className="h-44 rounded-2xl bg-muted animate-pulse" />)}</div>
      )}

      {cohorts && visible.length === 0 && (
        <div className="rounded-2xl border border-dashed border-border py-14 text-center">
          <CalendarDays className="w-10 h-10 mx-auto text-muted-foreground/50" />
          <p className="mt-3 font-bold">{filter === "all" ? (filterCourse ? `「${filterCourse.title}」還沒有梯次` : "還沒有任何梯次") : `沒有「${COHORT_STATUS_LABEL[filter]}」的梯次`}</p>
          <p className="text-sm text-muted-foreground mt-1">草稿可先不填場次，確認日期後再開放報名。</p>
        </div>
      )}

      <div className="space-y-6">
        {groups.map((group) => (
          <section key={group.id} className="space-y-2" data-testid={`cohort-region-${group.id}`}>
            <h3 className="flex items-center gap-2 text-sm font-bold">{REGION_LABEL[group.id]}<span className="text-xs font-medium text-muted-foreground">{group.items.length} 個梯次</span></h3>
            {group.items.map((c) => {
              const used = c.confirmedCount + c.heldCount;
              const pct = c.capacity > 0 ? Math.min(100, (used / c.capacity) * 100) : 0;
              const unused = used === 0;
              const first = c.sessions[0], last = c.sessions[c.sessions.length - 1];
              const day = (s: typeof first) => formatSession(s).split(" ")[0];
              const dateRange = !first ? "尚未設定場次" : c.sessions.length === 1 ? formatSession(first) : `${day(first)} 起・共 ${c.sessions.length} 堂（至 ${day(last)}）`;
              return (
                <details key={c.id} data-testid={`cohort-card-${c.id}`} className="group rounded-2xl border border-border bg-card shadow-sm open:shadow-md">
                  <summary className="flex cursor-pointer list-none items-center gap-3 p-4 [&::-webkit-details-marker]:hidden">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`shrink-0 text-[11px] font-bold px-2 py-0.5 rounded ${STATUS_STYLE[c.status]}`}>{COHORT_STATUS_LABEL[c.status]}</span>
                        <h4 className="font-bold leading-snug">{c.name}</h4>
                        {courseFilter == null && <span className="text-xs text-muted-foreground truncate">{c.courseTitle}</span>}
                      </div>
                      <p className={`mt-1 text-xs tabular-nums ${first ? "text-muted-foreground" : "text-amber-700"}`}>{dateRange}</p>
                      <p className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground truncate"><MapPin className="w-3 h-3 shrink-0" />{c.location}</p>
                    </div>
                    <div className="hidden sm:block w-28 shrink-0 text-right">
                      <p className="text-xs font-bold tabular-nums">剩 {c.remainingSeats} / {c.capacity}</p>
                      <div className="mt-1 h-1.5 rounded-full bg-muted overflow-hidden"><div className="h-full bg-primary" style={{ width: `${pct}%` }} /></div>
                    </div>
                    <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" />
                  </summary>
                  <div className="border-t border-border/70 px-4 pb-4 pt-3">
                    <div className="space-y-1 text-sm">
                      <p className="flex items-center gap-1.5 text-muted-foreground"><MapPin className="w-3.5 h-3.5" />{c.deliveryMode === "live" ? "直播課 · 平台：" : "實體課 · 地點："}{c.location}</p>
                      {c.sessions.map((s, i) => <p key={i} className="text-xs tabular-nums">{i + 1}. {formatSession(s)}</p>)}
                      <p className="text-xs text-muted-foreground">報名截止 {formatTaipeiDateTime(c.signupDeadline)}</p>
                      {isStaffCourse(c.courseId) ? <p className="text-xs text-muted-foreground" data-testid={`text-cohort-prices-${c.id}`}>價格由銷售方案的專屬設定管理</p>
                        : <p className="text-xs text-muted-foreground" data-testid={`text-cohort-prices-${c.id}`}>舊版梯次價：新生 {formatTwd(c.newStudentPriceTwd)} ・ 舊生 {formatTwd(c.alumniPriceTwd)}</p>}
                      <p className="text-[11px] text-muted-foreground">已確認 {c.confirmedCount} ・ 保留 {c.heldCount} ・ 剩 {c.remainingSeats} / {c.capacity}</p>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {c.status !== "cancelled" && (
                        <ActionBtn icon={Edit} onClick={() => { setFormErr(null); setEditing({ mode: "edit", cohort: c }); }}>編輯</ActionBtn>
                      )}
                      <ActionBtn icon={Users} onClick={() => setRoster(c)}>名單</ActionBtn>
                      <ActionBtn icon={Video} onClick={() => setReplaysOf(c)}>課堂重播{replayCounts[c.id] ? `（${replayCounts[c.id]}）` : ""}</ActionBtn>
                      <ActionBtn icon={Copy} onClick={() => { setFormErr(null); setEditing({ mode: "copy", cohort: c }); }}>複製</ActionBtn>
                      {c.sessions.length > 0 && <ActionBtn icon={Layers} onClick={() => setBatchTemplate(c)}>批次建立</ActionBtn>}
                      {(c.status === "draft" || c.status === "closed") && <ActionBtn icon={PlayCircle} onClick={() => { setActionErr(null); setPending({ cohort: c, action: "open" }); }}>{c.status === "draft" ? "開放報名" : "重新開放"}</ActionBtn>}
                      {c.status === "open" && <ActionBtn icon={Lock} onClick={() => { setActionErr(null); setPending({ cohort: c, action: "closed" }); }}>截止報名</ActionBtn>}
                      {(c.status === "open" || c.status === "closed") && <ActionBtn icon={Ban} danger onClick={() => { setActionErr(null); setPending({ cohort: c, action: "cancelled" }); }}>取消梯次</ActionBtn>}
                      {c.status === "draft" && unused && <ActionBtn icon={Trash2} danger onClick={() => { setActionErr(null); setPending({ cohort: c, action: "delete" }); }}>刪除</ActionBtn>}
                    </div>
                  </div>
                </details>
              );
            })}
          </section>
        ))}
      </div>

      <CohortBatchDialog template={batchTemplate} readOnlyPricing={readOnlyPricing} onClose={() => setBatchTemplate(null)}
        onCreated={(count) => { setBatchTemplate(null); setFilter("draft"); setNotice(`已建立 ${count} 個草稿梯次，確認後再逐一開放報名。`); void load(); }} />

      {readOnlyPricing && <p className="text-xs text-muted-foreground">子管理員可編輯排程、名額與報名，或複製既有梯次建立新草稿；價格、課程與授課方式固定沿用，不能改價。首個梯次請由管理員建立。</p>}
      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="max-w-2xl max-h-[90dvh] overflow-y-auto">
          <DialogHeader><DialogTitle>{editing?.mode === "edit" ? "編輯梯次" : editing?.mode === "copy" ? "複製梯次為新草稿" : readOnlyPricing ? "新增實體梯次" : "新增梯次"}</DialogTitle></DialogHeader>
          {editing?.mode === "copy" && <p className="text-sm text-muted-foreground">已帶入原梯次設定，請確認名稱、上課日期與截止時間。只會建立新草稿，不會複製學員、訂單或付款紀錄。</p>}
          {editing?.mode === "new" && readOnlyPricing && (
            <div className="space-y-2">
              <label htmlFor="cohort-new-template" className="text-sm font-medium">課程與價格依據</label>
              <select id="cohort-new-template" data-testid="select-new-cohort-template" aria-describedby="cohort-template-help"
                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
                value={newTemplateId} onChange={e => { setNewTemplateId(e.target.value); setFormErr(null); }} disabled={saving}>
                <option value="">請選擇既有的實體課設定</option>
                {physicalTemplates.map(c => <option key={c.id} value={c.id}>
                  {c.courseTitle}・{c.name}（新生 {formatTwd(c.newStudentPriceTwd)}／舊生 {formatTwd(c.alumniPriceTwd)}）
                </option>)}
              </select>
              <p id="cohort-template-help" className="text-sm text-muted-foreground">
                {physicalTemplates.length ? "沿用管理員設定的課程與售價；請填寫新的名稱、日期與截止時間。先存為草稿，再開放報名。不複製學員、訂單或付款紀錄。"
                  : "目前沒有可沿用價格的實體梯次，請先由管理員建立第一個實體梯次及售價。"}
              </p>
            </div>
          )}
          {editing && (!readOnlyPricing || editing.mode !== "new" || newTemplate) && (
            <CohortForm
              key={editing.mode !== "new" ? `${editing.mode}${editing.cohort.id}-${editing.cohort.version}` : `new-${readOnlyPricing ? newTemplate?.id : "admin"}`}
              initial={editing.mode === "edit" ? cohortToForm(editing.cohort) : editing.mode === "copy" ? { ...cohortToForm(editing.cohort), name: `${editing.cohort.name.slice(0, 194)}（副本）`, status: "draft" } : readOnlyPricing && newTemplate ? newPhysicalCohortForm(newTemplate) : newForm()}
              isNew={editing.mode !== "edit"}
              readOnlyPricing={readOnlyPricing}
              draftOnly={editing.mode === "copy" || (readOnlyPricing && editing.mode === "new")}
              hasBookings={editing.mode === "edit" && (editing.cohort.registrationCount ?? (editing.cohort.confirmedCount + editing.cohort.heldCount)) > 0}
              courses={courses} saving={saving} serverError={formErr}
              onSubmit={save} onCancel={() => setEditing(null)}
            />
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={!!roster} onOpenChange={(o) => !o && setRoster(null)}>
        <DialogContent className="max-w-3xl max-h-[90dvh] overflow-y-auto">
          <DialogHeader><DialogTitle>{roster?.name} ・ 報名名單</DialogTitle></DialogHeader>
          {roster && <CohortRoster cohort={cohorts?.find(c => c.id === roster.id) ?? roster} onChanged={() => void load()} />}
        </DialogContent>
      </Dialog>

      <Dialog open={!!replaysOf} onOpenChange={(o) => !o && setReplaysOf(null)}>
        <DialogContent className="max-w-2xl max-h-[90dvh] overflow-y-auto">
          <DialogHeader><DialogTitle>{replaysOf?.name} ・ 課堂重播</DialogTitle></DialogHeader>
          {replaysOf && <CohortReplaysAdmin cohort={replaysOf} onChanged={loadReplayCounts} />}
        </DialogContent>
      </Dialog>

      <Dialog open={!!pending} onOpenChange={(o) => !o && setPending(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>{pending && CONFIRM_TITLE[pending.action]}</DialogTitle></DialogHeader>
          {pending && (
            <div className="space-y-4 text-sm">
              <p className="text-muted-foreground">梯次：<b className="text-foreground">{pending.cohort.name}</b></p>
              {pending.action === "cancelled" && (
                <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-red-800 space-y-1">
                  <p className="flex items-center gap-1.5 font-bold"><AlertTriangle className="w-4 h-4" />系統不會自動退款</p>
                  <p>目前有 {pending.cohort.confirmedCount} 位已確認、{pending.cohort.heldCount} 位保留中的學員。取消後將無法再報名，已付款學員需另行人工退款與通知。此操作無法復原。</p>
                </div>
              )}
              {pending.action === "closed" && <p>截止後學員將無法再報名；已保留名額的學員仍可能完成付款。之後可重新開放。</p>}
              {pending.action === "open" && <p>開放後學員即可在實體課報名頁看到並報名此梯次，請確認日期、地點與價格正確。</p>}
              {pending.action === "delete" && <p>僅能刪除尚未有人報名的草稿，刪除後無法復原。</p>}
              {actionErr && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-red-700">{actionErr}</div>}
              <div className="flex justify-end gap-2">
                <button onClick={() => setPending(null)} className="px-4 py-2 rounded-xl border border-border font-medium hover:bg-muted">返回</button>
                <button onClick={() => void runAction()} disabled={saving}
                  className={`px-4 py-2 rounded-xl text-white font-bold disabled:opacity-60 ${pending.action === "cancelled" || pending.action === "delete" ? "bg-red-600 hover:bg-red-700" : "bg-primary hover:bg-primary/90"}`}>
                  {saving ? "處理中..." : "確認"}
                </button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

const CONFIRM_TITLE = { open: "開放報名", closed: "截止報名", cancelled: "取消梯次", delete: "刪除草稿" } as const;

function ActionBtn({ icon: Icon, children, onClick, danger }: { icon: React.ElementType; children: React.ReactNode; onClick: () => void; danger?: boolean }) {
  return (
    <button onClick={onClick} className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors ${danger ? "border-red-200 text-red-600 hover:bg-red-50" : "border-border hover:bg-muted"}`}>
      <Icon className="w-3.5 h-3.5" />{children}
    </button>
  );
}
