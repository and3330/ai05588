import React from "react";
import { motion } from "framer-motion";
import { BookOpen, Plus, Save, Loader2, X, AlertTriangle, Edit, Archive, LockKeyhole } from "lucide-react";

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
  createdAt: string;
  updatedAt: string;
}

interface CourseLessonOption {
  id: number;
  courseId: number | null;
  lessonNumber: number;
  title: string;
  isPublic?: boolean;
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

export default function AdminCourses() {
  const [courses, setCourses] = React.useState<Course[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [err, setErr] = React.useState<string | null>(null);
  const [editing, setEditing] = React.useState<Course | null>(null);
  const [creating, setCreating] = React.useState(false);

  const reload = React.useCallback(() => {
    setLoading(true);
    fetch("/api/admin/courses", { credentials: "include" })
      .then(async (r) => {
        if (!r.ok) throw new Error((await r.json().catch(() => ({}))).message || "讀取失敗");
        return r.json();
      })
      .then(setCourses)
      .catch((e) => setErr(e.message))
      .finally(() => setLoading(false));
  }, []);

  React.useEffect(() => {
    reload();
  }, [reload]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-display font-bold flex items-center gap-2">
          <BookOpen className="w-6 h-6 text-primary" />
          課程系列管理
        </h1>
        <button
          onClick={() => setCreating(true)}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary text-white text-sm font-bold hover:bg-primary/90"
        >
          <Plus className="w-4 h-4" />
          新增課程系列
        </button>
      </div>

      <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-sm text-amber-800">
        提示：「課程系列」代表如「Vibecoding」、「AI 影音實戰」等獨立販售的課程。學員必須擁有該系列的開通權限才能觀看其下的單堂課程。
      </div>

      {err && (
        <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-3 text-sm flex gap-2">
          <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
          {err}
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-6 h-6 text-primary animate-spin" />
        </div>
      ) : (
        <div className="bg-card border border-border/50 rounded-2xl divide-y">
          {courses.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground text-sm">尚無課程系列</div>
          ) : (
            courses.map((c) => (
              <motion.div
                key={c.id}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="p-5 flex items-center justify-between gap-4"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-base font-bold text-foreground">{c.title}</span>
                    <span className="font-mono text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded">
                      {c.slug}
                    </span>
                    {c.comingSoon && (
                      <span className="text-xs bg-amber-100 text-amber-800 px-2 py-0.5 rounded font-bold">
                        準備中
                      </span>
                    )}
                    {!c.isActive && (
                      <span className="text-xs bg-gray-200 text-gray-700 px-2 py-0.5 rounded font-bold">
                        已停用
                      </span>
                    )}
                  </div>
                  {c.subtitle && <p className="text-sm text-muted-foreground mt-1">{c.subtitle}</p>}
                </div>
                <button
                  onClick={() => setEditing(c)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm rounded-lg bg-primary/10 text-primary hover:bg-primary/20"
                >
                  <Edit className="w-3.5 h-3.5" />
                  編輯
                </button>
              </motion.div>
            ))
          )}
        </div>
      )}

      {(editing || creating) && (
        <CourseModal
          course={editing}
          onClose={() => {
            setEditing(null);
            setCreating(false);
          }}
          onSaved={reload}
        />
      )}
    </div>
  );
}

function CourseModal({
  course,
  onClose,
  onSaved,
}: {
  course: Course | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const isNew = !course;
  const [form, setForm] = React.useState({
    slug: course?.slug || "",
    title: course?.title || "",
    subtitle: course?.subtitle || "",
    description: course?.description || "",
    coverImageUrl: course?.coverImageUrl || "",
    landingUrl: course?.landingUrl || "",
    comingSoon: course?.comingSoon ?? false,
    comingSoonMessage: course?.comingSoonMessage || "",
    sortOrder: course?.sortOrder ?? 0,
    isActive: course?.isActive ?? true,
    upsellPriceUsd:
      typeof course?.upsellPriceUsd === "number" ? String(course!.upsellPriceUsd) : "",
  });
  const [saving, setSaving] = React.useState(false);
  const [err, setErr] = React.useState<string | null>(null);

  async function save() {
    setSaving(true);
    setErr(null);
    try {
      const body = {
        ...form,
        slug: form.slug.trim(),
        title: form.title.trim(),
        subtitle: form.subtitle.trim() || null,
        description: form.description.trim() || null,
        coverImageUrl: form.coverImageUrl.trim() || null,
        landingUrl: form.landingUrl.trim() || null,
        comingSoonMessage: form.comingSoonMessage.trim() || null,
        sortOrder: Number(form.sortOrder),
        upsellPriceUsd:
          form.upsellPriceUsd.trim() === "" ? null : Number(form.upsellPriceUsd),
      };
      const url = isNew ? "/api/admin/courses" : `/api/admin/courses/${course!.id}`;
      const res = await fetch(url, {
        method: isNew ? "POST" : "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        setErr(d.message || "儲存失敗");
      } else {
        onSaved();
        onClose();
      }
    } catch {
      setErr("網路錯誤");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-bold">{isNew ? "新增課程系列" : `編輯：${course!.title}`}</h3>
          <button onClick={onClose} className="p-1 hover:bg-muted rounded">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div>
          <label className="block text-sm font-medium mb-1">
            代碼 (slug){" "}
            <span className="text-xs text-muted-foreground font-normal">— 例如：vibecoding、ai-video，建立後不可修改</span>
          </label>
          <input
            value={form.slug}
            onChange={(e) =>
              setForm({ ...form, slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "") })
            }
            disabled={!isNew}
            className="w-full px-3 py-2 rounded-xl border border-border text-sm font-mono disabled:bg-muted/50"
          />
        </div>

        <Row label="標題">
          <input
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            className="w-full px-3 py-2 rounded-xl border border-border text-sm"
          />
        </Row>

        <Row label="副標題">
          <input
            value={form.subtitle}
            onChange={(e) => setForm({ ...form, subtitle: e.target.value })}
            className="w-full px-3 py-2 rounded-xl border border-border text-sm"
          />
        </Row>

        <Row label="說明">
          <textarea
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            rows={3}
            className="w-full px-3 py-2 rounded-xl border border-border text-sm"
          />
        </Row>

        <Row label="封面圖 URL">
          <input
            value={form.coverImageUrl}
            onChange={(e) => setForm({ ...form, coverImageUrl: e.target.value })}
            placeholder="https://..."
            className="w-full px-3 py-2 rounded-xl border border-border text-sm"
          />
        </Row>

        <Row label="未購買時導向 URL (landing)">
          <input
            value={form.landingUrl}
            onChange={(e) => setForm({ ...form, landingUrl: e.target.value })}
            placeholder="/course/vibecoding 或完整 URL"
            className="w-full px-3 py-2 rounded-xl border border-border text-sm"
          />
        </Row>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-sm font-medium mb-1">排序</label>
            <input
              type="number"
              value={form.sortOrder}
              onChange={(e) => setForm({ ...form, sortOrder: Number(e.target.value) })}
              className="w-full px-3 py-2 rounded-xl border border-border text-sm"
            />
          </div>
          <div className="space-y-2 pt-7">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                className="w-4 h-4"
              />
              <span className="text-sm">啟用</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={form.comingSoon}
                onChange={(e) => setForm({ ...form, comingSoon: e.target.checked })}
                className="w-4 h-4"
              />
              <span className="text-sm">課程準備中（顯示提示）</span>
            </label>
          </div>
        </div>

        {form.comingSoon && (
          <Row label="準備中提示文字">
            <input
              value={form.comingSoonMessage}
              onChange={(e) => setForm({ ...form, comingSoonMessage: e.target.value })}
              placeholder="課程內容準備中，敬請期待。"
              className="w-full px-3 py-2 rounded-xl border border-border text-sm"
            />
          </Row>
        )}

        <Row label="學員加購價 (USD)">
          <input
            type="number"
            min="0"
            step="0.01"
            value={form.upsellPriceUsd}
            onChange={(e) => setForm({ ...form, upsellPriceUsd: e.target.value })}
            placeholder="留空則使用預設 $99"
            className="w-full px-3 py-2 rounded-xl border border-border text-sm"
          />
          <p className="text-xs text-muted-foreground mt-1">
            已購買其他課程的學員可在「我的課程」加購此課程時看到的優惠價。留空則使用預設 $99 USD。
            <br />
            設定為 <strong>0</strong> 代表「免費解鎖」：既有學員可直接開通此課程，不需付款。
          </p>
        </Row>

        {course && <CourseAccessLevelsManager course={course} />}

        {err && <div className="text-sm text-red-600 bg-red-50 rounded-xl px-3 py-2">{err}</div>}

        <div className="flex gap-3 pt-2">
          <button
            onClick={onClose}
            className="flex-1 px-4 py-2.5 rounded-xl border border-border text-sm font-medium hover:bg-muted/50"
          >
            取消
          </button>
          <button
            onClick={save}
            disabled={saving || !form.slug || !form.title}
            className="flex-1 px-4 py-2.5 rounded-xl bg-primary text-white text-sm font-bold hover:bg-primary/90 disabled:opacity-50 inline-flex items-center justify-center gap-2"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            儲存
          </button>
        </div>
      </div>
    </div>
  );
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
