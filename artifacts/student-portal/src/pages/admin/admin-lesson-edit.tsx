import React from "react";
import { Link, useParams, useLocation } from "wouter";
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
} from "lucide-react";
import {
  useGetAdminLesson,
  useUpdateAdminLesson,
  useCreateAdminContent,
  useUpdateAdminContent,
  useDeleteAdminContent,
  useReorderAdminContents,
  getGetAdminLessonQueryKey,
  getGetAdminLessonsQueryKey,
} from "@workspace/api-client-react";
import type { AdminContent } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { VimeoPlayer } from "@/components/vimeo-player";

export default function AdminLessonEdit() {
  const params = useParams<{ id: string }>();
  const lessonId = parseInt(params.id ?? "0", 10);
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();

  const { data: lesson, isLoading } = useGetAdminLesson(lessonId, {
    query: { queryKey: getGetAdminLessonQueryKey(lessonId), enabled: lessonId > 0 },
  });

  const [form, setForm] = React.useState({
    slug: "",
    lessonNumber: 1,
    title: "",
    summary: "",
    duration: "",
    unlocked: false,
    vimeoUrl: "",
  });

  const [contentForm, setContentForm] = React.useState({
    type: "subtitle" as "subtitle" | "keypoint",
    title: "",
    body: "",
    icon: "",
  });
  const [editingContentId, setEditingContentId] = React.useState<number | null>(null);
  const [showContentForm, setShowContentForm] = React.useState(false);

  React.useEffect(() => {
    if (lesson) {
      setForm({
        slug: lesson.slug,
        lessonNumber: lesson.lessonNumber,
        title: lesson.title,
        summary: lesson.summary,
        duration: lesson.duration,
        unlocked: lesson.unlocked,
        vimeoUrl: lesson.vimeoUrl ?? "",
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

  const createContentMutation = useCreateAdminContent({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetAdminLessonQueryKey(lessonId) });
        resetContentForm();
      },
    },
  });

  const updateContentMutation = useUpdateAdminContent({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetAdminLessonQueryKey(lessonId) });
        resetContentForm();
      },
    },
  });

  const deleteContentMutation = useDeleteAdminContent({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetAdminLessonQueryKey(lessonId) });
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
    setContentForm({ type: "subtitle", title: "", body: "", icon: "" });
    setEditingContentId(null);
    setShowContentForm(false);
  };

  const handleSaveLesson = () => {
    updateMutation.mutate({
      id: lessonId,
      data: {
        slug: form.slug,
        lessonNumber: form.lessonNumber,
        title: form.title,
        summary: form.summary,
        duration: form.duration,
        unlocked: form.unlocked,
        vimeoUrl: form.vimeoUrl || null,
      },
    });
  };

  const handleSaveContent = () => {
    const data = {
      type: contentForm.type as "subtitle" | "keypoint",
      title: contentForm.title,
      body: contentForm.body,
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
    setContentForm({
      type: content.type as "subtitle" | "keypoint",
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
        <Link href="/admin/lessons">
          <button className="mt-4 px-4 py-2 bg-primary text-white rounded-xl">返回課程列表</button>
        </Link>
      </div>
    );
  }

  const isSaving = updateMutation.isPending;

  return (
    <div className="space-y-6 pb-12">
      <div className="flex items-center justify-between">
        <Link href="/admin/lessons">
          <span className="inline-flex items-center gap-2 text-muted-foreground hover:text-primary transition-colors cursor-pointer font-medium">
            <ArrowLeft className="w-4 h-4" />
            返回課程列表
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

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-muted-foreground mb-1.5">課程代碼 (slug)</label>
            <input
              type="text"
              value={form.slug}
              onChange={(e) => setForm({ ...form, slug: e.target.value })}
              className="w-full px-3 py-2 bg-background border border-border rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-all"
              placeholder="lesson-1"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-muted-foreground mb-1.5">課程編號</label>
            <input
              type="number"
              value={form.lessonNumber}
              onChange={(e) => setForm({ ...form, lessonNumber: parseInt(e.target.value) || 0 })}
              className="w-full px-3 py-2 bg-background border border-border rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-all"
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-muted-foreground mb-1.5">課程標題</label>
          <input
            type="text"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            className="w-full px-3 py-2 bg-background border border-border rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-all"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-muted-foreground mb-1.5">課程摘要</label>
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
      </div>

      <div className="bg-card rounded-2xl p-6 border border-border/50 shadow-sm space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-foreground">課程內容區塊</h2>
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
                <label className="block text-xs font-medium text-muted-foreground mb-1">類型</label>
                <select
                  value={contentForm.type}
                  onChange={(e) => setContentForm({ ...contentForm, type: e.target.value as "subtitle" | "keypoint" })}
                  className="w-full px-3 py-2 bg-background border border-border rounded-lg text-sm outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                >
                  <option value="subtitle">次標題</option>
                  <option value="keypoint">重點</option>
                </select>
              </div>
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
            </div>

            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">標題</label>
              <input
                type="text"
                value={contentForm.title}
                onChange={(e) => setContentForm({ ...contentForm, title: e.target.value })}
                className="w-full px-3 py-2 bg-background border border-border rounded-lg text-sm outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">內容</label>
              <textarea
                value={contentForm.body}
                onChange={(e) => setContentForm({ ...contentForm, body: e.target.value })}
                rows={3}
                className="w-full px-3 py-2 bg-background border border-border rounded-lg text-sm outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary resize-none"
              />
            </div>

            <button
              onClick={handleSaveContent}
              disabled={createContentMutation.isPending || updateContentMutation.isPending || !contentForm.title || !contentForm.body}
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
                        : "bg-secondary/10 text-secondary"
                    }`}>
                      {content.type === "subtitle" ? "次標題" : "重點"}
                    </span>
                    <span className="text-sm font-medium text-foreground truncate">
                      {content.title}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground mt-0.5 truncate">
                    {content.body}
                  </p>
                </div>

                <div className="flex items-center gap-1 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button
                    onClick={() => handleEditContent(content)}
                    className="p-1.5 rounded text-muted-foreground hover:bg-primary/10 hover:text-primary transition-colors"
                  >
                    <Edit className="w-3.5 h-3.5" />
                  </button>
                  <button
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
    </div>
  );
}
