import React from "react";
import { Link, useParams, useLocation, useSearch } from "wouter";
import { courseWorkspaceHref } from "@/lib/course-center";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  Save,
  Loader2,
  Plus,
  Trash2,
  ChevronUp,
  ChevronDown,
  Video,
  Edit,
  Image,
  Upload,
  Presentation,
  Wand2,
} from "lucide-react";
import { AI_TOOLS } from "@/lib/ai-tools-config";
import {
  useGetAdminLesson,
  useUpdateAdminLesson,
  useCreateAdminContent,
  useUpdateAdminContent,
  useDeleteAdminContent,
  useReorderAdminContents,
  getGetAdminLessonQueryKey,
  getGetAdminLessonsQueryKey,
  getGetLessonBySlugQueryKey,
} from "@workspace/api-client-react";
import type { AdminContent } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { VimeoPlayer } from "@/components/vimeo-player";

interface SlideItem {
  id: number;
  lessonId: number;
  orderIndex: number;
  imageUrl: string;
  caption?: string | null;
}

function SlideManager({ lessonId, slides: initialSlides, onUpdate }: {
  lessonId: number;
  slides: SlideItem[];
  onUpdate: () => void;
}) {
  const [slides, setSlides] = React.useState<SlideItem[]>(initialSlides);
  const [isUploading, setIsUploading] = React.useState(false);
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const baseUrl = import.meta.env.VITE_API_BASE_URL || "";

  React.useEffect(() => {
    setSlides(initialSlides);
  }, [initialSlides]);

  const resolveImageUrl = (imageUrl: string) => {
    if (imageUrl.startsWith("http")) return imageUrl;
    if (imageUrl.startsWith("/objects/")) return `${baseUrl}/api/storage${imageUrl}`;
    return `${baseUrl}/api/storage/objects/${imageUrl}`;
  };

  const handleUpload = async (files: FileList) => {
    setIsUploading(true);
    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        if (!file.type.startsWith("image/")) continue;

        const urlRes = await fetch(`${baseUrl}/api/storage/uploads/request-url`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({
            name: file.name,
            size: file.size,
            contentType: file.type,
          }),
        });

        if (!urlRes.ok) throw new Error("無法取得上傳網址");
        const { uploadURL, objectPath } = await urlRes.json();

        const uploadRes = await fetch(uploadURL, {
          method: "PUT",
          headers: { "Content-Type": file.type },
          body: file,
        });

        if (!uploadRes.ok) throw new Error("上傳失敗");

        await fetch(`${baseUrl}/api/admin/lessons/${lessonId}/slides`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ imageUrl: objectPath }),
        });
      }

      onUpdate();
    } catch (err) {
      console.error("Upload error:", err);
      alert("上傳失敗，請重試");
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleDelete = async (slideId: number) => {
    if (!confirm("確定要刪除這張簡報嗎？")) return;
    try {
      await fetch(`${baseUrl}/api/admin/slides/${slideId}`, {
        method: "DELETE",
        credentials: "include",
      });
      onUpdate();
    } catch (err) {
      console.error("Delete error:", err);
    }
  };

  const handleMove = async (index: number, direction: "up" | "down") => {
    const newSlides = [...slides];
    const newIndex = direction === "up" ? index - 1 : index + 1;
    if (newIndex < 0 || newIndex >= newSlides.length) return;

    [newSlides[index], newSlides[newIndex]] = [newSlides[newIndex], newSlides[index]];
    setSlides(newSlides);

    const orderedIds = newSlides.map((s) => s.id);
    try {
      await fetch(`${baseUrl}/api/admin/lessons/${lessonId}/slides/reorder`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ orderedIds }),
      });
      onUpdate();
    } catch (err) {
      console.error("Reorder error:", err);
    }
  };

  return (
    <div className="bg-card rounded-2xl p-6 border border-border/50 shadow-sm space-y-5">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold text-foreground flex items-center gap-2">
          <Presentation className="w-5 h-5 text-primary" />
          課程簡報
        </h2>
        <div className="flex items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={(e) => e.target.files && handleUpload(e.target.files)}
          />
          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={isUploading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm bg-primary/10 text-primary rounded-lg font-medium hover:bg-primary/20 transition-colors disabled:opacity-50"
          >
            {isUploading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Upload className="w-3.5 h-3.5" />
            )}
            上傳簡報圖片
          </button>
        </div>
      </div>

      <p className="text-xs text-muted-foreground">
        上傳簡報頁面的截圖（支援 JPG、PNG 等圖片格式），可一次上傳多張。學員在課程頁面可以全螢幕瀏覽簡報。
      </p>

      {slides.length === 0 ? (
        <div className="text-center py-12 border-2 border-dashed border-border/50 rounded-xl">
          <Image className="w-10 h-10 text-muted-foreground/40 mx-auto mb-3" />
          <p className="text-sm text-muted-foreground">尚未上傳任何簡報</p>
          <p className="text-xs text-muted-foreground/60 mt-1">點擊上方按鈕上傳簡報圖片</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
          {slides.map((slide, idx) => (
            <div
              key={slide.id}
              className="relative group rounded-lg overflow-hidden border border-border/50 bg-background"
            >
              <img
                src={resolveImageUrl(slide.imageUrl)}
                alt={slide.caption || `簡報 ${idx + 1}`}
                className="w-full aspect-[16/9] object-cover"
              />
              <div className="absolute inset-0 bg-black/0 group-hover:bg-black/40 transition-colors flex items-center justify-center gap-1 opacity-0 group-hover:opacity-100">
                {idx > 0 && (
                  <button
                    onClick={() => handleMove(idx, "up")}
                    className="p-1.5 rounded bg-white/90 text-gray-700 hover:bg-white transition-colors"
                  >
                    <ChevronUp className="w-4 h-4" />
                  </button>
                )}
                {idx < slides.length - 1 && (
                  <button
                    onClick={() => handleMove(idx, "down")}
                    className="p-1.5 rounded bg-white/90 text-gray-700 hover:bg-white transition-colors"
                  >
                    <ChevronDown className="w-4 h-4" />
                  </button>
                )}
                <button
                  onClick={() => handleDelete(slide.id)}
                  className="p-1.5 rounded bg-red-500/90 text-white hover:bg-red-600 transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
              <div className="absolute top-1.5 left-1.5 bg-black/60 text-white text-xs px-1.5 py-0.5 rounded">
                {idx + 1}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function AdminLessonEdit() {
  const params = useParams<{ id: string }>();
  const lessonId = parseInt(params.id ?? "0", 10);
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const search = useSearch();

  const { data: lesson, isLoading } = useGetAdminLesson(lessonId, {
    query: { queryKey: getGetAdminLessonQueryKey(lessonId), enabled: lessonId > 0 },
  });

  const [form, setForm] = React.useState({
    courseId: "" as number | "",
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
    gammaUrl: "",
  });

  const [courses, setCourses] = React.useState<{ id: number; slug: string; title: string }[]>([]);

  React.useEffect(() => {
    fetch("/api/admin/courses", { credentials: "include" })
      .then((r) => r.json())
      .then(setCourses)
      .catch(console.error);
  }, []);

  const [contentForm, setContentForm] = React.useState({
    type: "subtitle" as "subtitle" | "keypoint" | "image" | "attachment",
    title: "",
    body: "",
    icon: "",
  });
  const [isUploadingImage, setIsUploadingImage] = React.useState(false);
  const contentImageRef = React.useRef<HTMLInputElement>(null);
  const [editingContentId, setEditingContentId] = React.useState<number | null>(null);
  const [showContentForm, setShowContentForm] = React.useState(false);
  const [contentError, setContentError] = React.useState("");
  const [customTools, setCustomTools] = React.useState<{ id: number; name: string; description: string }[]>([]);

  React.useEffect(() => {
    fetch("/api/admin/custom-tools", { credentials: "include" })
      .then((r) => r.json())
      .then((data) => setCustomTools(data))
      .catch(console.error);
  }, []);

  React.useEffect(() => {
    if (lesson) {
      const rd = lesson.releaseDate;
      let releaseDateLocal = "";
      if (rd) {
        const d = new Date(rd);
        const offset = d.getTimezoneOffset();
        const local = new Date(d.getTime() - offset * 60000);
        releaseDateLocal = local.toISOString().slice(0, 16);
      }
      setForm({
        courseId: ((lesson as { courseId?: number | null }).courseId ?? "") as number | "",
        slug: lesson.slug,
        lessonNumber: lesson.lessonNumber,
        title: lesson.title,
        summary: lesson.summary,
        duration: lesson.duration,
        unlocked: lesson.unlocked,
        requireAssignment: lesson.requireAssignment ?? false,
        isPublic: (lesson as { isPublic?: boolean }).isPublic ?? false,
        tierRequired: ((lesson as { tierRequired?: "starter" | "full" }).tierRequired ?? "starter") as "starter" | "full",
        aiToolId: lesson.aiToolId ?? "",
        releaseDate: releaseDateLocal,
        vimeoUrl: lesson.vimeoUrl ?? "",
        googleSlidesUrl: lesson.googleSlidesUrl ?? "",
        gammaUrl: lesson.gammaUrl ?? "",
      });
    }
  }, [lesson]);

  const updateMutation = useUpdateAdminLesson({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetAdminLessonQueryKey(lessonId) });
        queryClient.invalidateQueries({ queryKey: getGetAdminLessonsQueryKey() });
      },
    },
  });

  const refreshContents = () => {
    queryClient.invalidateQueries({ queryKey: getGetAdminLessonQueryKey(lessonId) });
    if (lesson) queryClient.invalidateQueries({ queryKey: getGetLessonBySlugQueryKey(lesson.slug) });
  };
  const createContentMutation = useCreateAdminContent({
    mutation: {
      onError: (err: any) => setContentError(err?.data?.message || "儲存失敗，請確認登入狀態後重試"),
      onSuccess: () => {
        refreshContents();
        resetContentForm();
      },
    },
  });

  const updateContentMutation = useUpdateAdminContent({
    mutation: {
      onError: (err: any) => setContentError(err?.data?.message || "儲存失敗，請確認登入狀態後重試"),
      onSuccess: () => {
        refreshContents();
        resetContentForm();
      },
    },
  });

  const deleteContentMutation = useDeleteAdminContent({
    mutation: {
      onError: (err: any) => setContentError(err?.data?.message || "刪除失敗，請稍後重試"),
      onSuccess: () => {
        refreshContents();
      },
    },
  });

  const reorderMutation = useReorderAdminContents({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetAdminLessonQueryKey(lessonId) });
      },
    },
  });

  const resetContentForm = () => {
    setContentError("");
    setContentForm({ type: "subtitle", title: "", body: "", icon: "" });
    setEditingContentId(null);
    setShowContentForm(false);
    setIsUploadingImage(false);
  };

  const handleSaveLesson = () => {
    updateMutation.mutate({
      id: lessonId,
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
        gammaUrl: form.gammaUrl || null,
      },
    });
  };

  const handleContentImageUpload = async (file: File) => {
    const baseUrl = import.meta.env.VITE_API_BASE_URL || "";
    setIsUploadingImage(true);
    try {
      const urlRes = await fetch(`${baseUrl}/api/storage/uploads/request-url`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ name: file.name, size: file.size, contentType: file.type }),
      });
      if (!urlRes.ok) throw new Error("無法取得上傳網址");
      const { uploadURL, objectPath } = await urlRes.json();

      const uploadRes = await fetch(uploadURL, {
        method: "PUT",
        headers: { "Content-Type": file.type },
        body: file,
      });
      if (!uploadRes.ok) throw new Error("上傳失敗");

      setContentForm((prev) => ({ ...prev, body: objectPath }));
    } catch (err) {
      console.error("Image upload error:", err);
      alert("圖片上傳失敗，請重試");
    } finally {
      setIsUploadingImage(false);
      if (contentImageRef.current) contentImageRef.current.value = "";
    }
  };

  const handleSaveContent = () => {
    setContentError("");
    if (contentForm.type === "attachment") {
      try {
        const url = new URL(contentForm.body.trim());
        if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) throw new Error();
      } catch {
        setContentError("請輸入不含帳號密碼的完整 HTTP 或 HTTPS 下載網址");
        return;
      }
    }
    const data = {
      type: contentForm.type,
      title: contentForm.title.trim(),
      body: contentForm.type === "attachment" ? contentForm.body.trim() : contentForm.body,
      icon: contentForm.icon || null,
      orderIndex: editingContentId
        ? (lesson?.contents.find((c) => c.id === editingContentId)?.orderIndex ?? 1)
        : (lesson?.contents.length ?? 0) + 1,
    };

    if (editingContentId) {
      updateContentMutation.mutate({ id: editingContentId, data });
    } else {
      createContentMutation.mutate({ id: lessonId, data });
    }
  };

  const handleEditContent = (content: AdminContent) => {
    setContentError("");
    setContentForm({
      type: content.type,
      title: content.title,
      body: content.body,
      icon: content.icon ?? "",
    });
    setEditingContentId(content.id);
    setShowContentForm(true);
  };

  const handleDeleteContent = (id: number, title: string) => {
    if (!confirm(`確定要刪除「${title}」嗎？`)) return;
    deleteContentMutation.mutate({ id });
  };

  const handleMoveContent = (index: number, direction: "up" | "down") => {
    if (!lesson?.contents) return;
    const contents = [...lesson.contents];
    const newIndex = direction === "up" ? index - 1 : index + 1;
    if (newIndex < 0 || newIndex >= contents.length) return;

    [contents[index], contents[newIndex]] = [contents[newIndex], contents[index]];
    const orderedIds = contents.map((c) => c.id);
    reorderMutation.mutate({ id: lessonId, data: { orderedIds } });
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-32">
        <Loader2 className="w-10 h-10 text-primary animate-spin" />
      </div>
    );
  }

  if (!lesson) {
    return (
      <div className="text-center py-20">
        <p className="text-muted-foreground">找不到此課程</p>
        <Link href="/admin/lessons" className="mt-4 inline-block px-4 py-2 bg-primary text-white rounded-xl">返回單元總表</Link>
      </div>
    );
  }

  const isSaving = updateMutation.isPending;
  const ctxCourseId = new URLSearchParams(search).get("courseId") || (lesson as { courseId?: number | null }).courseId || null;
  const backCourse = courses.find((c) => c.id === Number(ctxCourseId));
  const backHref = backCourse ? courseWorkspaceHref(backCourse.slug, "lessons") : ctxCourseId ? `/admin/lessons?courseId=${ctxCourseId}` : "/admin/lessons";

  return (
    <div className="space-y-6 pb-12">
      <div className="flex items-center justify-between">
        <Link href={backHref}>
          <span className="inline-flex items-center gap-2 text-muted-foreground hover:text-primary transition-colors cursor-pointer font-medium">
            <ArrowLeft className="w-4 h-4" />
            {backCourse ? `返回「${backCourse.title}」的單元` : "返回單元總表"}
          </span>
        </Link>
        <button
          onClick={handleSaveLesson}
          disabled={isSaving}
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-primary text-white rounded-xl font-medium hover:bg-primary/90 transition-colors shadow-md shadow-primary/20 disabled:opacity-50"
        >
          {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          儲存變更
        </button>
      </div>

      {updateMutation.isSuccess && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-green-50 border border-green-200 text-green-700 px-4 py-3 rounded-xl text-sm"
        >
          課程已成功儲存
        </motion.div>
      )}

      {updateMutation.isError && (
        <div className="bg-destructive/10 border border-destructive/20 text-destructive px-4 py-3 rounded-xl text-sm">
          儲存失敗，請重試
        </div>
      )}

      <div className="bg-card rounded-2xl p-6 border border-border/50 shadow-sm space-y-5">
        <h2 className="text-lg font-bold text-foreground">基本資訊</h2>

        <div>
          <label className="block text-sm font-medium text-muted-foreground mb-1.5">所屬課程</label>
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
            <label className="block text-sm font-medium text-muted-foreground mb-1.5">單元代碼 (slug)</label>
            <input
              type="text"
              value={form.slug}
              onChange={(e) => setForm({ ...form, slug: e.target.value })}
              className="w-full px-3 py-2 bg-background border border-border rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-all"
              placeholder="lesson-1"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-muted-foreground mb-1.5">單元編號（第幾堂）</label>
            <input
              type="number"
              value={form.lessonNumber}
              onChange={(e) => setForm({ ...form, lessonNumber: parseInt(e.target.value) || 0 })}
              className="w-full px-3 py-2 bg-background border border-border rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-all"
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-muted-foreground mb-1.5">單元標題</label>
          <input
            type="text"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            className="w-full px-3 py-2 bg-background border border-border rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-all"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-muted-foreground mb-1.5">單元摘要</label>
          <textarea
            value={form.summary}
            onChange={(e) => setForm({ ...form, summary: e.target.value })}
            rows={3}
            className="w-full px-3 py-2 bg-background border border-border rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-all resize-none"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-muted-foreground mb-1.5">時長</label>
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
                ? `學員完成此課程後，會被引導前往所選的 AI 工具做作業`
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
              此課程將於 {new Date(form.releaseDate).toLocaleString("zh-TW", { year: "numeric", month: "long", day: "numeric", hour: "2-digit", minute: "2-digit" })} 開放給學員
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
            請將 Google 簡報「發佈到網路」後，貼上嵌入連結。格式：https://docs.google.com/presentation/d/.../embed
          </p>
          {form.googleSlidesUrl && (
            <div className="mt-3 rounded-xl overflow-hidden border border-border/50">
              <iframe
                src={form.googleSlidesUrl.includes("/embed") ? form.googleSlidesUrl : `${form.googleSlidesUrl.replace(/\/edit.*$|\/pub.*$|\/$/, "")}/embed?start=false&loop=false&delayms=3000`}
                className="w-full aspect-[16/9]"
                allowFullScreen
              />
            </div>
          )}
        </div>

        <div>
          <label className="block text-sm font-medium text-muted-foreground mb-1.5 flex items-center gap-2">
            <Presentation className="w-4 h-4" />
            Gamma 簡報網址
          </label>
          <input
            type="url"
            value={form.gammaUrl}
            onChange={(e) => setForm({ ...form, gammaUrl: e.target.value })}
            className={`w-full px-3 py-2 bg-background border rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-all ${form.gammaUrl && !form.gammaUrl.startsWith("https://gamma.app/") ? "border-red-400" : "border-border"}`}
            placeholder="https://gamma.app/embed/..."
          />
          {form.gammaUrl && !form.gammaUrl.startsWith("https://gamma.app/") && (
            <p className="mt-1 text-xs text-red-500">請輸入有效的 Gamma 網址（https://gamma.app/...）</p>
          )}
          <p className="mt-1.5 text-xs text-muted-foreground">
            貼上 Gamma 簡報的分享連結，系統會自動轉換為嵌入格式。支援 gamma.app/docs/ 或 gamma.app/embed/ 連結。
          </p>
          {form.gammaUrl && (
            <div className="mt-3 rounded-xl overflow-hidden border border-border/50">
              <iframe
                src={form.gammaUrl.includes("/embed/") ? form.gammaUrl : form.gammaUrl.replace("/docs/", "/embed/")}
                className="w-full aspect-[16/9]"
                style={{ minHeight: "400px" }}
                allowFullScreen
              />
            </div>
          )}
        </div>
      </div>

      <div className="bg-card rounded-2xl p-6 border border-border/50 shadow-sm space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-foreground">課程內容區塊</h2>
          <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              resetContentForm();
              setContentForm({ type: "attachment", title: "", body: "", icon: "" });
              setShowContentForm(true);
            }}
            className="min-h-11 px-3 py-2 text-sm bg-primary/10 text-primary rounded-lg font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
          >
            新增下載連結
          </button>
          <button
            onClick={() => {
              resetContentForm();
              setShowContentForm(true);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm bg-secondary/10 text-secondary rounded-lg font-medium hover:bg-secondary/20 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            新增區塊
          </button>
          </div>
        </div>
        <p className="text-sm text-muted-foreground">教材附件：先將檔案上傳至你的儲存空間，再新增檔案名稱與分享／下載網址。學員會在單元下方看到下載入口；外部檔案的存取權限仍由儲存平台管理。</p>
        {contentError && <p role="alert" className="text-sm text-destructive">{contentError}</p>}

        {showContentForm && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            className="bg-muted/50 rounded-xl p-4 space-y-3 border border-border/50"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-foreground">
                {editingContentId ? "編輯區塊" : "新增區塊"}
              </h3>
              <button
                onClick={resetContentForm}
                className="text-sm text-muted-foreground hover:text-foreground"
              >
                取消
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="lesson-content-type" className="block text-xs font-medium text-muted-foreground mb-1">類型</label>
                <select
                  id="lesson-content-type"
                  value={contentForm.type}
                  onChange={(e) => {
                    const newType = e.target.value as typeof contentForm.type;
                    setContentForm({
                      ...contentForm,
                      type: newType,
                      body: newType === "image" ? "" : contentForm.body,
                      title: newType === "image" && !contentForm.title ? "參考圖片" : contentForm.title,
                    });
                  }}
                  className="w-full px-3 py-2 bg-background border border-border rounded-lg text-sm outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                >
                  <option value="subtitle">次標題</option>
                  <option value="keypoint">重點</option>
                  <option value="image">參考圖片</option>
                  <option value="attachment">附件下載連結</option>
                </select>
              </div>
              {contentForm.type !== "image" && contentForm.type !== "attachment" && (
                <div>
                  <label className="block text-xs font-medium text-muted-foreground mb-1">圖示 (icon)</label>
                  <input
                    type="text"
                    value={contentForm.icon}
                    onChange={(e) => setContentForm({ ...contentForm, icon: e.target.value })}
                    className="w-full px-3 py-2 bg-background border border-border rounded-lg text-sm outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                    placeholder="zap, rocket, shield..."
                  />
                </div>
              )}
            </div>

            <div>
              <label htmlFor="lesson-content-title" className="block text-xs font-medium text-muted-foreground mb-1">
                {contentForm.type === "attachment" ? "附件名稱" : contentForm.type === "image" ? "圖片說明（標題）" : "標題"}
              </label>
              <input
                id="lesson-content-title"
                type="text"
                maxLength={contentForm.type === "attachment" ? 200 : undefined}
                value={contentForm.title}
                onChange={(e) => setContentForm({ ...contentForm, title: e.target.value })}
                className="w-full px-3 py-2 bg-background border border-border rounded-lg text-sm outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                placeholder={contentForm.type === "image" ? "例：系統架構圖、流程示意圖..." : ""}
              />
            </div>

            {contentForm.type === "attachment" ? (
              <div>
                <label htmlFor="lesson-attachment-url" className="block text-xs font-medium text-muted-foreground mb-1">下載連結</label>
                <input
                  id="lesson-attachment-url"
                  type="url"
                  maxLength={4096}
                  value={contentForm.body}
                  onChange={e => setContentForm({ ...contentForm, body: e.target.value })}
                  placeholder="https://..."
                  aria-describedby="lesson-attachment-help"
                  className="w-full px-3 py-2 bg-background border border-border rounded-lg text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
                />
                <p id="lesson-attachment-help" className="mt-2 text-xs text-muted-foreground">可使用 PDF、ZIP 或雲端硬碟分享網址。請確認學員有權開啟；跨網站連結可能開啟預覽，再由學員下載。</p>
              </div>
            ) : contentForm.type === "image" ? (
              <div className="space-y-3">
                <label className="block text-xs font-medium text-muted-foreground mb-1">上傳圖片</label>
                <input
                  ref={contentImageRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleContentImageUpload(file);
                  }}
                />
                {contentForm.body ? (
                  <div className="relative">
                    <img
                      src={(() => {
                        const baseUrl = import.meta.env.VITE_API_BASE_URL || "";
                        if (contentForm.body.startsWith("http")) return contentForm.body;
                        if (contentForm.body.startsWith("/objects/")) return `${baseUrl}/api/storage${contentForm.body}`;
                        return `${baseUrl}/api/storage/objects/${contentForm.body}`;
                      })()}
                      alt={contentForm.title || "預覽"}
                      className="w-full max-h-64 object-contain rounded-lg border border-border/50 bg-background"
                    />
                    <button
                      onClick={() => {
                        setContentForm({ ...contentForm, body: "" });
                        contentImageRef.current?.click();
                      }}
                      className="absolute top-2 right-2 px-2 py-1 text-xs bg-black/60 text-white rounded-lg hover:bg-black/80 transition-colors"
                    >
                      更換圖片
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => contentImageRef.current?.click()}
                    disabled={isUploadingImage}
                    className="w-full py-8 border-2 border-dashed border-border/50 rounded-xl text-center hover:border-primary/30 hover:bg-primary/5 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {isUploadingImage ? (
                      <div className="flex flex-col items-center gap-2">
                        <Loader2 className="w-6 h-6 text-primary animate-spin" />
                        <span className="text-sm text-muted-foreground">正在上傳...</span>
                      </div>
                    ) : (
                      <div className="flex flex-col items-center gap-2">
                        <Upload className="w-6 h-6 text-muted-foreground/60" />
                        <span className="text-sm text-muted-foreground">點擊選擇圖片上傳</span>
                      </div>
                    )}
                  </button>
                )}
              </div>
            ) : (
              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1">內容</label>
                <textarea
                  value={contentForm.body}
                  onChange={(e) => setContentForm({ ...contentForm, body: e.target.value })}
                  rows={3}
                  className="w-full px-3 py-2 bg-background border border-border rounded-lg text-sm outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary resize-none"
                />
              </div>
            )}

            <button
              onClick={handleSaveContent}
              disabled={
                createContentMutation.isPending ||
                updateContentMutation.isPending ||
                !contentForm.title ||
                !contentForm.body ||
                isUploadingImage
              }
              className="inline-flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors disabled:opacity-50"
            >
              {(createContentMutation.isPending || updateContentMutation.isPending) ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Save className="w-3.5 h-3.5" />
              )}
              {editingContentId ? "更新區塊" : "新增區塊"}
            </button>
          </motion.div>
        )}

        {lesson.contents.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-8">
            尚未新增任何內容區塊
          </p>
        ) : (
          <div className="space-y-2">
            {lesson.contents.map((content, idx) => (
              <div
                key={content.id}
                className="flex items-center gap-3 bg-background rounded-lg p-3 border border-border/50 group"
              >
                <div className="flex flex-col gap-0.5 shrink-0">
                  <button
                    onClick={() => handleMoveContent(idx, "up")}
                    disabled={idx === 0 || reorderMutation.isPending}
                    className="p-0.5 text-muted-foreground hover:text-foreground disabled:opacity-30 transition-colors"
                  >
                    <ChevronUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => handleMoveContent(idx, "down")}
                    disabled={idx === lesson.contents.length - 1 || reorderMutation.isPending}
                    className="p-0.5 text-muted-foreground hover:text-foreground disabled:opacity-30 transition-colors"
                  >
                    <ChevronDown className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className={`text-xs font-bold uppercase px-1.5 py-0.5 rounded ${
                      content.type === "subtitle"
                        ? "bg-primary/10 text-primary"
                        : content.type === "image"
                        ? "bg-orange-100 text-orange-600"
                        : "bg-secondary/10 text-secondary"
                    }`}>
                      {content.type === "attachment" ? "附件" : content.type === "subtitle" ? "次標題" : content.type === "image" ? "圖片" : "重點"}
                    </span>
                    <span className="text-sm font-medium text-foreground truncate">
                      {content.title}
                    </span>
                  </div>
                  {content.type === "image" ? (
                    <div className="flex items-center gap-2 mt-1">
                      <Image className="w-3 h-3 text-muted-foreground" />
                      <span className="text-xs text-muted-foreground">已上傳圖片</span>
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground mt-0.5 truncate">
                      {content.body}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-1 shrink-0 sm:opacity-0 sm:group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                  <button
                    aria-label={`編輯 ${content.title}`}
                    onClick={() => handleEditContent(content)}
                    className="p-1.5 rounded text-muted-foreground hover:bg-primary/10 hover:text-primary transition-colors"
                  >
                    <Edit className="w-3.5 h-3.5" />
                  </button>
                  <button
                    aria-label={`刪除 ${content.title}`}
                    onClick={() => handleDeleteContent(content.id, content.title)}
                    className="p-1.5 rounded text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <SlideManager
        lessonId={lessonId}
        slides={lesson.slides || []}
        onUpdate={() => {
          queryClient.invalidateQueries({ queryKey: getGetAdminLessonQueryKey(lessonId) });
        }}
      />
    </div>
  );
}
