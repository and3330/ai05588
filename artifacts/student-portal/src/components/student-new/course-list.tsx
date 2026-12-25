import React from "react";
import { Link } from "wouter";
import { ChevronRight, Plus, Search } from "lucide-react";
import { apiJson } from "@/lib/cohorts";
import { formatPlanPrice } from "@/components/products/plan-editor";
import { STATE_LABEL, coursePrice, courseState, newCourseSlug, type CourseState, type NewCourse, type ProductLike } from "@/lib/student-new";
import { Cover, ErrorBox, Field, StateTag, errorText, inputClass, plainButton, primaryButton, useLeaveGuard } from "./shared";

const FILTERS: Array<"all" | CourseState> = ["all", "draft", "soon", "open", "stopped"];
/** 課程不多時一眼就看完，搜尋和篩選先不出現。 */
const TOOLS_FROM = 7;

export function CourseList({ courses, products, onCreated }: { courses: NewCourse[]; products: ProductLike[] | null; onCreated: (slug: string) => void }) {
  const [creating, setCreating] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const [filter, setFilter] = React.useState<"all" | CourseState>("all");
  const text = query.trim().toLowerCase();
  const shown = courses.filter((course) => (filter === "all" || courseState(course) === filter)
    && (!text || `${course.title} ${course.subtitle ?? ""} ${course.slug}`.toLowerCase().includes(text)));

  return (
    <div className="space-y-5" data-testid="student-new-list">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-display font-bold">所有課程</h1>
        {!creating && <button type="button" className={primaryButton} onClick={() => setCreating(true)} data-testid="button-new-course"><Plus className="h-4 w-4" aria-hidden />新增課程</button>}
      </div>
      {creating && <NewCourseForm courses={courses} onCancel={() => setCreating(false)} onCreated={onCreated} />}

      {courses.length >= TOOLS_FROM && (
        <div className="flex flex-wrap items-center gap-3" data-testid="list-tools">
          <label className="relative min-w-0 flex-[1_1_220px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <input value={query} onChange={(event) => setQuery(event.target.value)} aria-label="搜尋課程" placeholder="搜尋課名" className={`${inputClass} pl-9`} />
          </label>
          <select value={filter} onChange={(event) => setFilter(event.target.value as typeof filter)} aria-label="依狀態篩選" className={`${inputClass} !w-auto`}>
            {FILTERS.map((key) => {
              const count = key === "all" ? courses.length : courses.filter((course) => courseState(course) === key).length;
              return key !== "all" && !count ? null : <option key={key} value={key}>{key === "all" ? "全部狀態" : STATE_LABEL[key]}（{count}）</option>;
            })}
          </select>
        </div>
      )}

      {shown.length === 0 ? <p className="rounded-2xl border border-dashed border-border py-10 text-center text-muted-foreground">{courses.length ? "找不到符合的課程。" : "還沒有課程，先新增一門吧。"}</p> : (
        <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
          {shown.map((course) => {
            const price = products && coursePrice(products, course.slug);
            const facts = [`${course.lessonCount} 堂`, course.enrollmentCount > 0 && `${course.enrollmentCount} 位學員`, price && `${formatPlanPrice(price.amount, price.currency)}${price.many ? " 起" : ""}`].filter(Boolean);
            return (
              <li key={course.id} data-testid={`row-course-${course.slug}`}>
                <Link href={`/student-new?course=${encodeURIComponent(course.slug)}`} data-testid={`link-edit-${course.slug}`}
                  className="flex items-center gap-4 p-3 hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary sm:p-4">
                  <Cover url={course.coverImageUrl} title={course.title} className="w-20 sm:w-28" />
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-1"><span className="text-lg font-bold leading-snug">{course.title}</span><StateTag state={courseState(course)} /></span>
                    <span className="mt-1 block text-sm text-muted-foreground">{facts.join("・")}</span>
                  </span>
                  <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function NewCourseForm({ courses, onCancel, onCreated }: { courses: NewCourse[]; onCancel: () => void; onCreated: (slug: string) => void }) {
  const [title, setTitle] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [missing, setMissing] = React.useState(false);
  useLeaveGuard(!busy && !!title.trim());

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!title.trim()) { setMissing(true); document.getElementById("new-course-title")?.focus(); return; }
    setBusy(true); setError(null);
    try {
      // isActive 沒送的話伺服器會直接公開，所以一定要明確送 false。
      const created = await apiJson<NewCourse>("/api/admin/courses", { method: "POST", body: JSON.stringify({
        slug: newCourseSlug(title, courses.map((course) => course.slug)), title: title.trim(), subtitle: null,
        isActive: false, sortOrder: courses.reduce((max, course) => Math.max(max, course.sortOrder), 0) + 1,
      }) });
      onCreated(created.slug);
    } catch (e) { setError(errorText(e)); setBusy(false); }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4 rounded-2xl border border-primary/30 bg-card p-5" aria-label="新增課程" data-testid="form-new-course">
      <Field id="new-course-title" label="這門課叫什麼名字？" error={missing && !title.trim() ? "請先填課名" : undefined} hint="先存成草稿，公開之前學員看不到。">
        <input autoFocus value={title} onChange={(event) => setTitle(event.target.value)} maxLength={120} placeholder="例：AI 客服實作班" className={inputClass} />
      </Field>
      {error && <ErrorBox message={error} />}
      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={busy} className={primaryButton} data-testid="button-create-course">{busy ? "建立中…" : "建立草稿"}</button>
        <button type="button" disabled={busy} onClick={onCancel} className={plainButton}>取消</button>
      </div>
    </form>
  );
}
