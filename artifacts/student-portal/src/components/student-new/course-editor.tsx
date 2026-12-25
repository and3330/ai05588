import React from "react";
import { Link } from "wouter";
import { ArrowDown, ArrowLeft, ArrowUp, ChevronDown, GripVertical, MoreHorizontal, Plus } from "lucide-react";
import { CoverField } from "@/pages/admin/admin-courses";
import { apiJson } from "@/lib/cohorts";
import { formatPlanPrice } from "@/components/products/plan-editor";
import { courseWorkspaceHref } from "@/lib/course-center";
import { coursePrice, courseState, hasNumberGap, inCourse, levelsMissingLessons, moveItem, type AccessLevel, type NewCourse, type NewLesson, type ProductLike } from "@/lib/student-new";
import { BulkLessons, LessonEditor } from "./lesson-editor";
import { Cover, ErrorBox, Field, MessageBar, StateTag, errorText, iconButton, inputClass, linkButton, plainButton, primaryButton, useAsk, useLeaveGuard, type Message } from "./shared";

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
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [message, setMessage] = React.useState<Message | null>(null);
  const [infoOpen, setInfoOpen] = React.useState(false);
  const { ask, dialog } = useAsk();
  const [drag, setDrag] = React.useState<number | null>(null);
  const [over, setOver] = React.useState<number | null>(null);

  const reload = React.useCallback(async () => {
    const next = await loadData(course.id);
    setData(next); setOrder(null);
    return next;
  }, [course.id]);
  const firstLoad = React.useCallback(() => { setLoadError(null); reload().catch((e) => setLoadError(errorText(e))); }, [reload]);
  React.useEffect(firstLoad, [firstLoad]);
  // order 有值代表正在調整順序。
  const orderChanged = order !== null && !sameOrder(order, data?.lessons ?? []);
  useLeaveGuard(panelDirty || infoDirty || orderChanged);

  const saved = data?.lessons ?? [];
  const lessons = order ?? saved;
  const learners = data ? Math.max(data.usage.learners, course.enrollmentCount) : course.enrollmentCount;
  const state = courseState({ ...course, enrollmentCount: learners });
  const block = new Map(data?.usage.lessons.map((row) => [row.lessonId, row.deleteBlock]));
  const gaps = levelsMissingLessons(data?.levels ?? [], saved, products ?? []);

  const notice = (text: string) => setMessage({ text });
  const fail = (text: string) => setMessage({ text, error: true });
  const discard = () => ask({ title: "還沒儲存，要放棄修改嗎？", text: "放棄後，剛剛改的內容會不見。", yes: "放棄修改", danger: true });

  async function openPanel(next: typeof panel) {
    if (panelDirty && !(await discard())) return;
    setPanelDirty(false); setPanel(next);
  }
  async function toggleInfo() {
    if (infoOpen && infoDirty && !(await discard())) return;
    setInfoDirty(false); setInfoOpen(!infoOpen);
  }
  async function afterSave(text: string) {
    setPanelDirty(false); setPanel(null); notice(text);
    try { const next = await reload(); onCourse({ ...course, lessonCount: next.lessons.length }); }
    catch (e) { fail(`已經存好了，但重新讀取失敗：${errorText(e)}`); }
  }
  /** 所有會改資料的按鈕都走這裡：一次只做一件事，失敗就把原因留在畫面上。 */
  async function run(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true); setMessage(null);
    try { await action(); } catch (e) { fail(errorText(e)); } finally { setBusy(false); }
  }
  const move = (from: number, to: number) => setOrder(moveItem(lessons, from, to));
  const saveOrder = (next: NewLesson[]) => run(async () => {
    // 送出前再讀一次：重新編號要給齊這門課的全部單元，少一堂就會撞號。
    const fresh = await loadData(course.id);
    if (!sameOrder(fresh.lessons, saved)) {
      setData(fresh); setOrder(null);
      throw new Error("剛剛有別人改了這門課的單元，已經換成最新的清單，請重新排一次。");
    }
    if (fresh.usage.learners > 0 && !(await ask({ title: "要改變單元順序嗎？", text: `這門課有 ${fresh.usage.learners} 位學員。他們要看完前一堂才能看下一堂，改順序後，有些人可能要先補看移到前面的單元。`, yes: "改變順序" }))) return;
    await apiJson("/api/admin/lessons/reorder", { method: "PUT", body: JSON.stringify({ orderedIds: next.map((lesson) => lesson.id) }) });
    await reload(); notice("順序已儲存");
  });
  const remove = (lesson: NewLesson) => run(async () => {
    if (!(await ask({ title: `要刪除「${lesson.title}」嗎？`, text: "影片連結、講義和投影片設定會一起刪掉，不能復原。", yes: "刪除", danger: true }))) return;
    try { await apiJson(`/api/admin/lessons/${lesson.id}?onlyIfUnused=1`, { method: "DELETE" }); }
    catch (e) { await reload().catch(() => {}); throw e; }
    const next = await reload();
    setPanel(null); setPanelDirty(false);
    onCourse({ ...course, lessonCount: next.lessons.length }); notice(`已刪除「${lesson.title}」`);
  });
  const publish = (to: "open" | "soon" | "draft") => run(async () => {
    const fresh = await loadData(course.id);
    setData(fresh);
    if (to !== "open" && fresh.usage.learners > 0) throw new Error(`這門課已經有 ${fresh.usage.learners} 位學員，收回後他們也會看不到，所以不能改。`);
    if (to === "draft" && fresh.lessons.some((lesson) => lesson.isPublic)) throw new Error("請先關掉免費試看的單元，再收回成草稿。");
    if (to === "open" && !fresh.lessons.length) throw new Error("還沒有單元，先加至少一堂再公開。");
    const missing = todo.length ? `還缺：${todo.join("、")}。` : "";
    if (!(await ask({
      open: { title: `要公開「${course.title}」嗎？`, text: `${missing}公開後，會員登入就會在課程列表看到它。官網首頁和銷售頁要另外處理。`, yes: "公開課程" },
      soon: { title: "要先顯示成準備中嗎？", text: "會員看得到課名和介紹，但還不能買。", yes: "顯示準備中" },
      draft: { title: `要把「${course.title}」收回成草稿嗎？`, text: "收回後學員就看不到了。", yes: "收回成草稿" },
    }[to]))) return;
    const row = await apiJson<NewCourse>(`/api/admin/courses/${course.id}`, { method: "PUT", body: JSON.stringify({ isActive: to !== "draft", comingSoon: to === "soon" }) });
    onCourse({ ...course, ...row }); notice({ open: "已公開", soon: "已顯示為準備中", draft: "已收回成草稿" }[to]);
  });

  const price = products && coursePrice(products, course.slug);
  const noVideo = (lesson: NewLesson) => !lesson.vimeoUrl && !lesson.googleSlidesUrl && !lesson.gammaUrl;
  const todo = [!course.coverImageUrl && "封面", !course.subtitle && "一句話介紹", saved.some(noVideo) && "影片", products && !price && "售價"].filter(Boolean);
  const facts = [data && `${saved.length} 堂`, learners > 0 && `${learners} 位學員`, price && `${formatPlanPrice(price.amount, price.currency)}${price.many ? " 起" : ""}`].filter(Boolean);
  const menuItem = "flex min-h-11 w-full items-center rounded-lg px-3 text-left text-sm font-medium hover:bg-muted disabled:text-muted-foreground disabled:hover:bg-transparent";

  return (
    <div className="flex flex-col gap-6 pb-16" data-testid="student-new-editor">
      <Link href="/student-new" className="-mb-3 inline-flex min-h-11 w-fit items-center gap-1.5 text-sm font-bold text-primary"><ArrowLeft className="h-4 w-4" aria-hidden />所有課程</Link>

      <header className="flex flex-wrap items-center gap-x-4 gap-y-4 sm:gap-x-5" data-testid="panel-publish">
        <Cover url={course.coverImageUrl} title={course.title} className="w-20 sm:w-36" />
        <div className="min-w-0 flex-[1_1_150px]">
          <h1 className="text-2xl font-display font-bold leading-snug">{course.title}</h1>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted-foreground"><StateTag state={state} />{facts.join("・")}</p>
          {state === "stopped" && <p className="mt-1 text-sm font-bold text-red-700">{learners} 位學員現在看不到這門課</p>}
          {state === "draft" && data && <p className="mt-1 text-sm text-muted-foreground" data-testid="todo">{!saved.length ? "加入第一堂單元後就能公開" : todo.length ? `還缺：${todo.join("、")}` : "內容都齊了，可以公開"}</p>}
        </div>
        <div className="flex w-full items-center gap-2 sm:w-auto">
          <button type="button" onClick={() => void toggleInfo()} aria-expanded={infoOpen} className={`${plainButton} flex-1 sm:flex-none`} data-testid="button-info">{infoOpen ? "收起資料" : "編輯資料"}</button>
          {state !== "open" && <button type="button" disabled={busy || !data || !saved.length} onClick={() => publish("open")} className={`${primaryButton} flex-1 sm:flex-none`} data-testid="button-publish">{state === "stopped" ? "重新公開" : "公開課程"}</button>}
          <MoreMenu>
            <Link href={courseWorkspaceHref(course.slug, "sales")} className={menuItem}>方案和價格（舊後台）</Link>
            {state === "draft" && <button type="button" disabled={busy || !data} onClick={() => publish("soon")} className={menuItem}>先顯示準備中</button>}
            {course.isActive && <button type="button" disabled={busy || !data || learners > 0} onClick={() => publish("draft")} className={menuItem} data-testid="button-unpublish">{learners > 0 ? "已有學員，不能收回" : "收回成草稿"}</button>}
          </MoreMenu>
        </div>
      </header>
      {loadError && <ErrorBox message={loadError} onRetry={firstLoad} />}

      {infoOpen && <CourseInfo key={course.id} course={course} onDirty={setInfoDirty} onSaved={(row) => { onCourse({ ...course, ...row }); setInfoOpen(false); notice("課程資料已儲存"); }} />}

      <section className="space-y-3" aria-labelledby="lessons-heading">
        <div className="flex min-h-11 items-center justify-between gap-3">
          <h2 id="lessons-heading" className="text-xl font-display font-bold">單元</h2>
          {!order && saved.length > 1 && <button type="button" disabled={busy || panel !== null} onClick={() => setOrder(saved)} className={linkButton} data-testid="button-sort">調整順序</button>}
        </div>

        {gaps.length > 0 && (
          <details className="rounded-xl bg-amber-50 px-4 text-sm text-amber-950" data-testid="access-level-warning">
            <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-2 font-medium"><span>有 {gaps.length} 個方案等級沒有包含全部單元</span><ChevronDown className="h-4 w-4 shrink-0" aria-hidden /></summary>
            <ul className="space-y-1">
              {gaps.map(({ level, missing, plans }) => (
                <li key={level.id}>「{level.title}」{plans.length > 0 && `（用在：${plans.join("、")}）`}少了 {missing.length} 堂：{missing.slice(0, 5).map((lesson) => lesson.title).join("、")}{missing.length > 5 && " 等"}</li>
              ))}
            </ul>
            <p className="py-3">新單元不會自動加進去。要開放的話，到<Link href={courseWorkspaceHref(course.slug, "sales")} className="font-bold underline">舊後台</Link>勾選；已經賣出的等級會鎖住，買過的人也不會自動補上。</p>
          </details>
        )}
        {data && !order && hasNumberGap(saved) && (
          <div className="flex flex-wrap items-center gap-x-3 rounded-xl bg-amber-50 px-4 py-1 text-sm text-amber-950" data-testid="number-gap">
            <p className="min-w-0 flex-[1_1_200px] py-2">單元編號有缺號，部分學員會看不到後面的單元。</p>
            <button type="button" disabled={busy} onClick={() => saveOrder(saved)} className="min-h-11 font-bold underline">一鍵整理</button>
          </div>
        )}

        {!data && !loadError && <div className="h-40 animate-pulse rounded-2xl bg-muted" aria-label="讀取中" />}
        {lessons.length > 0 && (
          <ol className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card" data-testid="lesson-list">
            {lessons.map((lesson, index) => {
              const open = panel === lesson.id;
              const upcoming = lesson.releaseDate && new Date(lesson.releaseDate) > new Date();
              const reason = block.get(lesson.id);
              const missing = [noVideo(lesson) && "影片", lesson.summary.trim() === lesson.title.trim() && "摘要"].filter(Boolean);
              const body = <>
                <span className="w-7 shrink-0 text-center font-bold tabular-nums text-primary">{index + 1}</span>
                <span className="min-w-0 flex-1">
                  <span className="block break-words font-bold">{lesson.title}</span>
                  <span className="flex flex-wrap gap-x-2 text-sm text-muted-foreground">
                    <span>{lesson.duration}</span>
                    {missing.length > 0 && <span className="text-amber-800">待補{missing.join("、")}</span>}
                    {lesson.isPublic && <span className="text-emerald-700">免費試看</span>}
                    {upcoming && <span>{new Date(lesson.releaseDate!).toLocaleString("zh-TW", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" })} 開放</span>}
                  </span>
                </span>
              </>;
              if (order) return (
                <li key={lesson.id} data-testid={`lesson-${lesson.id}`} draggable={!busy} className={`flex cursor-grab items-center gap-2 px-2 py-2 sm:px-4 ${over === index && drag !== null ? "shadow-[inset_0_3px_0_hsl(var(--primary))]" : drag === index ? "opacity-40" : ""}`}
                  onDragStart={(event) => { event.dataTransfer.effectAllowed = "move"; event.dataTransfer.setData("text/plain", String(lesson.id)); setDrag(index); }}
                  onDragEnd={() => { setDrag(null); setOver(null); }}
                  onDragOver={(event) => { if (drag !== null) { event.preventDefault(); setOver(index); } }}
                  onDrop={(event) => { event.preventDefault(); if (drag !== null) move(drag, index); setDrag(null); setOver(null); }}>
                  <GripVertical className="hidden h-4 w-4 shrink-0 text-muted-foreground sm:block" aria-hidden />
                  {body}
                  <button type="button" className={iconButton} disabled={busy || index === 0} onClick={() => move(index, index - 1)} aria-label={`${lesson.title} 往上移`}><ArrowUp className="h-5 w-5" aria-hidden /></button>
                  <button type="button" className={iconButton} disabled={busy || index === lessons.length - 1} onClick={() => move(index, index + 1)} aria-label={`${lesson.title} 往下移`}><ArrowDown className="h-5 w-5" aria-hidden /></button>
                </li>
              );
              return (
                <li key={lesson.id} data-testid={`lesson-${lesson.id}`}>
                  <button type="button" disabled={busy} aria-expanded={open} onClick={() => void openPanel(open ? null : lesson.id)} data-testid={`button-edit-lesson-${lesson.id}`}
                    className="flex min-h-16 w-full items-center gap-2 px-2 py-2 text-left hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary sm:px-4">
                    {body}<ChevronDown className={`h-5 w-5 shrink-0 text-muted-foreground ${open ? "rotate-180" : ""}`} aria-hidden />
                  </button>
                  {open && <LessonEditor key={lesson.id} course={course} lesson={lesson} onDirty={setPanelDirty} onClose={() => void openPanel(null)} onSaved={afterSave}
                    extra={reason
                      ? <p className="py-2 text-sm text-muted-foreground" data-testid={`delete-blocked-${lesson.id}`}>{reason}</p>
                      : <button type="button" disabled={busy} onClick={() => remove(lesson)} className="min-h-11 text-sm font-bold text-red-700 underline disabled:opacity-50" data-testid={`button-delete-lesson-${lesson.id}`}>刪除這一堂</button>} />}
                </li>
              );
            })}
          </ol>
        )}

        {panel === "new" && <div className="overflow-hidden rounded-2xl border border-primary/30"><LessonEditor course={course} lesson={null} onDirty={setPanelDirty} onClose={() => void openPanel(null)} onSaved={afterSave} /></div>}
        {panel === "bulk" && <BulkLessons course={course} onDirty={setPanelDirty} onClose={() => void openPanel(null)} onSaved={afterSave} />}
        {data && !order && panel !== "new" && panel !== "bulk" && (
          <div className={`flex flex-wrap items-center justify-center gap-2 rounded-2xl border border-dashed border-border p-2 ${saved.length ? "" : "py-10"}`}>
            <button type="button" disabled={busy} onClick={() => void openPanel("new")} className={saved.length ? linkButton : primaryButton} data-testid="button-new-lesson"><Plus className="h-4 w-4" aria-hidden />新增單元</button>
            <button type="button" disabled={busy} onClick={() => void openPanel("bulk")} className={linkButton} data-testid="button-bulk">一次貼上多堂</button>
          </div>
        )}
        {order && (
          <div className="sticky bottom-[calc(72px+env(safe-area-inset-bottom))] z-10 flex items-center gap-2 rounded-2xl border border-border bg-card p-3 shadow-lg md:bottom-4" data-testid="order-bar">
            <p className="min-w-0 flex-1 text-sm font-medium"><span className="hidden sm:inline">拖曳，或</span>按箭頭調整</p>
            <button type="button" disabled={busy} onClick={() => setOrder(null)} className={plainButton}>取消</button>
            <button type="button" disabled={busy || !orderChanged} onClick={() => saveOrder(order)} className={primaryButton} data-testid="button-save-order">{busy ? "儲存中…" : "儲存順序"}</button>
          </div>
        )}
      </section>
      <MessageBar message={message} onClose={() => setMessage(null)} />
      {dialog}
    </div>
  );
}

/** 少用的動作收在「⋯」裡；點外面、按 Esc 或選了一項就關。 */
function MoreMenu({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = React.useState(false);
  const box = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => { if (!box.current?.contains(event.target as Node)) setOpen(false); };
    const escape = (event: KeyboardEvent) => { if (event.key === "Escape") { setOpen(false); box.current?.querySelector("button")?.focus(); } };
    document.addEventListener("pointerdown", outside); document.addEventListener("keydown", escape);
    return () => { document.removeEventListener("pointerdown", outside); document.removeEventListener("keydown", escape); };
  }, [open]);
  return (
    <div ref={box} className="relative">
      <button type="button" aria-label="更多動作" aria-expanded={open} onClick={() => setOpen(!open)} className={`${iconButton} border border-border bg-card`} data-testid="button-more"><MoreHorizontal className="h-5 w-5" aria-hidden /></button>
      {open && <div onClick={() => setOpen(false)} className="absolute right-0 top-full z-20 mt-2 w-60 rounded-xl border border-border bg-card p-1.5 shadow-lg" data-testid="more-menu">{children}</div>}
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
  React.useEffect(() => () => onDirty(false), []); // eslint-disable-line react-hooks/exhaustive-deps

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
    <form onSubmit={save} noValidate className="space-y-4 rounded-2xl border border-border bg-card p-5" aria-label="課程資料" data-testid="form-course-info">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="course-info-title" label="課名" error={form.title.trim() ? undefined : "課名不能空白"}><input value={form.title} maxLength={120} onChange={(event) => setForm({ ...form, title: event.target.value })} className={inputClass} /></Field>
        <Field id="course-info-subtitle" label="一句話介紹"><input value={form.subtitle} maxLength={120} onChange={(event) => setForm({ ...form, subtitle: event.target.value })} className={inputClass} /></Field>
      </div>
      <Field id="course-info-description" label="課程說明"><textarea rows={3} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} className={inputClass} /></Field>
      <CoverField value={form.coverImageUrl} onChange={(coverImageUrl) => setForm((current) => ({ ...current, coverImageUrl }))} inputClass={inputClass} />
      {error && <ErrorBox message={error} />}
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={busy || !changed.length} className={primaryButton} data-testid="button-save-info">{busy ? "儲存中…" : "儲存"}</button>
        <p className="text-sm text-muted-foreground">課程代號 {course.slug}</p>
      </div>
    </form>
  );
}
