import React from "react";
import { Link, useLocation, useSearch } from "wouter";
import { ArrowLeft, Save, Loader2, Video, Presentation, Wand2 } from "lucide-react";
import { useCreateAdminLesson, getGetAdminLessonsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { VimeoPlayer } from "@/components/vimeo-player";
import { AI_TOOLS } from "@/lib/ai-tools-config";
import { courseWorkspaceHref } from "@/lib/course-center";

interface CustomTool {
  id: number;
  name: string;
  description: string;
}

export default function AdminLessonNew() {
  const [, setLocation] = useLocation();
  const search = useSearch();
  const presetCourseId = React.useMemo(() => {
    const n = Number(new URLSearchParams(search).get("courseId"));
    return Number.isInteger(n) && n > 0 ? n : null;
  }, [search]);
  const queryClient = useQueryClient();

  const [form, setForm] = React.useState({
    courseId: (presetCourseId ?? "") as number | "",
    slug: "",
    lessonNumber: 1,
    title: "",
    summary: "",
    duration: "",
    unlocked: false,
    requireAssignment: false,
    isPublic: false,
    tierRequired: "starter" as "starter" | "full",
    aiToolId: "",
    releaseDate: "",
    vimeoUrl: "",
    googleSlidesUrl: "",
  });

  const [error, setError] = React.useState("");
  const [customTools, setCustomTools] = React.useState<CustomTool[]>([]);
  const [courses, setCourses] = React.useState<{ id: number; slug: string; title: string }[]>([]);
  const [existing, setExisting] = React.useState<{ courseId: number | null; lessonNumber: number }[]>([]);
  // Once the number has been typed by hand it is left alone.
  const [numberTouched, setNumberTouched] = React.useState(false);

  // Back to where the person came from: the units tab of that course, not the cross-course table.
  const backCourse = courses.find((c) => c.id === (presetCourseId ?? form.courseId));
  const backHref = backCourse ? courseWorkspaceHref(backCourse.slug, "lessons") : "/admin/lessons";

  // A new unit goes after the last one of its course.
  const nextNumber = React.useMemo(() => {
    const inCourse = existing.filter((l) => l.courseId === (form.courseId === "" ? null : form.courseId));
    return inCourse.reduce((max, l) => Math.max(max, l.lessonNumber), 0) + 1;
  }, [existing, form.courseId]);
  React.useEffect(() => {
    if (!numberTouched) setForm((f) => (f.lessonNumber === nextNumber ? f : { ...f, lessonNumber: nextNumber }));
  }, [nextNumber, numberTouched]);

  React.useEffect(() => {
    fetch("/api/admin/custom-tools", { credentials: "include" })
      .then((r) => r.json())
      .then((data) => setCustomTools(data))
      .catch(console.error);
    fetch("/api/admin/lessons", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => setExisting(Array.isArray(data) ? data : []))
      .catch(console.error);
    fetch("/api/admin/courses", { credentials: "include" })
      .then((r) => r.json())
      .then((data) => {
        setCourses(data);
        if (data.length > 0)
          setForm((f) => (f.courseId === "" ? { ...f, courseId: data[0].id } : f));
      })
      .catch(console.error);
  }, []);

  const createMutation = useCreateAdminLesson({
    mutation: {
      onSuccess: (data) => {
        queryClient.invalidateQueries({ queryKey: getGetAdminLessonsQueryKey() });
        setLocation(`/admin/lessons/${data.id}${presetCourseId ? `?courseId=${presetCourseId}` : ""}`);
      },
      onError: (err: any) => {
        setError(err?.data?.message || "建立失敗，請重試");
      },
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!form.slug || !form.title || !form.summary || !form.duration) {
      setError("請填寫所有必填欄位");
      return;
    }

    createMutation.mutate({
      data: {
        courseId: form.courseId === "" ? null : Number(form.courseId),
        slug: form.slug,
        lessonNumber: form.lessonNumber,
        title: form.title,
        summary: form.summary,
        duration: form.duration,
        unlocked: form.unlocked,
        requireAssignment: form.requireAssignment,
        isPublic: form.isPublic,
        tierRequired: form.tierRequired,
        aiToolId: form.aiToolId || null,
        releaseDate: form.releaseDate ? new Date(form.releaseDate).toISOString() : null,
        vimeoUrl: form.vimeoUrl || null,
        googleSlidesUrl: form.googleSlidesUrl || null,
      },
    });
  };

  return (
    <div className="space-y-6 pb-12">
      <Link href={backHref}>
        <span className="inline-flex items-center gap-2 text-muted-foreground hover:text-primary transition-colors cursor-pointer font-medium">
          <ArrowLeft className="w-4 h-4" />
          {backCourse ? `返回「${backCourse.title}」的單元` : "返回單元總表"}
        </span>
      </Link>

      <h1 className="text-2xl font-display font-bold text-foreground">新增單元</h1>

      {error && (
        <div className="bg-destructive/10 border border-destructive/20 text-destructive px-4 py-3 rounded-xl text-sm">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="bg-card rounded-2xl p-6 border border-border/50 shadow-sm space-y-5">
        <div>
          <label className="block text-sm font-medium text-muted-foreground mb-1.5">
            所屬課程 <span className="text-destructive">*</span>
          </label>
          <select
            value={form.courseId}
            onChange={(e) =>
              setForm({ ...form, courseId: e.target.value === "" ? "" : Number(e.target.value) })
            }
            className="w-full px-3 py-2 bg-background border border-border rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-all"
          >
            <option value="">未指派</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}（{c.slug}）
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-muted-foreground mb-1.5">
              單元代碼 (slug) <span className="text-destructive">*</span>
            </label>
            <input
              type="text"
              value={form.slug}
              onChange={(e) => setForm({ ...form, slug: e.target.value })}
              className="w-full px-3 py-2 bg-background border border-border rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-all"
              placeholder={`例如 lesson-${nextNumber}`}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-muted-foreground mb-1.5">
              單元編號（第幾堂） <span className="text-destructive">*</span>
            </label>
            <input
              type="number"
              value={form.lessonNumber}
              onChange={(e) => { setNumberTouched(true); setForm({ ...form, lessonNumber: parseInt(e.target.value) || 0 }); }}
              className="w-full px-3 py-2 bg-background border border-border rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-all"
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-muted-foreground mb-1.5">
            單元標題 <span className="text-destructive">*</span>
          </label>
          <input
            type="text"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            className="w-full px-3 py-2 bg-background border border-border rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-all"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-muted-foreground mb-1.5">
            單元摘要 <span className="text-destructive">*</span>
          </label>
          <textarea
            value={form.summary}
            onChange={(e) => setForm({ ...form, summary: e.target.value })}
            rows={3}
            className="w-full px-3 py-2 bg-background border border-border rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-all resize-none"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-muted-foreground mb-1.5">
              時長 <span className="text-destructive">*</span>
            </label>
            <input
              type="text"
              value={form.duration}
              onChange={(e) => setForm({ ...form, duration: e.target.value })}
              className="w-full px-3 py-2 bg-background border border-border rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-all"
              placeholder="45 分鐘"
            />
          </div>
          <div className="flex items-end">
            <label className="flex items-center gap-3 cursor-pointer">
              <div className="relative">
                <input
                  type="checkbox"
                  checked={form.unlocked}
                  onChange={(e) => setForm({ ...form, unlocked: e.target.checked })}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-muted rounded-full peer-checked:bg-primary transition-colors" />
                <div className="absolute left-0.5 top-0.5 w-5 h-5 bg-white rounded-full shadow-sm transition-transform peer-checked:translate-x-5" />
              </div>
              <span className="text-sm font-medium text-foreground">
                {form.unlocked ? "已開放" : "未開放"}
              </span>
            </label>
          </div>
          <div className="flex items-end">
            <label className="flex items-center gap-3 cursor-pointer">
              <div className="relative">
                <input
                  type="checkbox"
                  checked={form.requireAssignment}
                  onChange={(e) => setForm({ ...form, requireAssignment: e.target.checked })}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-muted rounded-full peer-checked:bg-amber-500 transition-colors" />
                <div className="absolute left-0.5 top-0.5 w-5 h-5 bg-white rounded-full shadow-sm transition-transform peer-checked:translate-x-5" />
              </div>
              <span className="text-sm font-medium text-foreground">
                {form.requireAssignment ? "需繳交作業" : "無需作業"}
              </span>
            </label>
          </div>
          <div className="flex items-end">
            <label className="flex items-center gap-3 cursor-pointer">
              <div className="relative">
                <input
                  type="checkbox"
                  checked={form.isPublic}
                  onChange={(e) => setForm({ ...form, isPublic: e.target.checked })}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-muted rounded-full peer-checked:bg-emerald-500 transition-colors" />
                <div className="absolute left-0.5 top-0.5 w-5 h-5 bg-white rounded-full shadow-sm transition-transform peer-checked:translate-x-5" />
              </div>
              <span className="text-sm font-medium text-foreground">
                {form.isPublic ? "公開試看（免購買）" : "需購買才能觀看"}
              </span>
            </label>
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-muted-foreground mb-1.5">
            觀看權限
          </label>
          <select
            value={form.tierRequired}
            onChange={(e) => setForm({ ...form, tierRequired: e.target.value as "starter" | "full" })}
            className="w-full px-3 py-2 bg-background border border-border rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-all"
          >
            <option value="starter">入門（所有付費學員皆可觀看）</option>
            <option value="full">完整版（需升級完整版才能觀看）</option>
          </select>
          <p className="mt-1 text-xs text-muted-foreground">
            注意：單元是依序解鎖的。若把「完整版」單元插在入門單元中間，入門學員會卡住、後面的單元將無法解鎖。
          </p>
        </div>

        {form.requireAssignment && (
          <div>
            <label className="block text-sm font-medium text-muted-foreground mb-1.5 flex items-center gap-2">
              <Wand2 className="w-4 h-4" />
              連結 AI 工具（作業）
            </label>
            <select
              value={form.aiToolId}
              onChange={(e) => setForm({ ...form, aiToolId: e.target.value })}
              className="w-full px-3 py-2 bg-background border border-border rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-all"
            >
              <option value="">不指定 AI 工具</option>
              <optgroup label="內建工具">
                {AI_TOOLS.map((tool) => (
                  <option key={tool.id} value={tool.id}>
                    {tool.icon} {tool.name}（第 {tool.lessonNumber} 堂）
                  </option>
                ))}
              </optgroup>
              {customTools.length > 0 && (
                <optgroup label="自訂工具">
                  {customTools.map((tool) => (
                    <option key={`custom-${tool.id}`} value={`custom-${tool.id}`}>
                      🛠️ {tool.name}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
            <p className="mt-1.5 text-xs text-muted-foreground">
              {form.aiToolId
                ? `學員完成此單元後，會被引導前往所選的 AI 工具做作業`
                : "未指定工具時，學員仍需繳交文字作業"}
            </p>
          </div>
        )}

        <div>
          <label className="block text-sm font-medium text-muted-foreground mb-1.5">
            開放日期（留空表示立即開放）
          </label>
          <div className="flex items-center gap-3">
            <input
              type="datetime-local"
              value={form.releaseDate}
              onChange={(e) => setForm({ ...form, releaseDate: e.target.value })}
              className="flex-1 px-3 py-2 bg-background border border-border rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-all"
            />
            {form.releaseDate && (
              <button
                type="button"
                onClick={() => setForm({ ...form, releaseDate: "" })}
                className="px-3 py-2 text-sm text-muted-foreground hover:text-destructive bg-muted rounded-lg transition-colors"
              >
                清除
              </button>
            )}
          </div>
          {form.releaseDate && (
            <p className="mt-1.5 text-xs text-muted-foreground">
              此單元將於 {new Date(form.releaseDate).toLocaleString("zh-TW", { year: "numeric", month: "long", day: "numeric", hour: "2-digit", minute: "2-digit" })} 開放給學員
            </p>
          )}
        </div>

        <div>
          <label className="block text-sm font-medium text-muted-foreground mb-1.5 flex items-center gap-2">
            <Video className="w-4 h-4" />
            Vimeo 影片網址
          </label>
          <input
            type="url"
            value={form.vimeoUrl}
            onChange={(e) => setForm({ ...form, vimeoUrl: e.target.value })}
            className="w-full px-3 py-2 bg-background border border-border rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-all"
            placeholder="https://vimeo.com/123456789"
          />
          {form.vimeoUrl && (
            <div className="mt-3">
              <VimeoPlayer url={form.vimeoUrl} />
            </div>
          )}
        </div>

        <div>
          <label className="block text-sm font-medium text-muted-foreground mb-1.5 flex items-center gap-2">
            <Presentation className="w-4 h-4" />
            Google Slides 嵌入網址
          </label>
          <input
            type="url"
            value={form.googleSlidesUrl}
            onChange={(e) => setForm({ ...form, googleSlidesUrl: e.target.value })}
            className="w-full px-3 py-2 bg-background border border-border rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-all"
            placeholder="https://docs.google.com/presentation/d/PRESENTATION_ID/embed"
          />
          <p className="mt-1.5 text-xs text-muted-foreground">
            請將 Google 簡報「發佈到網路」後，貼上嵌入連結
          </p>
        </div>

        <div className="pt-2">
          <button
            type="submit"
            disabled={createMutation.isPending}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-primary text-white rounded-xl font-medium hover:bg-primary/90 transition-colors shadow-md shadow-primary/20 disabled:opacity-50"
          >
            {createMutation.isPending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Save className="w-4 h-4" />
            )}
            建立單元
          </button>
        </div>
        <p className="text-sm text-muted-foreground">建立單元後，可在編輯頁下方「課程內容區塊」新增教材附件下載連結。</p>
      </form>
    </div>
  );
}
