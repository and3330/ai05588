import React from "react";
import { Link } from "wouter";
import { ArrowDown, ArrowLeft, ArrowUp, GripVertical, ListPlus, Plus } from "lucide-react";
import { CoverField } from "@/pages/admin/admin-courses";
import { apiJson } from "@/lib/cohorts";
import { courseWorkspaceHref } from "@/lib/course-center";
import { courseState, hasNumberGap, inCourse, levelsMissingLessons, moveItem, type AccessLevel, type NewCourse, type NewLesson, type ProductLike } from "@/lib/student-new";
import { BulkLessons, LessonEditor } from "./lesson-editor";
import { ErrorBox, Field, StateTag, errorText, iconButton, inputClass, plainButton, primaryButton, useLeaveGuard } from "./shared";

type Usage = { learners: number; lessons: { lessonId: number; deleteBlock: string | null }[] };
type Data = { lessons: NewLesson[]; levels: AccessLevel[]; usage: Usage };

async function loadData(courseId: number): Promise<Data> {
  const options = { cache: "no-store" } as const;
  const [lessons, levels, usage] = await Promise.all([
    apiJson<NewLesson[]>("/api/admin/lessons", options),
    apiJson<AccessLevel[]>(`/api/admin/courses/${courseId}/access-levels`, options),
    apiJson<Usage>(`/api/admin/courses/${courseId}/lesson-usage`, options),
  ]);
  return { lessons: inCourse(lessons, courseId), levels, usage };
}
const sameOrder = (a: NewLesson[], b: NewLesson[]) => a.length === b.length && a.every((lesson, index) => lesson.id === b[index].id);

