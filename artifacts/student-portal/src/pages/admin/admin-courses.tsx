import React from "react";
import { useGetMe } from "@workspace/api-client-react";
import { Link, useLocation, useSearch } from "wouter";
import { motion } from "framer-motion";
import {
  BookOpen, Plus, Save, Loader2, X, AlertTriangle, Archive, LockKeyhole, ArrowLeft, Search, RefreshCw,
  Radio, ChevronRight, Edit, ExternalLink, CalendarDays, Layers, Tag, Users,
} from "lucide-react";
import { CohortsManager } from "./admin-cohorts";
import { CourseSalesOverview } from "@/components/courses/course-sales-overview";
import { AdminCourseVouchers } from "@/components/cohorts/admin-course-vouchers";
import { CourseStudentsPanel } from "@/components/courses/course-students-panel";
import { CourseSeminarSetting } from "@/components/courses/course-seminar-setting";
import { COURSE_TABS, courseTabsForRole, courseWorkspaceHref, type CourseTab } from "@/lib/course-center";

interface Course {
  id: number;
  slug: string;
  title: string;
  subtitle: string | null;
  description: string | null;
  coverImageUrl: string | null;
  landingUrl: string | null;
  comingSoon: boolean;
  comingSoonMessage: string | null;
  sortOrder: number;
  isActive: boolean;
  upsellPriceUsd: number | null;
  crossCourseUpsellEnabled?: boolean;
  createdAt: string;
  updatedAt: string;
}

interface CourseLessonOption {
  id: number;
  courseId: number | null;
  lessonNumber: number;
  title: string;
  isPublic?: boolean;
  unlocked?: boolean;
  slug?: string;
}

interface CourseAccessLevel {
  id: number;
  courseId: number;
  code: string;
  title: string;
  description: string | null;
  lessonIds: number[];
  isActive: boolean;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

type StatusFilter = "all" | "active" | "inactive";
const TAB_IDS = COURSE_TABS.map((t) => t.id);

function useCourses() {
  const [courses, setCourses] = React.useState<Course[] | null>(null);
  const [err, setErr] = React.useState<string | null>(null);
  const reload = React.useCallback(async () => {
    setErr(null);
    try {
      const r = await fetch("/api/admin/courses", { credentials: "include" });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.message || "讀取課程失敗");
      setCourses(Array.isArray(d) ? d : []);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "讀取課程失敗");
    }
  }, []);
  React.useEffect(() => { void reload(); }, [reload]);
  return { courses, err, reload, setCourses };
}

export default function AdminCourses() {
  const { data: me } = useGetMe();
  const editable = me?.role === "admin";
  const tabs = courseTabsForRole(me?.role);
  const search = useSearch();
  const [, setLocation] = useLocation();
  const params = React.useMemo(() => new URLSearchParams(search), [search]);
  const { courses, err, reload, setCourses } = useCourses();

  // Accept ?course=<slug> (canonical) and legacy ?courseId=<id>.
  const courseParam = params.get("course") || "";
  const legacyId = Number(params.get("courseId"));
  const tabParam = params.get("tab") as CourseTab | null;
  const tab: CourseTab = tabParam && tabs.some(t => t.id === tabParam) ? tabParam : editable ? "basic" : "cohorts";

  const selected = React.useMemo(() => {
    if (!courses) return null;
    if (courseParam) return courses.find((c) => c.slug === courseParam || String(c.id) === courseParam) || null;
    if (Number.isInteger(legacyId) && legacyId > 0) return courses.find((c) => c.id === legacyId) || null;
    return null;
  }, [courses, courseParam, legacyId]);

  const wantsWorkspace = !!courseParam || (Number.isInteger(legacyId) && legacyId > 0);

  if (wantsWorkspace) {
    if (err) return <LoadError message={err} onRetry={reload} />;
    if (!courses) return <WorkspaceSkeleton />;
    if (!selected) {
      return (
        <div className="rounded-2xl border border-dashed border-border py-16 text-center" data-testid="text-course-not-found">
          <p className="font-bold">找不到課程「{courseParam || legacyId}」</p>
          <p className="mt-1 text-sm text-muted-foreground">它可能已被改名或尚未建立。</p>
          <Link href="/admin/courses" className="mt-4 inline-flex items-center gap-1.5 text-sm font-bold text-primary hover:underline"><ArrowLeft className="h-4 w-4" />返回課程中心</Link>
        </div>
      );
    }
    return (
      <CourseWorkspace
        course={selected}
        editable={editable}
        tab={tab}
        onTab={(t) => {
          const keep = new URLSearchParams();
          for (const k of ["studentsQ", "studentsPage"]) { const v = params.get(k); if (v) keep.set(k, v); }
          const extra = keep.toString();
          setLocation(courseWorkspaceHref(selected.slug, t) + (extra ? `&${extra}` : ""), { replace: true });
        }}
        onSaved={(c) => setCourses((list) => (list || []).map((x) => (x.id === c.id ? c : x)))}
      />
    );
  }

  return <CourseList courses={courses} err={err} reload={reload} params={params} editable={editable} />;
}

