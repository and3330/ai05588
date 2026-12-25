import React from "react";
import { Link } from "wouter";
import { VimeoPlayer } from "@/components/vimeo-player";
import { apiJson } from "@/lib/cohorts";
import { inCourse, lessonForm, lessonFormErrors, lessonPatch, newLessonSlug, nextLessonNumber, normalizeDuration, parseBulkLessons, type LessonForm, type NewCourse, type NewLesson } from "@/lib/student-new";
import { ErrorBox, Field, errorText, inputClass, plainButton, primaryButton } from "./shared";

/** 依目前最新的單元清單接在最後面。編號和代號都由系統決定，不讓人手打。 */
async function createLessons(course: NewCourse, rows: Array<Record<string, unknown> & { title: string }>, onEach?: (done: number) => void) {
  const all = await apiJson<NewLesson[]>("/api/admin/lessons", { cache: "no-store" });
  const slugs = all.map((lesson) => lesson.slug);
  let number = nextLessonNumber(inCourse(all, course.id));
  for (const [index, row] of rows.entries()) {
    const slug = newLessonSlug(course.slug, slugs);
    await apiJson("/api/admin/lessons", { method: "POST", body: JSON.stringify({ ...row, courseId: course.id, slug, lessonNumber: number }) });
    slugs.push(slug); number += 1; onEach?.(index + 1);
  }
}

/** 新增或編輯一堂。lesson 是 null 就是新增。 */
export function LessonEditor({ course, lesson, extra, onDirty, onClose, onSaved }: {
  course: NewCourse; lesson: NewLesson | null; extra?: React.ReactNode; onDirty: (dirty: boolean) => void; onClose: () => void; onSaved: (message: string) => Promise<void>;
}) {
  const original = React.useRef(lessonForm(lesson));
  const [form, setForm] = React.useState<LessonForm>(original.current);
  // 已經有設定開放時間或試看的單元，直接展開，免得漏看。
  const [more, setMore] = React.useState(!!lesson && (!!lesson.releaseDate || lesson.isPublic));
  const [showErrors, setShowErrors] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const patch = lessonPatch(original.current, form);
  const dirty = Object.keys(patch).length > 0;
  React.useEffect(() => { onDirty(dirty); }, [dirty]); // eslint-disable-line react-hooks/exhaustive-deps
  React.useEffect(() => () => onDirty(false), []); // eslint-disable-line react-hooks/exhaustive-deps

  const errors = lessonFormErrors(form);
  // 舊單元原本就不是 Vimeo 網址時，沒動到那一格就不擋。
  if (lesson && form.vimeoUrl === original.current.vimeoUrl) delete errors.vimeoUrl;
  const key = lesson ? `lesson-${lesson.id}` : "lesson-new";
  const bind = (name: "title" | "summary" | "duration" | "vimeoUrl" | "releaseDate") => ({
    value: form[name], onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm({ ...form, [name]: event.target.value }), className: inputClass,
  });
  const shownError = (name: keyof LessonForm) => (showErrors ? errors[name] : undefined);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    const first = Object.keys(errors)[0];
    if (first) { setShowErrors(true); document.getElementById(`${key}-${first}`)?.focus(); return; }
    setBusy(true); setError(null);
    try {
      if (lesson) {
        if (dirty) await apiJson(`/api/admin/lessons/${lesson.id}`, { method: "PUT", body: JSON.stringify(patch) });
      } else {
        await createLessons(course, [{ title: form.title.trim(), summary: form.summary.trim(), duration: normalizeDuration(form.duration), vimeoUrl: form.vimeoUrl.trim() || null, isPublic: form.isPublic, releaseDate: form.releaseDate ? new Date(form.releaseDate).toISOString() : null }]);
      }
      onDirty(false);
      await onSaved(lesson ? `已儲存「${form.title.trim()}」` : `已新增「${form.title.trim()}」`);
    } catch (e) { setError(errorText(e)); setBusy(false); }
  }

  return (
    <form onSubmit={save} noValidate className="space-y-4 bg-muted/40 p-4 sm:p-5" aria-label={lesson ? `編輯 ${lesson.title}` : "新增單元"} data-testid={`form-${key}`}>
      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_120px]">
        <Field id={`${key}-title`} label="單元名稱" error={shownError("title")}><input autoFocus={!lesson} maxLength={200} {...bind("title")} /></Field>
        <Field id={`${key}-duration`} label="分鐘數" error={shownError("duration")}><input placeholder="20" {...bind("duration")} /></Field>
      </div>
      <Field id={`${key}-summary`} label="這堂在教什麼" error={shownError("summary")}><textarea rows={2} {...bind("summary")} /></Field>
      <Field id={`${key}-vimeoUrl`} label="Vimeo 影片網址（可以之後再補）" error={shownError("vimeoUrl")}><input type="url" placeholder="https://vimeo.com/123456789" {...bind("vimeoUrl")} /></Field>
      <details open={more} onToggle={(event) => setMore(event.currentTarget.open)}>
        <summary className="flex min-h-11 w-fit cursor-pointer items-center text-sm font-bold text-primary">更多設定</summary>
        <div className="space-y-4 pt-1">
          <div className="max-w-xs"><Field id={`${key}-releaseDate`} label="開放時間" hint={course.isActive ? "空著：存檔後學員馬上看得到。" : "空著：課程公開後就看得到。"}><input type="datetime-local" {...bind("releaseDate")} /></Field></div>
          <label className="flex min-h-11 items-center gap-3 text-sm">
            <input type="checkbox" className="h-5 w-5 shrink-0 accent-primary" checked={form.isPublic} disabled={!course.isActive && !form.isPublic} onChange={(event) => setForm({ ...form, isPublic: event.target.checked })} />
            <span><b>免費試看</b>　{course.isActive ? "沒買課的會員也能看。" : "課程公開後才能打開。"}</span>
          </label>
          {more && form.vimeoUrl.trim() && !errors.vimeoUrl && <div className="max-w-sm"><VimeoPlayer url={form.vimeoUrl.trim()} title={form.title || "影片預覽"} /></div>}
          {lesson && <div className="flex flex-wrap items-center gap-x-4"><Link href={`/admin/lessons/${lesson.id}?courseId=${course.id}`} className="inline-flex min-h-11 items-center text-sm font-bold text-primary underline">講義和作業（舊後台）</Link>{extra}</div>}
        </div>
      </details>
      {error && <ErrorBox message={error} />}
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={busy || (!!lesson && !dirty)} className={primaryButton} data-testid={`button-save-${key}`}>{busy ? "儲存中…" : lesson ? "儲存" : "新增"}</button>
        <button type="button" disabled={busy} onClick={onClose} className={plainButton}>取消</button>
      </div>
    </form>
  );
}

