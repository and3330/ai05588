import React from "react";
import { Link, useLocation } from "wouter";
import { motion } from "framer-motion";
import {
  Plus,
  Edit,
  Trash2,
  Loader2,
  BookOpen,
  Video,
  Lock,
  Unlock,
  Calendar,
  GripVertical,
  Save,
  X,
} from "lucide-react";
import {
  useGetAdminLessons,
  useDeleteAdminLesson,
  getGetAdminLessonsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";

export default function AdminLessons() {
  const { data: lessons, isLoading } = useGetAdminLessons();
  const queryClient = useQueryClient();
  const [, setLocation] = useLocation();
  const [deletingId, setDeletingId] = React.useState<number | null>(null);
  const [reorderMode, setReorderMode] = React.useState(false);
  const [orderedLessons, setOrderedLessons] = React.useState<any[]>([]);
  const [saving, setSaving] = React.useState(false);
  const [dragIdx, setDragIdx] = React.useState<number | null>(null);
  const [dragOverIdx, setDragOverIdx] = React.useState<number | null>(null);

  React.useEffect(() => {
    if (lessons) setOrderedLessons([...lessons]);
  }, [lessons]);

  const deleteMutation = useDeleteAdminLesson({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetAdminLessonsQueryKey() });
        setDeletingId(null);
      },
      onError: () => {
        setDeletingId(null);
      },
    },
  });

  const handleDelete = (id: number, title: string) => {
    if (!confirm(`確定要刪除課程「${title}」嗎？此操作無法復原。`)) return;
    setDeletingId(id);
    deleteMutation.mutate({ id });
  };

  const handleDragStart = (idx: number) => {
    setDragIdx(idx);
  };

  const handleDragOver = (e: React.DragEvent, idx: number) => {
    e.preventDefault();
    if (dragIdx === null || dragIdx === idx) return;
    setDragOverIdx(idx);
  };

  const handleDrop = (idx: number) => {
    if (dragIdx === null || dragIdx === idx) {
      setDragIdx(null);
      setDragOverIdx(null);
      return;
    }
    const updated = [...orderedLessons];
    const [moved] = updated.splice(dragIdx, 1);
    updated.splice(idx, 0, moved);
    setOrderedLessons(updated);
    setDragIdx(null);
    setDragOverIdx(null);
  };

  const handleDragEnd = () => {
    setDragIdx(null);
    setDragOverIdx(null);
  };

  const handleSaveOrder = async () => {
    setSaving(true);
    try {
      const r = await fetch("/api/admin/lessons/reorder", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ orderedIds: orderedLessons.map((l) => l.id) }),
      });
      if (r.ok) {
        await queryClient.invalidateQueries({ queryKey: getGetAdminLessonsQueryKey() });
        setReorderMode(false);
      } else {
        let msg = `儲存失敗（HTTP ${r.status}）`;
        try {
          const data = await r.json();
          if (data?.message) msg = data.message;
        } catch {}
        alert(msg);
      }
    } catch (err) {
      alert(`儲存失敗：${err instanceof Error ? err.message : "網路錯誤"}`);
    }
    setSaving(false);
  };

  const handleCancelReorder = () => {
    if (lessons) setOrderedLessons([...lessons]);
    setReorderMode(false);
  };

  const hasChanges = React.useMemo(() => {
    if (!lessons) return false;
    return orderedLessons.some((l, i) => l.id !== lessons[i]?.id);
  }, [orderedLessons, lessons]);

  const displayLessons = reorderMode ? orderedLessons : (lessons || []);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h1 className="text-2xl font-display font-bold text-foreground flex items-center gap-2">
          <BookOpen className="w-6 h-6 text-primary" />
          課程管理
        </h1>
        <div className="flex items-center gap-2">
          {reorderMode ? (
            <>
              <button
                onClick={handleCancelReorder}
                disabled={saving}
                className="inline-flex items-center gap-2 px-4 py-2.5 border border-border rounded-xl font-medium hover:bg-muted transition-colors text-sm"
              >
                <X className="w-4 h-4" />
                取消
              </button>
              <button
                onClick={handleSaveOrder}
                disabled={saving || !hasChanges}
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-green-600 text-white rounded-xl font-medium hover:bg-green-700 transition-colors shadow-md text-sm disabled:opacity-50"
              >
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                儲存排序
              </button>
            </>
          ) : (
            <>
              {(lessons?.length ?? 0) > 1 && (
                <button
                  onClick={() => setReorderMode(true)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 border border-primary/30 text-primary rounded-xl font-medium hover:bg-primary/5 transition-colors text-sm"
                >
                  <GripVertical className="w-4 h-4" />
                  調整順序
                </button>
              )}
              <Link href="/admin/lessons/new">
                <button className="inline-flex items-center gap-2 px-4 py-2.5 bg-primary text-white rounded-xl font-medium hover:bg-primary/90 transition-colors shadow-md shadow-primary/20">
                  <Plus className="w-4 h-4" />
                  新建課程
                </button>
              </Link>
            </>
          )}
        </div>
      </div>

      {reorderMode && (
        <div className="bg-primary/5 border border-primary/20 rounded-xl p-3 text-sm text-primary flex items-center gap-2">
          <GripVertical className="w-4 h-4" />
          拖曳課程卡片來調整順序，完成後按「儲存排序」
        </div>
      )}

      {isLoading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-8 h-8 text-primary animate-spin" />
        </div>
      ) : !displayLessons?.length ? (
        <div className="text-center py-20">
          <BookOpen className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
          <p className="text-muted-foreground">目前還沒有課程，點擊「新建課程」開始建立。</p>
        </div>
      ) : (
        <div className="space-y-2">
          {displayLessons.map((lesson, idx) => (
            <motion.div
              key={lesson.id}
              layout={reorderMode}
              initial={!reorderMode ? { opacity: 0, y: 10 } : false}
              animate={{ opacity: 1, y: 0 }}
              transition={!reorderMode ? { delay: idx * 0.03 } : { type: "spring", stiffness: 300, damping: 30 }}
              draggable={reorderMode}
              onDragStart={() => handleDragStart(idx)}
              onDragOver={(e) => handleDragOver(e, idx)}
              onDrop={() => handleDrop(idx)}
              onDragEnd={handleDragEnd}
              className={`bg-card rounded-xl p-4 sm:p-5 border shadow-sm transition-all ${
                reorderMode
                  ? `cursor-grab active:cursor-grabbing select-none ${
                      dragIdx === idx ? "opacity-50 border-primary shadow-lg scale-[0.98]" : ""
                    } ${dragOverIdx === idx ? "border-primary border-2 bg-primary/5" : "border-border/50"}`
                  : "border-border/50 hover:shadow-md"
              }`}
            >
              <div className="flex items-center gap-4">
                {reorderMode && (
                  <div className="shrink-0 text-muted-foreground">
                    <GripVertical className="w-5 h-5" />
                  </div>
                )}

                <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center text-primary font-bold text-sm shrink-0">
                  {reorderMode ? idx + 1 : lesson.lessonNumber}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <h3 className="font-bold text-foreground truncate">
                      {lesson.title}
                    </h3>
                    {lesson.vimeoUrl && (
                      <Video className="w-4 h-4 text-blue-500 shrink-0" />
                    )}
                  </div>
                  <div className="flex items-center gap-3 text-sm text-muted-foreground flex-wrap">
                    <span className="truncate">{lesson.slug}</span>
                    <span>{lesson.duration}</span>
                    <span className="inline-flex items-center gap-1">
                      {lesson.unlocked ? (
                        <>
                          <Unlock className="w-3 h-3 text-green-500" />
                          <span className="text-green-600">已開放</span>
                        </>
                      ) : (
                        <>
                          <Lock className="w-3 h-3 text-muted-foreground" />
                          <span>未開放</span>
                        </>
                      )}
                    </span>
                    {(lesson as any).releaseDate && (
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="w-3 h-3 text-blue-500" />
                        <span className={new Date((lesson as any).releaseDate) > new Date() ? "text-amber-600" : "text-blue-600"}>
                          {new Date((lesson as any).releaseDate).toLocaleDateString("zh-TW", { month: "numeric", day: "numeric" })}
                          {new Date((lesson as any).releaseDate) > new Date() ? " 開放" : " 已開放"}
                        </span>
                      </span>
                    )}
                  </div>
                </div>

                {!reorderMode && (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() => setLocation(`/admin/lessons/${lesson.id}`)}
                      className="p-2 rounded-lg text-muted-foreground hover:bg-primary/10 hover:text-primary transition-colors"
                      title="編輯"
                    >
                      <Edit className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleDelete(lesson.id, lesson.title)}
                      disabled={deletingId === lesson.id}
                      className="p-2 rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-colors disabled:opacity-50"
                      title="刪除"
                    >
                      {deletingId === lesson.id ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Trash2 className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                )}
              </div>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}