function CourseList({ courses, err, reload, params, editable }: { courses: Course[] | null; err: string | null; reload: () => Promise<void>; params: URLSearchParams; editable: boolean }) {
  const [, setLocation] = useLocation();
  const [creating, setCreating] = React.useState(false);
  const q = params.get("q") || "";
  const statusRaw = params.get("status");
  const status: StatusFilter = statusRaw === "active" || statusRaw === "inactive" ? statusRaw : "all";
  const [qDraft, setQDraft] = React.useState(q);
  React.useEffect(() => setQDraft(q), [q]);

  const update = (patch: Record<string, string>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) { if (v && v !== "all") next.set(k, v); else next.delete(k); }
    const qs = next.toString();
    setLocation(`/admin/courses${qs ? `?${qs}` : ""}`, { replace: true });
  };

  const needle = q.trim().toLowerCase();
  const visible = (courses || []).filter((c) =>
    (status === "all" || (status === "active" ? c.isActive : !c.isActive)) &&
    (!needle || c.title.toLowerCase().includes(needle) || c.slug.includes(needle) || (c.subtitle || "").toLowerCase().includes(needle)),
  ).sort((a, b) => a.sortOrder - b.sortOrder);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold tracking-[0.2em] text-primary">COURSE CENTER</p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-display font-bold flex items-center gap-2">
            <BookOpen className="w-7 h-7 text-primary" />課程中心
          </h1>
          <p className="mt-1 text-sm text-muted-foreground max-w-xl">{editable ? "每門課程的內容、單元與梯次都在同一個工作區；售價與方案統一在「銷售方案」頁編輯，工作區只顯示摘要。" : "管理各課程梯次、報名、學員權益與選課券；課程設定、單元與定價僅限管理員。"}</p>
        </div>
        {editable && <button type="button" onClick={() => setCreating(true)} data-testid="button-create-course"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary text-white text-sm font-bold hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2">
          <Plus className="w-4 h-4" />新增課程
        </button>}
      </div>

      <form role="search" className="flex flex-wrap items-center gap-2" onSubmit={(e) => { e.preventDefault(); update({ q: qDraft.trim() }); }}>
        <div className="relative flex-1 min-w-[200px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <label htmlFor="course-search" className="sr-only">搜尋課程</label>
          <input id="course-search" data-testid="input-course-search" value={qDraft} onChange={(e) => setQDraft(e.target.value)} onBlur={() => qDraft.trim() !== q && update({ q: qDraft.trim() })}
            placeholder="搜尋課程名稱或代碼" className="w-full rounded-xl border border-border bg-background py-2 pl-9 pr-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30" />
        </div>
        <div className="flex gap-1" role="group" aria-label="課程狀態">
          {(["all", "active", "inactive"] as const).map((s) => (
            <button key={s} type="button" aria-pressed={status === s} onClick={() => update({ status: s })} data-testid={`filter-course-status-${s}`}
              className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-colors ${status === s ? "bg-foreground text-background border-foreground" : "border-border text-muted-foreground hover:bg-muted"}`}>
              {s === "all" ? "全部" : s === "active" ? "啟用中" : "已停用"}
            </button>
          ))}
        </div>
      </form>

      {err && <LoadError message={err} onRetry={reload} />}
      {!courses && !err && <div className="space-y-3">{[0, 1, 2].map((i) => <div key={i} className="h-24 rounded-2xl bg-muted animate-pulse" />)}</div>}

      {courses && (
        <ul className="space-y-3" data-testid="list-courses">
          {visible.length === 0 && (
            <li className="rounded-2xl border border-dashed border-border py-12 text-center text-sm text-muted-foreground" data-testid="text-courses-empty">
              {courses.length === 0 ? "尚無課程，按「新增課程」建立第一門。" : "沒有符合篩選條件的課程。"}
            </li>
          )}
          {visible.map((c, i) => (
            <motion.li key={c.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03 }}
              className="group rounded-2xl border border-border/60 bg-card p-5 shadow-sm hover:border-primary/40 transition-colors" data-testid={`row-course-${c.slug}`}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link href={courseWorkspaceHref(c.slug, editable ? "basic" : "cohorts")} className="text-base font-bold text-foreground hover:text-primary focus-visible:outline-none focus-visible:underline" data-testid={`link-course-${c.slug}`}>{c.title}</Link>
                    <span className="font-mono text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded">{c.slug}</span>
                    <StatusChips course={c} />
                  </div>
                  {c.subtitle && <p className="text-sm text-muted-foreground mt-1">{c.subtitle}</p>}
                </div>
                <Link href={courseWorkspaceHref(c.slug, editable ? "basic" : "cohorts")} aria-label={`開啟 ${c.title} 工作區`} className="inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-sm font-bold text-primary hover:bg-primary/10">
                  開啟<ChevronRight className="h-4 w-4" />
                </Link>
              </div>
              <nav aria-label={`${c.title} 快速入口`} className="mt-3 flex flex-wrap gap-1.5">
                {courseTabsForRole(editable ? "admin" : "sub_admin").filter((t) => t.id !== "basic").map((t) => (
                  <Link key={t.id} href={courseWorkspaceHref(c.slug, t.id)} data-testid={`link-course-${c.slug}-${t.id}`}
                    className="rounded-lg border border-border px-2.5 py-1 text-xs font-medium text-muted-foreground hover:border-primary/40 hover:text-primary">{t.label}</Link>
                ))}
              </nav>
            </motion.li>
          ))}
        </ul>
      )}

      <section aria-labelledby="free-seminar-h" className="rounded-2xl border border-dashed border-primary/30 bg-primary/[0.03] p-5" data-testid="panel-free-seminar">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 id="free-seminar-h" className="font-bold flex items-center gap-2"><Radio className="h-4 w-4 text-primary" />免費直播說明會</h2>
            <p className="mt-1 text-sm text-muted-foreground max-w-xl">公開說明會透過 SellCase 報名，不是課程紀錄，沒有單元、方案或梯次可在此管理。</p>
          </div>
          <a href="/seminar" target="_blank" rel="noopener noreferrer" data-testid="link-free-seminar"
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-1.5 text-sm font-medium hover:border-primary/40 hover:text-primary">
            開啟說明會頁面<ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      </section>

      {editable && creating && (
        <CourseFormDialog
          onClose={() => setCreating(false)}
          onSaved={(c) => { setCreating(false); void reload(); setLocation(courseWorkspaceHref(c.slug)); }}
        />
      )}
    </div>
  );
}

function StatusChips({ course }: { course: Course }) {
  return (
    <>
      {course.comingSoon && <span className="text-xs bg-amber-100 text-amber-800 px-2 py-0.5 rounded font-bold">準備中</span>}
      {course.isActive
        ? <span className="text-xs bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded font-bold">啟用中</span>
        : <span className="text-xs bg-slate-200 text-slate-700 px-2 py-0.5 rounded font-bold">已停用</span>}
    </>
  );
}

function LoadError({ message, onRetry }: { message: string; onRetry: () => void | Promise<void> }) {
  return (
    <div role="alert" className="flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
      <span className="flex items-center gap-2"><AlertTriangle className="h-4 w-4 shrink-0" />{message}</span>
      <button type="button" onClick={() => void onRetry()} className="inline-flex items-center gap-1 font-bold underline" data-testid="button-retry"><RefreshCw className="h-3.5 w-3.5" />重試</button>
    </div>
  );
}

function WorkspaceSkeleton() {
  return <div className="space-y-4"><div className="h-28 rounded-2xl bg-muted animate-pulse" /><div className="h-64 rounded-2xl bg-muted animate-pulse" /></div>;
}

const TAB_ICON: Record<CourseTab, React.ElementType> = { basic: Edit, lessons: Layers, sales: Tag, cohorts: CalendarDays, students: Users };

function CourseWorkspace({ course, tab, onTab, onSaved, editable }: { course: Course; tab: CourseTab; onTab: (t: CourseTab) => void; onSaved: (c: Course) => void; editable: boolean }) {
  const tabs = courseTabsForRole(editable ? "admin" : "sub_admin");
  const [bookingVersion, setBookingVersion] = React.useState(0);
  const tabRefs = React.useRef<Record<string, HTMLButtonElement | null>>({});
  const onKey = (e: React.KeyboardEvent, idx: number) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const next = tabs[(idx + (e.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length];
    onTab(next.id);
    tabRefs.current[next.id]?.focus();
  };
  return (
    <div className="space-y-6" data-testid={`workspace-course-${course.slug}`}>
      <div>
        <Link href="/admin/courses" className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-primary" data-testid="link-back-course-center">
          <ArrowLeft className="h-4 w-4" />課程中心
        </Link>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <h1 className="text-2xl sm:text-3xl font-display font-bold" data-testid="text-workspace-title">{course.title}</h1>
          <span className="font-mono text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded">{course.slug}</span>
          <StatusChips course={course} />
        </div>
        {course.subtitle && <p className="mt-1 text-sm text-muted-foreground">{course.subtitle}</p>}
      </div>

      <div role="tablist" aria-label="課程工作區" className="flex gap-1 overflow-x-auto border-b border-border">
        {tabs.map((t, idx) => {
          const Icon = TAB_ICON[t.id];
          const active = t.id === tab;
          return (
            <button key={t.id} ref={(el) => { tabRefs.current[t.id] = el; }} role="tab" id={`tab-${t.id}`} aria-selected={active} aria-controls={`panel-${t.id}`}
              tabIndex={active ? 0 : -1} onKeyDown={(e) => onKey(e, idx)} onClick={() => onTab(t.id)} data-testid={`tab-course-${t.id}`}
              className={`relative inline-flex shrink-0 items-center gap-1.5 px-4 py-2.5 text-sm font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-t-lg ${active ? "text-primary" : "text-muted-foreground hover:text-foreground"}`}>
              <Icon className="h-4 w-4" />{t.label}
              {active && <motion.span layoutId="course-tab-underline" className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-primary" />}
            </button>
          );
        })}
      </div>

      <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
        {tab === "basic" && (
          <div className="space-y-6">
            <CourseSetupChecklist course={course} onTab={onTab} />
            <CourseBasicForm course={course} onSaved={onSaved} />
            <CourseAccessLevelsManager course={course} />
          </div>
        )}
        {tab === "lessons" && <CourseLessonsPanel course={course} />}
        {tab === "sales" && (
          <div className="space-y-6">
            <CourseSalesOverview courseSlug={course.slug} courseTitle={course.title} />
            {editable && <CourseSeminarSetting key={course.slug} courseSlug={course.slug} courseTitle={course.title} />}
            <VoucherRedemptionSetting key={course.id} courseId={course.id} />
            <LegacyUpsellEditor course={course} onSaved={onSaved} />
          </div>
        )}
        {tab === "cohorts" && (
          <div className="space-y-3">
            {!editable && <VoucherRedemptionSetting key={course.id} courseId={course.id} />}
            <div className="flex justify-end">
              <Link href={`/admin/cohorts?courseId=${course.id}`} className="text-sm font-medium text-primary hover:underline" data-testid="link-cohorts-overview">在全課程排程（跨課程）開啟</Link>
            </div>
            <CohortsManager scopeCourseId={course.id} embedded refreshVersion={bookingVersion} />
            <AdminCourseVouchers key={course.id} courseId={course.id} courseTitle={course.title} onBooked={() => setBookingVersion(v => v + 1)} />
          </div>
        )}
        {tab === "students" && <CourseStudentsPanel key={course.id} courseId={course.id} courseSlug={course.slug} />}
      </div>
    </div>
  );
}

function CourseLessonsPanel({ course }: { course: Course }) {
  const [lessons, setLessons] = React.useState<CourseLessonOption[] | null>(null);
  const [err, setErr] = React.useState<string | null>(null);
  const load = React.useCallback(async () => {
    setErr(null);
    try {
      const r = await fetch("/api/admin/lessons", { credentials: "include" });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.message || "讀取單元失敗");
      setLessons((Array.isArray(d) ? d : []).filter((l: CourseLessonOption) => l.courseId === course.id));
    } catch (e) { setErr(e instanceof Error ? e.message : "讀取單元失敗"); }
  }, [course.id]);
  React.useEffect(() => { void load(); }, [load]);

  return (
    <section className="space-y-4" aria-labelledby="lessons-h">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="lessons-h" className="text-lg font-display font-bold">課程單元 {lessons && <span className="text-sm font-normal text-muted-foreground">（{lessons.length} 堂）</span>}</h2>
        <div className="flex gap-2">
          <Link href={`/admin/lessons?courseId=${course.id}`} className="rounded-xl border border-border px-3 py-2 text-sm font-medium hover:bg-muted" data-testid="link-lessons-reorder">管理排序與刪除</Link>
          <Link href={`/admin/lessons/new?courseId=${course.id}`} className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3 py-2 text-sm font-bold text-white hover:bg-primary/90" data-testid="link-course-new-lesson"><Plus className="h-4 w-4" />新增單元</Link>
        </div>
      </div>
      {err && <LoadError message={err} onRetry={load} />}
      {!lessons && !err && <div className="h-40 rounded-2xl bg-muted animate-pulse" />}
      {lessons && lessons.length === 0 && <p className="rounded-2xl border border-dashed border-border py-10 text-center text-sm text-muted-foreground">這門課還沒有單元。</p>}
      {lessons && lessons.length > 0 && (
        <ol className="divide-y divide-border rounded-2xl border border-border bg-card">
          {[...lessons].sort((a, b) => a.lessonNumber - b.lessonNumber).map((l) => (
            <li key={l.id} className="flex items-center gap-3 px-4 py-3" data-testid={`row-course-lesson-${l.id}`}>
              <span className="w-8 shrink-0 text-center text-sm font-bold tabular-nums text-primary">{l.lessonNumber}</span>
              <span className="min-w-0 flex-1 truncate text-sm">{l.title}</span>
              {l.isPublic && <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[11px] font-bold text-emerald-700">公開</span>}
              <span className="text-xs text-muted-foreground">{l.unlocked ? "已開放" : "未開放"}</span>
              <Link href={`/admin/lessons/${l.id}?courseId=${course.id}`} className="rounded-lg px-2 py-1 text-xs font-bold text-primary hover:bg-primary/10" aria-label={`編輯 ${l.title}`} data-testid={`link-edit-lesson-${l.id}`}>編輯</Link>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function courseBody(form: BasicForm, upsellPriceUsd?: number | null) {
  return {
    slug: form.slug.trim(),
    title: form.title.trim(),
    subtitle: form.subtitle.trim() || null,
    description: form.description.trim() || null,
    coverImageUrl: form.coverImageUrl.trim() || null,
    landingUrl: form.landingUrl.trim() || null,
    comingSoon: form.comingSoon,
    comingSoonMessage: form.comingSoonMessage.trim() || null,
    sortOrder: Number(form.sortOrder),
    isActive: form.isActive,
    upsellPriceUsd,
  };
}

type BasicForm = { slug: string; title: string; subtitle: string; description: string; coverImageUrl: string; landingUrl: string; comingSoon: boolean; comingSoonMessage: string; sortOrder: number; isActive: boolean };
function toForm(c: Course | null): BasicForm {
  return {
    slug: c?.slug || "", title: c?.title || "", subtitle: c?.subtitle || "", description: c?.description || "",
    coverImageUrl: c?.coverImageUrl || "", landingUrl: c?.landingUrl || "", comingSoon: c?.comingSoon ?? false,
    comingSoonMessage: c?.comingSoonMessage || "", sortOrder: c?.sortOrder ?? 0, isActive: c?.isActive ?? true,
  };
}

async function putCourse(course: Course, body: Partial<ReturnType<typeof courseBody>> & { crossCourseUpsellEnabled?: boolean }): Promise<Course> {
  const res = await fetch(`/api/admin/courses/${course.id}`, { method: "PUT", headers: { "Content-Type": "application/json" }, credentials: "include", body: JSON.stringify(body) });
  const d = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(d.message || "儲存失敗");
  return d && typeof d.id === "number" ? { ...course, ...d } : { ...course, ...body } as Course;
}

function BasicFields({ form, setForm, isNew }: { form: BasicForm; setForm: (f: BasicForm) => void; isNew: boolean }) {
  const inp = "w-full px-3 py-2 rounded-xl border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/30";
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <label htmlFor="course-slug" className="block text-sm font-medium mb-1">代碼 (slug) <span className="text-xs text-muted-foreground font-normal">例如 vibecoding、ai-video，建立後不可修改</span></label>
        <input id="course-slug" data-testid="input-course-slug" value={form.slug} disabled={!isNew}
          onChange={(e) => setForm({ ...form, slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "") })} className={inp + " font-mono disabled:bg-muted/50"} />
      </div>
      <Field id="course-title" label="標題"><input id="course-title" data-testid="input-course-title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className={inp} /></Field>
      <Field id="course-subtitle" label="副標題"><input id="course-subtitle" value={form.subtitle} onChange={(e) => setForm({ ...form, subtitle: e.target.value })} className={inp} /></Field>
      <div className="sm:col-span-2"><Field id="course-desc" label="說明"><textarea id="course-desc" rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className={inp} /></Field></div>
      <CoverField value={form.coverImageUrl} onChange={(url) => setForm({ ...form, coverImageUrl: url })} inputClass={inp} />
      <Field id="course-landing" label="未購買時導向 URL (landing)"><input id="course-landing" value={form.landingUrl} placeholder="/course/vibecoding 或完整 URL" onChange={(e) => setForm({ ...form, landingUrl: e.target.value })} className={inp} /></Field>
      <Field id="course-sort" label="排序"><input id="course-sort" type="number" value={form.sortOrder} onChange={(e) => setForm({ ...form, sortOrder: Number(e.target.value) })} className={inp} /></Field>
      <div className="space-y-2 sm:pt-6">
        <label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} className="w-4 h-4" data-testid="checkbox-course-active" /><span className="text-sm">啟用</span></label>
        <label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={form.comingSoon} onChange={(e) => setForm({ ...form, comingSoon: e.target.checked })} className="w-4 h-4" /><span className="text-sm">課程準備中（顯示提示）</span></label>
      </div>
      {form.comingSoon && (
        <div className="sm:col-span-2"><Field id="course-cs-msg" label="準備中提示文字"><input id="course-cs-msg" value={form.comingSoonMessage} placeholder="課程內容準備中，敬請期待。" onChange={(e) => setForm({ ...form, comingSoonMessage: e.target.value })} className={inp} /></Field></div>
      )}
    </div>
  );
}

/**
 * Cover image: pick a file and it is uploaded, or paste an address. Uploading reuses the
 * admin image endpoint the articles editor already uses.
 */
export function CoverField({ value, onChange, inputClass }: { value: string; onChange: (url: string) => void; inputClass: string }) {
  const [busy, setBusy] = React.useState(false);
  const [err, setErr] = React.useState<string | null>(null);
  async function upload(file: File | undefined) {
    if (!file) return;
    setErr(null);
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) { setErr("請選擇 JPG、PNG 或 WebP 圖片。"); return; }
    if (file.size > 5 * 1024 * 1024) { setErr("圖片請小於 5MB。"); return; }
    setBusy(true);
    try {
      const res = await fetch("/api/admin/announcements/images", { method: "POST", headers: { "Content-Type": file.type }, credentials: "include", body: file });
      const d = await res.json().catch(() => ({}));
      if (!res.ok || !d.url) throw new Error(d.message || "上傳失敗");
      onChange(d.url);
    } catch (e) { setErr(e instanceof Error ? e.message : "上傳失敗"); }
    finally { setBusy(false); }
  }
  return (
    <div>
      <label htmlFor="course-cover" className="block text-sm font-medium mb-1">封面圖</label>
      <div className="flex items-center gap-2">
        {value && <img src={value} alt="" className="h-10 w-16 shrink-0 rounded-lg border border-border object-cover" />}
        <input id="course-cover" value={value} placeholder="上傳圖片，或貼上圖片網址" onChange={(e) => onChange(e.target.value)} className={inputClass + " min-w-0"} />
        <label className={"shrink-0 cursor-pointer rounded-xl border border-border px-3 py-2 text-sm font-medium hover:bg-muted" + (busy ? " pointer-events-none opacity-60" : "")} data-testid="button-upload-cover">
          {busy ? "上傳中…" : "上傳"}
          <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => { void upload(e.target.files?.[0]); e.target.value = ""; }} />
        </label>
      </div>
      {err && <p role="alert" className="mt-1 text-xs text-red-600">{err}</p>}
    </div>
  );
}

/**
 * What is still missing before a course is ready to sell. Shown until the parts this page
 * can check are done; the sale plans live on another page, so that step is a link only.
 */
function CourseSetupChecklist({ course, onTab }: { course: Course; onTab: (t: CourseTab) => void }) {
  const [lessonCount, setLessonCount] = React.useState<number | null>(null);
  React.useEffect(() => {
    let alive = true;
    fetch("/api/admin/lessons", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => { if (alive) setLessonCount((Array.isArray(d) ? d : []).filter((l: CourseLessonOption) => l.courseId === course.id).length); })
      .catch(() => { if (alive) setLessonCount(null); });
    return () => { alive = false; };
  }, [course.id]);
  if (lessonCount === null) return null;
  const steps: Array<{ label: string; note: string; done: boolean | null; tab: CourseTab }> = [
    { label: "放上封面圖", note: "課程列表和課程卡片會用到", done: Boolean(course.coverImageUrl), tab: "basic" },
    { label: "新增課程單元", note: lessonCount > 0 ? `目前 ${lessonCount} 堂` : "還沒有任何單元", done: lessonCount > 0, tab: "lessons" },
    { label: "設定銷售方案與價格", note: "系統不會自動建立方案，請到銷售方案確認", done: null, tab: "sales" },
    { label: "取消「課程準備中」", note: "取消後學員才看得到課程內容", done: !course.comingSoon, tab: "basic" },
  ];
  if (steps.every((step) => step.done !== false)) return null;
  return (
    <section className="rounded-2xl border border-amber-200 bg-amber-50/60 p-5" aria-labelledby="setup-h" data-testid="course-setup-checklist">
      <h2 id="setup-h" className="text-base font-display font-bold">{course.comingSoon || lessonCount === 0 ? "這門課還沒準備好，接下來要做這幾件事" : "這門課還有地方可以補上"}</h2>
      <ol className="mt-3 space-y-2">
        {steps.map((step, i) => (
          <li key={step.label} className="flex items-start gap-3 text-sm">
            <span className={"mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold " + (step.done ? "bg-emerald-500 text-white" : "bg-white text-muted-foreground border border-border")}>{step.done ? "✓" : i + 1}</span>
            <span className="min-w-0 flex-1">
              <span className={"font-bold " + (step.done ? "text-muted-foreground line-through" : "text-foreground")}>{step.label}</span>
              <span className="ml-2 text-xs text-muted-foreground">{step.note}</span>
            </span>
            {!step.done && <button type="button" onClick={() => onTab(step.tab)} className="shrink-0 text-xs font-bold text-primary hover:underline">{step.tab === "basic" ? "在下方設定" : "前往"}</button>}
          </li>
        ))}
      </ol>
    </section>
  );
}

function CourseBasicForm({ course, onSaved }: { course: Course; onSaved: (c: Course) => void }) {
  const [form, setForm] = React.useState<BasicForm>(() => toForm(course));
  const [saving, setSaving] = React.useState(false);
  const [err, setErr] = React.useState<string | null>(null);
  const [msg, setMsg] = React.useState<string | null>(null);
  React.useEffect(() => { setForm(toForm(course)); }, [course.id]); // eslint-disable-line react-hooks/exhaustive-deps

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!form.title.trim()) { setErr("請填寫標題。"); return; }
    setSaving(true); setErr(null); setMsg(null);
    try {
      // Omit sales fields so stale metadata forms cannot overwrite another admin's price.
      const saved = await putCourse(course, courseBody(form));
      onSaved(saved); setMsg("已儲存基本設定。");
    } catch (e2) { setErr(e2 instanceof Error ? e2.message : "儲存失敗"); }
    finally { setSaving(false); }
  }

  return (
    <form onSubmit={save} className="rounded-2xl border border-border bg-card p-5 space-y-4" aria-labelledby="basic-h" data-testid="form-course-basic">
      <h2 id="basic-h" className="text-lg font-display font-bold">基本設定</h2>
      <BasicFields form={form} setForm={(f) => { setForm(f); setMsg(null); }} isNew={false} />
      {err && <div role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{err}</div>}
      {msg && <div role="status" className="rounded-xl border border-primary/20 bg-primary/5 px-3 py-2 text-sm" data-testid="status-course-saved">{msg}</div>}
      <div className="flex justify-end">
        <button type="submit" disabled={saving} data-testid="button-save-course-basic" className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary text-white text-sm font-bold hover:bg-primary/90 disabled:opacity-50">
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}儲存基本設定
        </button>
      </div>
    </form>
  );
}

import { VoucherRedemptionSetting } from "../../components/admin/voucher-redemption-setting";

function LegacyUpsellEditor({ course, onSaved }: { course: Course; onSaved: (c: Course) => void }) {
  const [enabled, setEnabled] = React.useState(course.crossCourseUpsellEnabled !== false);
  React.useEffect(() => { setEnabled(course.crossCourseUpsellEnabled !== false); }, [course.id, course.crossCourseUpsellEnabled]);
  const [value, setValue] = React.useState(typeof course.upsellPriceUsd === "number" ? String(course.upsellPriceUsd) : "");
  const [saving, setSaving] = React.useState(false);
  const [err, setErr] = React.useState<string | null>(null);
  const [msg, setMsg] = React.useState<string | null>(null);
  React.useEffect(() => { setValue(typeof course.upsellPriceUsd === "number" ? String(course.upsellPriceUsd) : ""); }, [course.id, course.upsellPriceUsd]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = value.trim();
    const n = trimmed === "" ? null : Number(trimmed);
    if (n !== null && (!Number.isFinite(n) || n < 0)) { setErr("請輸入 0 以上的金額，或留空使用預設。"); return; }
    setSaving(true); setErr(null); setMsg(null);
    try {
      const saved = await putCourse(course, { upsellPriceUsd: n, crossCourseUpsellEnabled: enabled });
      onSaved(saved); setMsg(enabled ? "已開放跨課加購，並儲存加購價。" : "已關閉跨課加購；既有權限與訂單不受影響。");
    } catch (e2) { setErr(e2 instanceof Error ? e2.message : "儲存失敗"); }
    finally { setSaving(false); }
  }

  return (
    <details className="rounded-2xl border border-dashed border-border bg-card p-5 group" data-testid="panel-legacy-upsell">
      <summary className="cursor-pointer list-none text-sm font-bold flex items-center justify-between gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded">
        <span>跨課加購設定（USD，與上方 TWD 方案是不同機制）{course.crossCourseUpsellEnabled === false ? " · 已關閉" : " · 已開放"}</span>
        <span className="text-xs font-normal text-muted-foreground">目前 {course.upsellPriceUsd == null ? "未設定（預設 $99）" : `$${course.upsellPriceUsd}`}</span>
      </summary>
      <form onSubmit={save} className="mt-4 space-y-3">
        <label className="flex items-center gap-3 text-sm font-bold">
          <input type="checkbox" checked={enabled} onChange={e => { setEnabled(e.target.checked); setMsg(null); }} data-testid="checkbox-cross-course-upsell" className="h-5 w-5 accent-primary" />
          允許其他課程學員加購本課程
        </label>
        <p className="text-xs text-muted-foreground">取消勾選並儲存後，停止新的跨課加購。一般銷售方案、已購學員權限與既有訂單不受影響。</p>
        <p className="text-xs leading-relaxed text-muted-foreground">已購其他課程的學員在「我的課程」加購此課程時看到的 USD 優惠價。這與 TWD 方案售價是不同流程。留空使用預設 $99；設定 0 代表既有學員可免費開通。</p>
        <label htmlFor="legacy-upsell-usd" className="block text-sm font-medium">加購價（USD）</label>
        <input id="legacy-upsell-usd" type="number" min="0" step="0.01" value={value} onChange={(e) => { setValue(e.target.value); setMsg(null); }} placeholder="留空則使用預設 $99"
          data-testid="input-legacy-upsell-usd" className="w-full max-w-xs px-3 py-2 rounded-xl border border-border bg-background text-sm" />
        {err && <div role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{err}</div>}
        {msg && <div role="status" className="rounded-xl border border-primary/20 bg-primary/5 px-3 py-2 text-sm">{msg}</div>}
        <button type="submit" disabled={saving} data-testid="button-save-legacy-upsell" className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-border text-sm font-bold hover:bg-muted disabled:opacity-50">
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}儲存跨課加購設定
        </button>
      </form>
    </details>
  );
}

function CourseFormDialog({ onClose, onSaved }: { onClose: () => void; onSaved: (c: Course) => void }) {
  const [form, setForm] = React.useState<BasicForm>(() => toForm(null));
  const [saving, setSaving] = React.useState(false);
  const [err, setErr] = React.useState<string | null>(null);
  React.useEffect(() => {
    const onEsc = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onEsc);
    return () => window.removeEventListener("keydown", onEsc);
  }, [onClose]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true); setErr(null);
    try {
      const res = await fetch("/api/admin/courses", { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "include", body: JSON.stringify(courseBody(form, null)) });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.message || "建立失敗");
      onSaved({ ...d, slug: d.slug || form.slug.trim() });
    } catch (e2) { setErr(e2 instanceof Error ? e2.message : "網路錯誤"); }
    finally { setSaving(false); }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} aria-hidden="true" />
      <form onSubmit={save} role="dialog" aria-modal="true" aria-labelledby="new-course-h" className="relative bg-card rounded-2xl shadow-xl w-full max-w-xl max-h-[90vh] overflow-y-auto p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 id="new-course-h" className="text-lg font-bold">新增課程</h2>
          <button type="button" onClick={onClose} className="p-1 hover:bg-muted rounded" aria-label="關閉"><X className="w-5 h-5" /></button>
        </div>
        <BasicFields form={form} setForm={setForm} isNew />
        <p className="text-xs text-muted-foreground">建立後會進入這門課的工作區，上面會列出接下來要做的事（單元、方案、開放）。系統不會自動建立任何方案或價格。</p>
        {err && <div role="alert" className="text-sm text-red-600 bg-red-50 rounded-xl px-3 py-2">{err}</div>}
        <div className="flex gap-3 pt-2">
          <button type="button" onClick={onClose} className="flex-1 px-4 py-2.5 rounded-xl border border-border text-sm font-medium hover:bg-muted/50">取消</button>
          <button type="submit" disabled={saving || !form.slug || !form.title} data-testid="button-submit-new-course" className="flex-1 px-4 py-2.5 rounded-xl bg-primary text-white text-sm font-bold hover:bg-primary/90 disabled:opacity-50 inline-flex items-center justify-center gap-2">
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}建立課程
          </button>
        </div>
      </form>
    </div>
  );
}

function Field({ id, label, children }: { id: string; label: string; children: React.ReactNode }) {
  return <div><label htmlFor={id} className="block text-sm font-medium mb-1">{label}</label>{children}</div>;
}

function CourseAccessLevelsManager({ course }: { course: Course }) {
  const [levels, setLevels] = React.useState<CourseAccessLevel[]>([]);
  const [lessons, setLessons] = React.useState<CourseLessonOption[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [editorLevel, setEditorLevel] = React.useState<CourseAccessLevel | null | undefined>(undefined);
  const [archivingId, setArchivingId] = React.useState<number | null>(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [levelsResponse, lessonsResponse] = await Promise.all([
        fetch(`/api/admin/courses/${course.id}/access-levels`, { credentials: "include" }),
        fetch("/api/admin/lessons", { credentials: "include" }),
      ]);
      const [levelsData, lessonsData] = await Promise.all([
        levelsResponse.json().catch(() => ({})),
        lessonsResponse.json().catch(() => ({})),
      ]);
      if (!levelsResponse.ok) throw new Error(levelsData.message || "讀取課程權限等級失敗");
      if (!lessonsResponse.ok) throw new Error(lessonsData.message || "讀取課程單元失敗");
      setLevels(Array.isArray(levelsData) ? levelsData : []);
      setLessons((Array.isArray(lessonsData) ? lessonsData : []).filter((lesson) => lesson.courseId === course.id));
    } catch (e) {
      setError(e instanceof Error ? e.message : "讀取失敗");
    } finally {
      setLoading(false);
    }
  }, [course.id]);

  React.useEffect(() => {
    load();
  }, [load]);

  async function archiveLevel(level: CourseAccessLevel) {
    if (!confirm(`確定要封存「${level.title}」嗎？封存後不會撤銷已購買學員的既有權益。`)) return;
    setArchivingId(level.id);
    setError(null);
    try {
      const response = await fetch(`/api/admin/courses/${course.id}/access-levels/${level.id}/archive`, {
        method: "POST",
        credentials: "include",
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || "封存失敗");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "封存失敗");
    } finally {
      setArchivingId(null);
    }
  }

  return (
    <section className="rounded-xl border border-border bg-muted/20 p-4 space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h4 className="text-sm font-bold flex items-center gap-2">
            <LockKeyhole className="w-4 h-4 text-primary" />
            課程權限等級
          </h4>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            選取此課程的既有單元建立可販售權限。修改或封存只影響未來購買，不會變更現有學員的權益、進度或既有課程內容。
          </p>
        </div>
        <button
          type="button"
          onClick={() => setEditorLevel(null)}
          disabled={loading}
          className="shrink-0 inline-flex items-center gap-1 rounded-lg bg-primary px-2.5 py-1.5 text-xs font-bold text-white disabled:opacity-50"
        >
          <Plus className="w-3.5 h-3.5" />
          新增等級
        </button>
      </div>

      {error && <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">{error}</div>}

      {loading ? (
        <div className="flex items-center gap-2 py-3 text-xs text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> 載入權限與可選單元…
        </div>
      ) : levels.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border px-3 py-4 text-center text-xs text-muted-foreground">
          尚未設定課程權限等級。未設定不會影響既有課程或學員。
        </p>
      ) : (
        <div className="space-y-2">
          {levels.map((level) => (
            <div key={level.id} className="rounded-lg border border-border bg-background p-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-bold text-sm">{level.title}</span>
                    <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">{level.code}</span>
                    {level.archivedAt ? (
                      <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-bold text-slate-700">已封存</span>
                    ) : !level.isActive ? (
                      <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">未啟用</span>
                    ) : (
                      <span className="rounded bg-green-100 px-1.5 py-0.5 text-[10px] font-bold text-green-700">啟用中</span>
                    )}
                  </div>
                  {level.description && <p className="mt-1 text-xs text-muted-foreground">{level.description}</p>}
                  <p className="mt-1.5 text-xs text-muted-foreground">已選 {level.lessonIds.length} / {lessons.length} 堂可選單元</p>
                </div>
                <div className="flex shrink-0 gap-1">
                  <button
                    type="button"
                    onClick={() => setEditorLevel(level)}
                    disabled={!!level.archivedAt}
                    className="rounded-lg px-2 py-1 text-xs text-primary hover:bg-primary/10 disabled:opacity-40"
                  >
                    編輯
                  </button>
                  {!level.archivedAt && (
                    <button
                      type="button"
                      onClick={() => archiveLevel(level)}
                      disabled={archivingId === level.id}
                      className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-muted-foreground hover:bg-muted disabled:opacity-50"
                    >
                      {archivingId === level.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <Archive className="h-3 w-3" />}
                      封存
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {editorLevel !== undefined && (
        <AccessLevelEditor
          course={course}
          level={editorLevel}
          lessons={lessons}
          onClose={() => setEditorLevel(undefined)}
          onSaved={async () => {
            await load();
            setEditorLevel(undefined);
          }}
        />
      )}
    </section>
  );
}

function AccessLevelEditor({
  course,
  level,
  lessons,
  onClose,
  onSaved,
}: {
  course: Course;
  level: CourseAccessLevel | null;
  lessons: CourseLessonOption[];
  onClose: () => void;
  onSaved: () => void | Promise<void>;
}) {
  const isNew = level === null;
  const [form, setForm] = React.useState({
    code: level?.code || "",
    title: level?.title || "",
    description: level?.description || "",
    lessonIds: level?.lessonIds || [],
    isActive: level?.isActive ?? true,
  });
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const selectedIds = new Set(form.lessonIds);
  const toggleLesson = (lessonId: number) => {
    setForm((current) => ({
      ...current,
      lessonIds: current.lessonIds.includes(lessonId)
        ? current.lessonIds.filter((id) => id !== lessonId)
        : [...current.lessonIds, lessonId],
    }));
  };

  async function save() {
    const code = form.code.trim();
    const title = form.title.trim();
    if (!/^[a-z0-9-]+$/.test(code)) {
      setError("權限代碼只能使用小寫英數字與連字號。");
      return;
    }
    if (!title) {
      setError("請填寫權限等級標題。");
      return;
    }
    if (form.lessonIds.length === 0) {
      setError("請至少選擇一堂本課程單元。");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const response = await fetch(
        isNew
          ? `/api/admin/courses/${course.id}/access-levels`
          : `/api/admin/courses/${course.id}/access-levels/${level!.id}`,
        {
          method: isNew ? "POST" : "PUT",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            code,
            title,
            description: form.description.trim() || null,
            lessonIds: form.lessonIds,
            isActive: form.isActive,
          }),
        },
      );
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || "儲存失敗");
      await onSaved();
    } catch (e) {
      setError(e instanceof Error ? e.message : "儲存失敗");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative flex max-h-[90vh] w-full max-w-xl flex-col rounded-2xl bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-bold">{isNew ? "新增課程權限等級" : `編輯：${level!.title}`}</h3>
          <button type="button" onClick={onClose} className="rounded p-1 hover:bg-muted" aria-label="關閉">
            <X className="h-5 w-5" />
          </button>
        </div>
        <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
          儲存後只會套用到未來購買此權限等級的方案；不會重新對應舊方案，也不會撤銷或變更任何現有學員權益。
        </p>

        <div className="mt-4 min-h-0 space-y-4 overflow-y-auto pr-1">
          <Row label="權限代碼">
            <input
              value={form.code}
              onChange={(e) => setForm({ ...form, code: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "") })}
              placeholder="starter"
              className="w-full rounded-xl border border-border px-3 py-2 font-mono text-sm"
            />
          </Row>
          <Row label="權限名稱">
            <input
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="入門方案"
              className="w-full rounded-xl border border-border px-3 py-2 text-sm"
            />
          </Row>
          <Row label="說明（選填）">
            <textarea
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              rows={2}
              className="w-full rounded-xl border border-border px-3 py-2 text-sm"
            />
          </Row>
          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="text-sm font-medium">可觀看單元</label>
              <span className="text-xs font-bold text-primary">已選 {form.lessonIds.length} / {lessons.length} 堂</span>
            </div>
            {lessons.length === 0 ? (
              <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">此課程尚無可選單元，請先建立課程單元。</p>
            ) : (
              <div className="max-h-52 space-y-1 overflow-y-auto rounded-xl border border-border p-2">
                {lessons.map((lesson) => (
                  <label key={lesson.id} className="flex cursor-pointer items-center gap-3 rounded-lg px-2 py-2 hover:bg-muted">
                    <input type="checkbox" checked={selectedIds.has(lesson.id)} onChange={() => toggleLesson(lesson.id)} className="h-4 w-4" />
                    <span className="min-w-0 flex-1 text-sm"><span className="mr-2 text-xs text-muted-foreground">第 {lesson.lessonNumber} 堂</span>{lesson.title}</span>
                    {lesson.isPublic && <span className="text-[10px] text-muted-foreground">公開</span>}
                  </label>
                ))}
              </div>
            )}
          </div>
          <label className="flex cursor-pointer items-center gap-2">
            <input type="checkbox" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} className="h-4 w-4" />
            <span className="text-sm">啟用此權限等級</span>
          </label>
          {error && <div className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-600">{error}</div>}
        </div>

        <div className="mt-5 flex gap-3">
          <button type="button" onClick={onClose} disabled={saving} className="flex-1 rounded-xl border border-border px-4 py-2.5 text-sm font-medium">取消</button>
          <button type="button" onClick={save} disabled={saving || lessons.length === 0} className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50">
            {saving && <Loader2 className="h-4 w-4 animate-spin" />} 儲存
          </button>
        </div>
      </div>
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-sm font-medium mb-1">{label}</label>
      {children}
    </div>
  );
}