/** 一次貼上多堂。 */
export function BulkLessons({ course, onDirty, onClose, onSaved }: { course: NewCourse; onDirty: (dirty: boolean) => void; onClose: () => void; onSaved: (message: string) => Promise<void> }) {
  const [text, setText] = React.useState("");
  const [releaseDate, setReleaseDate] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [done, setDone] = React.useState(0);
  const [error, setError] = React.useState<string | null>(null);
  const rows = parseBulkLessons(text);
  const without = rows.filter((row) => !row.duration);
  React.useEffect(() => { onDirty(!!text.trim()); }, [!!text.trim()]); // eslint-disable-line react-hooks/exhaustive-deps
  React.useEffect(() => () => onDirty(false), []); // eslint-disable-line react-hooks/exhaustive-deps

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!rows.length || without.length) return;
    setBusy(true); setError(null); setDone(0);
    let added = 0;
    try {
      // 摘要是必填，先放單元名稱，清單上會標「摘要待補」。
      await createLessons(course, rows.map((row) => ({ title: row.title, summary: row.title, duration: row.duration, releaseDate: releaseDate ? new Date(releaseDate).toISOString() : null })), (count) => { added = count; setDone(count); });
      onDirty(false);
      await onSaved(`已新增 ${rows.length} 堂，記得補上影片和摘要`);
    } catch (e) {
      // 已經加進去的拿掉，再按一次才不會重複。
      setText(rows.slice(added).map((row) => `${row.title} ${row.duration}`).join("\n"));
      setError(`${added ? `前 ${added} 堂已經加好，剩下的還在框裡。` : ""}${errorText(e)}`);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} className="space-y-4 rounded-2xl border border-primary/30 bg-card p-5" aria-label="一次貼上多堂" data-testid="form-bulk-lessons">
      <Field id="bulk-lessons" label="一行一堂，後面寫分鐘數" error={without.length ? `這幾行少了分鐘數：${without.slice(0, 3).map((row) => row.title).join("、")}${without.length > 3 ? `，還有 ${without.length - 3} 行` : ""}` : undefined}>
        <textarea autoFocus rows={6} value={text} disabled={busy} onChange={(event) => setText(event.target.value)} placeholder={"整理常見問題 18\n把問題交給 AI 25\n測試回答 20"} className={inputClass} />
      </Field>
      {course.isActive && <div className="max-w-xs"><Field id="bulk-release" label="開放時間（整批一樣）" hint="空著：加完學員馬上看得到。"><input type="datetime-local" value={releaseDate} disabled={busy} onChange={(event) => setReleaseDate(event.target.value)} className={inputClass} /></Field></div>}
      {error && <ErrorBox message={error} />}
      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={busy || !rows.length || without.length > 0} className={primaryButton} data-testid="button-save-bulk">{busy ? `新增中 ${done}／${rows.length}` : rows.length ? `新增 ${rows.length} 堂` : "新增"}</button>
        <button type="button" disabled={busy} onClick={onClose} className={plainButton}>取消</button>
      </div>
    </form>
  );
}