export function CourseEditor({ course, products, onCourse }: { course: NewCourse; products: ProductLike[] | null; onCourse: (course: NewCourse) => void }) {
  const [data, setData] = React.useState<Data | null>(null);
  const [order, setOrder] = React.useState<NewLesson[] | null>(null);
  const [panel, setPanel] = React.useState<number | "new" | "bulk" | null>(null);
  const [panelDirty, setPanelDirty] = React.useState(false);
  const [infoDirty, setInfoDirty] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);
  const [drag, setDrag] = React.useState<number | null>(null);
  const [over, setOver] = React.useState<number | null>(null);

  const reload = React.useCallback(async () => {
    const next = await loadData(course.id);
    setData(next); setOrder(null);
    return next;
  }, [course.id]);
  const firstLoad = React.useCallback(() => { setError(null); reload().catch((e) => setError(errorText(e))); }, [reload]);
  React.useEffect(firstLoad, [firstLoad]);
  useLeaveGuard(panelDirty || infoDirty || order !== null);

  const saved = data?.lessons ?? [];
  const lessons = order ?? saved;
  const learners = data ? Math.max(data.usage.learners, course.enrollmentCount) : course.enrollmentCount;
  const state = courseState({ ...course, enrollmentCount: learners });
  const block = new Map(data?.usage.lessons.map((row) => [row.lessonId, row.deleteBlock]));
  const gaps = levelsMissingLessons(data?.levels ?? [], saved, products ?? []);

  function openPanel(next: typeof panel) {
    if (panelDirty && !window.confirm("這一堂還沒儲存，要放棄修改嗎？")) return;
    setPanelDirty(false); setPanel(next); setNotice(null);
  }
  async function afterSave(message: string) {
    setPanelDirty(false); setPanel(null); setNotice(message); setError(null);
    try { const next = await reload(); onCourse({ ...course, lessonCount: next.lessons.length }); }
    catch (e) { setError(`已經存好了，但重新讀取失敗：${errorText(e)}`); }
  }
  /** 所有會改資料的按鈕都走這裡：一次只做一件事，失敗就把原因留在畫面上。 */
  async function run(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true); setError(null); setNotice(null);
    try { await action(); } catch (e) { setError(errorText(e)); } finally { setBusy(false); }
  }
  function move(from: number, to: number) {
    if (panel !== null) { setError("先把打開的單元存好或收起來，再調整順序。"); return; }
    const next = moveItem(lessons, from, to);
    setOrder(sameOrder(next, saved) ? null : next);
  }
  const saveOrder = (next: NewLesson[]) => run(async () => {
    // 送出前再讀一次：重新編號要給齊這門課的全部單元，少一堂就會撞號。
    const fresh = await loadData(course.id);
    if (!sameOrder(fresh.lessons, saved)) {
      setData(fresh); setOrder(null);
      throw new Error("剛剛有別人改了這門課的單元，已經換成最新的清單，請重新排一次。");
    }
    if (fresh.usage.learners > 0 && !window.confirm(`這門課有 ${fresh.usage.learners} 位學員。學員要看完前一堂才能看下一堂，改順序後，有些人可能要先補看移到前面的單元。確定要改嗎？`)) return;
    await apiJson("/api/admin/lessons/reorder", { method: "PUT", body: JSON.stringify({ orderedIds: next.map((lesson) => lesson.id) }) });
    await reload(); setNotice("順序已儲存");
  });
  const remove = (lesson: NewLesson) => run(async () => {
    if (!window.confirm(`要刪除「${lesson.title}」嗎？影片連結、講義和投影片設定會一起刪掉，不能復原。`)) return;
    try { await apiJson(`/api/admin/lessons/${lesson.id}?onlyIfUnused=1`, { method: "DELETE" }); }
    catch (e) { await reload().catch(() => {}); throw e; }
    const next = await reload();
    setPanel(null); setPanelDirty(false);
    onCourse({ ...course, lessonCount: next.lessons.length }); setNotice(`已刪除「${lesson.title}」`);
  });
  const publish = (to: "open" | "soon" | "draft") => run(async () => {
    const fresh = await loadData(course.id);
    setData(fresh);
    if (to !== "open" && fresh.usage.learners > 0) throw new Error(`這門課已經有 ${fresh.usage.learners} 位學員，收回後他們也會看不到，所以不能改。`);
    if (to === "draft" && fresh.lessons.some((lesson) => lesson.isPublic)) throw new Error("請先關掉免費試看的單元，再收回成草稿。");
    if (to === "open" && !fresh.lessons.length) throw new Error("還沒有單元，先加至少一堂再公開。");
    const question = {
      open: `要公開「${course.title}」嗎？所有會員登入後都會在課程列表看到它。`,
      soon: `要讓「${course.title}」顯示成準備中嗎？會員看得到課名和介紹，但還不能買。`,
      draft: `要把「${course.title}」收回成草稿嗎？學員就看不到了。`,
    }[to];
    if (!window.confirm(question)) return;
    const row = await apiJson<NewCourse>(`/api/admin/courses/${course.id}`, { method: "PUT", body: JSON.stringify({ isActive: to !== "draft", comingSoon: to === "soon" }) });
    onCourse({ ...course, ...row }); setNotice({ open: "已公開", soon: "已顯示為準備中", draft: "已收回成草稿" }[to]);
  });

  const onSale = !!products?.some((product) => product.isActive && product.plans.some((plan) => plan.isActive && (plan.grantsCourseCodes ?? []).includes(course.slug)));
  const todo = [
    !course.coverImageUrl && "封面", !course.subtitle && "一句話介紹", data && !saved.length && "單元",
    saved.some((lesson) => !lesson.vimeoUrl && !lesson.googleSlidesUrl && !lesson.gammaUrl) && "有單元還沒放影片", products && !onSale && "上架中的方案",
  ].filter(Boolean);

  return (
    <div className="space-y-6" data-testid="student-new-editor">
      <div>
        <Link href="/student-new" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-bold text-primary"><ArrowLeft className="h-4 w-4" aria-hidden />所有課程</Link>
        <div className="flex flex-wrap items-center gap-3"><h1 className="text-2xl font-display font-bold">{course.title}</h1><StateTag state={state} /></div>
      </div>
      <div aria-live="polite" className="empty:hidden">{notice && <p className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm font-medium text-emerald-900" data-testid="notice">{notice}</p>}</div>
      {error && <ErrorBox message={error} onRetry={data ? undefined : firstLoad} />}

      <section className="flex flex-wrap items-center gap-3 rounded-2xl border border-border bg-card p-5" aria-label="公開狀態" data-testid="panel-publish">
        <div className="min-w-0 flex-[1_1_280px]">
          <p className="font-bold">{{ draft: "學員還看不到這門課", soon: "會員看得到課名，還不能買", open: "這門課已經公開", stopped: `這門課停用了，${learners} 位學員現在看不到` }[state]}</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {learners > 0 && course.isActive ? `已有 ${learners} 位學員，不能收回成草稿，免得買過的人看不到。` : todo.length ? `還沒準備好：${todo.join("、")}。` : "內容都齊了。"}
            {state !== "open" && " 公開後會出現在學員的課程列表；官網首頁和銷售頁還是要另外處理。"}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {state !== "open" && <button type="button" disabled={busy || !data || !saved.length} onClick={() => publish("open")} className={primaryButton} data-testid="button-publish">{state === "stopped" ? "重新公開" : "公開課程"}</button>}
          {state === "draft" && <button type="button" disabled={busy || !data} onClick={() => publish("soon")} className={plainButton}>先顯示準備中</button>}
          {course.isActive && learners === 0 && <button type="button" disabled={busy || !data} onClick={() => publish("draft")} className={plainButton} data-testid="button-unpublish">收回成草稿</button>}
          <Link href={courseWorkspaceHref(course.slug, "sales")} className={plainButton}>方案和價格（舊後台）</Link>
        </div>
      </section>

      <CourseInfo key={course.id} course={course} onDirty={setInfoDirty} onSaved={(row) => { onCourse({ ...course, ...row }); setNotice("基本資料已儲存"); }} />

      <section className="space-y-4" aria-labelledby="lessons-heading">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="lessons-heading" className="text-xl font-display font-bold">單元{data && <span className="ml-2 text-base font-normal text-muted-foreground">{saved.length} 堂</span>}</h2>
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={!data || busy || order !== null} onClick={() => openPanel("bulk")} className={plainButton} data-testid="button-bulk"><ListPlus className="h-4 w-4" aria-hidden />一次貼上多堂</button>
            <button type="button" disabled={!data || busy || order !== null} onClick={() => openPanel("new")} className={primaryButton} data-testid="button-new-lesson"><Plus className="h-4 w-4" aria-hidden />新增單元</button>
          </div>
        </div>

        {gaps.length > 0 && (
          <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950" data-testid="access-level-warning">
            <p className="font-bold">有些方案只開放指定的單元，新單元不會自動加進去</p>
            <ul className="mt-2 space-y-1">
              {gaps.map(({ level, missing, plans }) => (
                <li key={level.id}>「{level.title}」{plans.length > 0 && `（用在：${plans.join("、")}）`}沒有包含 {missing.length} 堂：{missing.slice(0, 5).map((lesson) => lesson.title).join("、")}{missing.length > 5 && " 等"}</li>
              ))}
            </ul>
            <p className="mt-2">要開放的話，到 <Link href={courseWorkspaceHref(course.slug, "sales")} className="font-bold underline">舊後台的課程權限等級</Link> 勾選。已經賣出的等級會鎖住，買過的人也不會自動補上新單元。</p>
          </div>
        )}
        {data && !order && hasNumberGap(saved) && (
          <div className="flex flex-wrap items-center gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950" data-testid="number-gap">
            <p className="min-w-0 flex-1"><b>單元編號有缺號</b>，部分學員可能卡在缺號的地方，看不到後面的單元。</p>
            <button type="button" disabled={busy} onClick={() => saveOrder(saved)} className={plainButton}>照目前順序重新編號</button>
          </div>
        )}

        {panel === "bulk" && <BulkLessons course={course} onDirty={setPanelDirty} onClose={() => openPanel(null)} onSaved={afterSave} />}
        {!data && !error && <div className="h-40 animate-pulse rounded-2xl bg-muted" aria-label="讀取中" />}
        {data && !lessons.length && panel === null && <p className="rounded-2xl border border-dashed border-border px-4 py-10 text-center text-muted-foreground">還沒有單元。可以一堂一堂新增，也可以把整份課綱一次貼上。</p>}
        {lessons.length > 0 && (
          <ol className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card" data-testid="lesson-list">
            {lessons.map((lesson, index) => {
              const open = panel === lesson.id;
              const upcoming = lesson.releaseDate && new Date(lesson.releaseDate) > new Date();
              const reason = block.get(lesson.id);
              return (
                <li key={lesson.id} data-testid={`lesson-${lesson.id}`} className={over === index && drag !== null ? "shadow-[inset_0_3px_0_hsl(var(--primary))]" : drag === index ? "opacity-40" : ""}
                  onDragOver={(event) => { if (drag !== null) { event.preventDefault(); setOver(index); } }}
                  onDrop={(event) => { event.preventDefault(); if (drag !== null) move(drag, index); setDrag(null); setOver(null); }}>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 px-2 py-2 sm:px-4">
                    <span draggable={!busy && panel === null} onDragStart={(event) => { event.dataTransfer.effectAllowed = "move"; event.dataTransfer.setData("text/plain", String(lesson.id)); setDrag(index); }} onDragEnd={() => { setDrag(null); setOver(null); }}
                      className="hidden cursor-grab p-2 text-muted-foreground sm:block" title="拖曳排序"><GripVertical className="h-4 w-4" aria-hidden /></span>
                    <span className="w-7 shrink-0 text-center font-bold tabular-nums text-primary">{index + 1}</span>
                    <div className="min-w-0 flex-[1_1_200px]">
                      <p className="break-words font-bold">{lesson.title}</p>
                      <p className="flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground">
                        <span>{lesson.duration}</span>
                        {!lesson.vimeoUrl && !lesson.googleSlidesUrl && !lesson.gammaUrl && <span className="font-bold text-red-700">缺影片</span>}
                        {lesson.summary.trim() === lesson.title.trim() && <span className="font-bold text-amber-800">摘要待補</span>}
                        {lesson.isPublic && <span className="font-bold text-emerald-700">免費試看</span>}
                        {upcoming && <span>{new Date(lesson.releaseDate!).toLocaleString("zh-TW", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" })} 開放</span>}
                      </p>
                    </div>
                    <div className="ml-auto flex items-center">
                      <button type="button" className={iconButton} disabled={busy || index === 0} onClick={() => move(index, index - 1)} aria-label={`${lesson.title} 往上移`}><ArrowUp className="h-4 w-4" aria-hidden /></button>
                      <button type="button" className={iconButton} disabled={busy || index === lessons.length - 1} onClick={() => move(index, index + 1)} aria-label={`${lesson.title} 往下移`}><ArrowDown className="h-4 w-4" aria-hidden /></button>
                      <button type="button" disabled={busy || order !== null} aria-expanded={open} onClick={() => openPanel(open ? null : lesson.id)} className="min-h-11 rounded-xl px-3 text-sm font-bold text-primary hover:bg-primary/10 disabled:opacity-40" aria-label={`${open ? "收起" : "編輯"} ${lesson.title}`} data-testid={`button-edit-lesson-${lesson.id}`}>{open ? "收起" : "編輯"}</button>
                    </div>
                  </div>
                  {open && <>
                    <LessonEditor key={lesson.id} course={course} lesson={lesson} onDirty={setPanelDirty} onClose={() => openPanel(null)} onSaved={afterSave} />
                    <div className="border-t border-border bg-muted/40 px-4 py-3 text-sm sm:px-5">
                      {reason
                        ? <p className="text-muted-foreground" data-testid={`delete-blocked-${lesson.id}`}>{reason}</p>
                        : <button type="button" disabled={busy} onClick={() => remove(lesson)} className="min-h-11 font-bold text-red-700 underline disabled:opacity-50" data-testid={`button-delete-lesson-${lesson.id}`}>刪除這一堂</button>}
                    </div>
                  </>}
                </li>
              );
            })}
          </ol>
        )}
        {panel === "new" && <div className="overflow-hidden rounded-2xl border border-primary/30"><LessonEditor course={course} lesson={null} onDirty={setPanelDirty} onClose={() => openPanel(null)} onSaved={afterSave} /></div>}
        {order && (
          <div className="sticky bottom-[calc(72px+env(safe-area-inset-bottom))] z-10 flex flex-wrap items-center gap-3 rounded-2xl border border-primary bg-card p-3 shadow-lg md:bottom-4" data-testid="order-bar">
            <p className="min-w-0 flex-1 font-bold">順序改了，還沒儲存</p>
            <button type="button" disabled={busy} onClick={() => setOrder(null)} className={plainButton}>還原</button>
            <button type="button" disabled={busy} onClick={() => saveOrder(order)} className={primaryButton} data-testid="button-save-order">{busy ? "儲存中…" : "儲存順序"}</button>
          </div>
        )}
      </section>
    </div>
  );
}

type Info = { title: string; subtitle: string; description: string; coverImageUrl: string };
const infoOf = (course: NewCourse): Info => ({ title: course.title, subtitle: course.subtitle ?? "", description: course.description ?? "", coverImageUrl: course.coverImageUrl ?? "" });

function CourseInfo({ course, onDirty, onSaved }: { course: NewCourse; onDirty: (dirty: boolean) => void; onSaved: (course: Partial<NewCourse>) => void }) {
  const [base, setBase] = React.useState(() => infoOf(course));
  const [form, setForm] = React.useState(base);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const changed = (Object.keys(form) as (keyof Info)[]).filter((key) => form[key] !== base[key]);
  React.useEffect(() => { onDirty(changed.length > 0); }, [changed.length > 0]); // eslint-disable-line react-hooks/exhaustive-deps

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!form.title.trim()) { document.getElementById("course-info-title")?.focus(); return; }
    setBusy(true); setError(null);
    try {
      const body = Object.fromEntries(changed.map((key) => [key, form[key].trim() || null]));
      const row = await apiJson<NewCourse>(`/api/admin/courses/${course.id}`, { method: "PUT", body: JSON.stringify(body) });
      const next = infoOf(row);
      setBase(next); setForm(next); onSaved(row);
    } catch (e) { setError(errorText(e)); } finally { setBusy(false); }
  }

  return (
    <form onSubmit={save} noValidate className="space-y-4 rounded-2xl border border-border bg-card p-5" aria-labelledby="info-heading" data-testid="form-course-info">
      <h2 id="info-heading" className="text-xl font-display font-bold">基本資料</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="course-info-title" label="課名（必填）" error={form.title.trim() ? undefined : "課名不能空白"}><input value={form.title} maxLength={120} onChange={(event) => setForm({ ...form, title: event.target.value })} className={inputClass} /></Field>
        <Field id="course-info-subtitle" label="一句話介紹"><input value={form.subtitle} maxLength={120} onChange={(event) => setForm({ ...form, subtitle: event.target.value })} className={inputClass} /></Field>
      </div>
      <Field id="course-info-description" label="課程說明"><textarea rows={3} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} className={inputClass} /></Field>
      <CoverField value={form.coverImageUrl} onChange={(coverImageUrl) => setForm((current) => ({ ...current, coverImageUrl }))} inputClass={inputClass} />
      {error && <ErrorBox message={error} />}
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={busy || !changed.length} className={primaryButton} data-testid="button-save-info">{busy ? "儲存中…" : "儲存基本資料"}</button>
        <p className="text-sm text-muted-foreground">課程代號 {course.slug}（系統產生，不用改）</p>
      </div>
    </form>
  );
}
