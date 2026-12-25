import React from "react";
import { Link } from "wouter";
import { BookOpen, Plus, Search } from "lucide-react";
import { apiJson } from "@/lib/cohorts";
import { formatPlanPrice } from "@/components/products/plan-editor";
import { STATE_LABEL, coursePrice, courseState, newCourseSlug, type CourseState, type NewCourse, type ProductLike } from "@/lib/student-new";
import { ErrorBox, Field, StateTag, errorText, inputClass, plainButton, primaryButton, useLeaveGuard } from "./shared";

const FILTERS: Array<"all" | CourseState> = ["all", "draft", "soon", "open", "stopped"];

export function CourseList({ courses, products, onCreated }: { courses: NewCourse[]; products: ProductLike[] | null; onCreated: (slug: string) => void }) {
  const [creating, setCreating] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const [filter, setFilter] = React.useState<"all" | CourseState>("all");
  const text = query.trim().toLowerCase();
  const shown = courses.filter((course) => (filter === "all" || courseState(course) === filter)
    && (!text || `${course.title} ${course.subtitle ?? ""} ${course.slug}`.toLowerCase().includes(text)));

  return (
    <div className="space-y-5" data-testid="student-new-list">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-display font-bold">所有課程</h1>
          <p className="mt-1 text-sm text-muted-foreground">新建課後台（試用）。跟舊的課程中心用同一份資料，兩邊改都算數。</p>
        </div>
        {!creating && <button type="button" className={primaryButton} onClick={() => setCreating(true)} data-testid="button-new-course"><Plus className="h-4 w-4" aria-hidden />新增課程</button>}
      </div>
      {creating && <NewCourseForm courses={courses} onCancel={() => setCreating(false)} onCreated={onCreated} />}

      <div className="flex flex-wrap items-center gap-3">
        <label className="relative min-w-0 flex-[1_1_220px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <input value={query} onChange={(event) => setQuery(event.target.value)} aria-label="搜尋課程" placeholder="搜尋課名" className={`${inputClass} pl-9`} />
        </label>
        <div className="flex flex-wrap gap-2" role="group" aria-label="依狀態篩選">
          {FILTERS.map((key) => {
            const count = key === "all" ? courses.length : courses.filter((course) => courseState(course) === key).length;
            if (key !== "all" && !count) return null;
            return <button key={key} type="button" aria-pressed={filter === key} onClick={() => setFilter(key)}
              className={`min-h-11 rounded-full border px-4 text-sm font-bold ${filter === key ? "border-primary bg-primary text-white" : "border-border bg-card hover:bg-muted"}`}>{key === "all" ? "全部" : STATE_LABEL[key]} {count}</button>;
          })}
        </div>
      </div>

      {shown.length === 0 ? <p className="rounded-2xl border border-dashed border-border py-10 text-center text-muted-foreground">{courses.length ? "找不到符合的課程，換個關鍵字或狀態試試。" : "還沒有課程，按右上角的「新增課程」開始。"}</p> : (
        <ul className="divide-y divide-border rounded-2xl border border-border bg-card">
          {shown.map((course) => {
            const price = products && coursePrice(products, course.slug);
            return (
              <li key={course.id} className="flex flex-wrap items-center gap-4 p-4" data-testid={`row-course-${course.slug}`}>
                {course.coverImageUrl
                  ? <img src={course.coverImageUrl} alt="" className="aspect-[16/10] w-24 shrink-0 rounded-lg border border-border object-cover sm:w-32" />
                  : <span className="flex aspect-[16/10] w-24 shrink-0 flex-col items-center justify-center rounded-lg bg-muted text-xs text-muted-foreground sm:w-32"><BookOpen className="mb-1 h-5 w-5" aria-hidden />還沒有封面</span>}
                <div className="min-w-0 flex-[1_1_180px]">
                  <div className="flex flex-wrap items-center gap-2"><h2 className="text-lg font-bold">{course.title}</h2><StateTag state={courseState(course)} /></div>
                  <p className="text-sm text-muted-foreground">{course.subtitle || "還沒寫一句話介紹"}</p>
                </div>
                <p className="flex-[1_1_150px] text-sm">
                  <b>{course.lessonCount}</b> 堂，<b>{course.enrollmentCount}</b> 位學員<br />
                  <span className="text-muted-foreground">{products === null ? "售價讀不到" : price ? `${formatPlanPrice(price.amount, price.currency)}${price.many ? " 起" : ""}` : "沒有上架中的方案"}</span>
                </p>
                <Link href={`/student-new?course=${encodeURIComponent(course.slug)}`} className={plainButton} aria-label={`編輯 ${course.title}`} data-testid={`link-edit-${course.slug}`}>{courseState(course) === "draft" ? "繼續編輯" : "編輯"}</Link>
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
  const [subtitle, setSubtitle] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [missing, setMissing] = React.useState(false);
  useLeaveGuard(!busy && !!(title.trim() || subtitle.trim()));

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!title.trim()) { setMissing(true); document.getElementById("new-course-title")?.focus(); return; }
    setBusy(true); setError(null);
    try {
      // isActive 沒送的話伺服器會直接公開，所以一定要明確送 false。
      const created = await apiJson<NewCourse>("/api/admin/courses", { method: "POST", body: JSON.stringify({
        slug: newCourseSlug(title, courses.map((course) => course.slug)), title: title.trim(), subtitle: subtitle.trim() || null,
        isActive: false, sortOrder: courses.reduce((max, course) => Math.max(max, course.sortOrder), 0) + 1,
      }) });
      onCreated(created.slug);
    } catch (e) { setError(errorText(e)); setBusy(false); }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4 rounded-2xl border border-primary/30 bg-card p-5" aria-label="新增課程" data-testid="form-new-course">
      <Field id="new-course-title" label="課名（必填）" error={missing && !title.trim() ? "請先填課名" : undefined}>
        <input autoFocus value={title} onChange={(event) => setTitle(event.target.value)} maxLength={120} placeholder="例：AI 客服實作班" className={inputClass} />
      </Field>
      <Field id="new-course-subtitle" label="一句話介紹" hint="學員在課程列表會看到，之後可以改。">
        <input value={subtitle} onChange={(event) => setSubtitle(event.target.value)} maxLength={120} className={inputClass} />
      </Field>
      {error && <ErrorBox message={error} />}
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={busy} className={primaryButton} data-testid="button-create-course">{busy ? "建立中…" : "建立草稿"}</button>
        <button type="button" disabled={busy} onClick={onCancel} className={plainButton}>取消</button>
        <p className="text-sm text-muted-foreground">先存成草稿，按下公開之前學員看不到。</p>
      </div>
    </form>
  );
}
