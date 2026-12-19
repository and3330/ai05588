import React from "react";
import { Link, useLocation, useSearch } from "wouter";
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
  ArrowLeft,
  ChevronRight,
} from "lucide-react";
import {
  useGetAdminLessons,
  useDeleteAdminLesson,
  getGetAdminLessonsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";

interface Course {
  id: number;
  slug: string;
  title: string;
  subtitle?: string | null;
  coverImageUrl?: string | null;
  isActive: boolean;
  comingSoon: boolean;
  sortOrder: number;
}

export default function AdminLessons() {
  const { data: lessons, isLoading } = useGetAdminLessons();
  const queryClient = useQueryClient();
  const [, setLocation] = useLocation();
  const search = useSearch();
  const [deletingId, setDeletingId] = React.useState<number | null>(null);
  const [reorderMode, setReorderMode] = React.useState(false);
  const [orderedLessons, setOrderedLessons] = React.useState<any[]>([]);
  const [saving, setSaving] = React.useState(false);
  const [dragIdx, setDragIdx] = React.useState<number | null>(null);
  const [dragOverIdx, setDragOverIdx] = React.useState<number | null>(null);
  const [courses, setCourses] = React.useState<Course[]>([]);

  const selectedCourseId = React.useMemo(() => {
    const params = new URLSearchParams(search);
    const v = params.get("courseId");
    return v ? parseInt(v, 10) : null;
  }, [search]);

  React.useEffect(() => {
    fetch("/api/admin/courses", { credentials: "include" })
      .then((r) => r.json())
      .then((data) => setCourses(Array.isArray(data) ? data : []))
      .catch(console.error);
  }, []);

  const courseLessons = React.useMemo(() => {
    if (!lessons) return [];
    if (selectedCourseId === null) return [];
    return lessons.filter((l: any) => l.courseId === selectedCourseId);
  }, [lessons, selectedCourseId]);

  React.useEffect(() => {
    setOrderedLessons([...courseLessons]);
  }, [courseLessons.length, selectedCourseId]);

  React.useEffect(() => {
    setReorderMode(false);
  }, [selectedCourseId]);

  const selectedCourse = React.useMemo(
    () => courses.find((c) => c.id === selectedCourseId) || null,
    [courses, selectedCourseId],
  );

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

  const handleDragStart = (idx: number) => setDragIdx(idx);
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
    setOrderedLessons([...courseLessons]);
    setReorderMode(false);
  };

  const hasChanges = React.useMemo(() => {
    return orderedLessons.some((l, i) => l.id !== courseLessons[i]?.id);
  }, [orderedLessons, courseLessons]);

  const displayLessons = reorderMode ? orderedLessons : courseLessons;

  // === 課程卡片列表（首頁） ===
  if (selectedCourseId === null) {
    const courseStats = courses.map((c) => {
      const courseLessons = (lessons || []).filter((l: any) => l.courseId === c.id);
      const released = courseLessons.filter((l: any) => l.unlocked).length;
      return { course: c, total: courseLessons.length, released };
    });
    const orphanLessons = (lessons || []).filter((l: any) => !l.courseId);

    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <h1 className="text-2xl font-display font-bold text-foreground flex items-center gap-2">
            <BookOpen className="w-6 h-6 text-primary" />
            單元總表（跨課程）
          </h1>
          <Link href="/admin/courses" className="text-sm font-medium text-primary hover:underline">前往課程中心</Link>
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="w-8 h-8 text-primary animate-spin" />
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {courseStats.map(({ course, total, released }) => (
                <button
                  key={course.id}
                  onClick={() => setLocation(`/admin/lessons?courseId=${course.id}`)}
                  className="text-left bg-card rounded-2xl p-6 border border-border/50 shadow-sm hover:shadow-lg hover:border-primary/40 transition-all group"
                >
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center text-primary shrink-0 group-hover:bg-primary/15 transition-colors">
                        <BookOpen className="w-6 h-6" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-bold text-foreground truncate">{course.title}</h3>
                        <p className="text-xs text-muted-foreground font-mono mt-0.5">{course.slug}</p>
                      </div>
                    </div>
                    <ChevronRight className="w-5 h-5 text-muted-foreground group-hover:text-primary group-hover:translate-x-1 transition-all shrink-0 mt-3" />
                  </div>
                  {course.subtitle && (
                    <p className="text-sm text-muted-foreground line-clamp-2 mb-3">{course.subtitle}</p>
                  )}
                  <div className="flex items-center gap-4 text-sm">
                    <div className="flex items-center gap-1.5">
                      <span className="font-bold text-foreground tabular-nums">{total}</span>
                      <span className="text-muted-foreground">堂課</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Unlock className="w-3.5 h-3.5 text-green-500" />
                      <span className="text-green-600 tabular-nums font-medium">{released}</span>
                      <span className="text-muted-foreground">已開放</span>
                    </div>
                    {course.comingSoon && (
                      <span className="ml-auto inline-block px-2 py-0.5 rounded-full text-[10px] font-medium bg-amber-100 text-amber-700">
                        即將上線
                      </span>
                    )}
                    {!course.isActive && (
                      <span className="ml-auto inline-block px-2 py-0.5 rounded-full text-[10px] font-medium bg-gray-100 text-gray-600">
                        已停用
                      </span>
                    )}
                  </div>
                </button>
              ))}
            </div>

            {orphanLessons.length > 0 && (
              <button
                onClick={() => setLocation(`/admin/lessons?courseId=0`)}
                className="w-full text-left bg-amber-50 border border-amber-200 rounded-2xl p-5 hover:bg-amber-100 transition-colors"
              >
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h3 className="font-bold text-amber-900">未分類課程</h3>
                    <p className="text-sm text-amber-700 mt-0.5">
                      有 {orphanLessons.length} 堂課尚未指派所屬課程系列，建議盡快歸類
                    </p>
                  </div>
                  <ChevronRight className="w-5 h-5 text-amber-600 shrink-0" />
                </div>
              </button>
            )}
          </>
        )}
      </div>
    );
  }

  // === 課程詳細列表（點進去後） ===
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-4">
        {selectedCourse ? (
          <Link href={`/admin/courses?course=${encodeURIComponent(selectedCourse.slug)}&tab=lessons`} data-testid="link-back-course-workspace" className="inline-flex items-center gap-2 text-muted-foreground hover:text-primary transition-colors text-sm font-medium">
            <ArrowLeft className="w-4 h-4" />
            返回課程工作區
          </Link>
        ) : (
          <button onClick={() => setLocation("/admin/lessons")} className="inline-flex items-center gap-2 text-muted-foreground hover:text-primary transition-colors text-sm font-medium">
            <ArrowLeft className="w-4 h-4" />
            返回單元總表
          </button>
        )}
      </div>

      <div className="flex items-center justify-between flex-wrap gap-3">
        <h1 className="text-2xl font-display font-bold text-foreground flex items-center gap-2">
          <BookOpen className="w-6 h-6 text-primary" />
          {selectedCourse?.title ?? (selectedCourseId === 0 ? "未分類課程" : `課程 #${selectedCourseId}`)}
          <span className="text-sm font-normal text-muted-foreground">
            （{courseLessons.length} 堂）
          </span>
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
              {courseLessons.length > 1 && (
                <button
                  onClick={() => setReorderMode(true)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 border border-primary/30 text-primary rounded-xl font-medium hover:bg-primary/5 transition-colors text-sm"
                >
                  <GripVertical className="w-4 h-4" />
                  調整順序
                </button>
              )}
              <Link href={`/admin/lessons/new?courseId=${selectedCourseId}`} data-testid="link-new-lesson" className="inline-flex items-center gap-2 px-4 py-2.5 bg-primary text-white rounded-xl font-medium hover:bg-primary/90 transition-colors shadow-md shadow-primary/20">
                <Plus className="w-4 h-4" />
                新增單元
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
          <p className="text-muted-foreground">這門課還沒有任何單元，點擊「新建課程」開始建立。</p>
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
                    <h3 className="font-bold text-foreground truncate">{lesson.title}</h3>
                    {lesson.vimeoUrl && <Video className="w-4 h-4 text-blue-500 shrink-0" />}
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
                      onClick={() => setLocation(`/admin/lessons/${lesson.id}?courseId=${selectedCourseId}`)}
                      aria-label={`編輯 ${lesson.title}`}
                      data-testid={`button-edit-lesson-${lesson.id}`}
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
