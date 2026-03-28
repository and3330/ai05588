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

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-display font-bold text-foreground flex items-center gap-2">
          <BookOpen className="w-6 h-6 text-primary" />
          課程管理
        </h1>
        <Link href="/admin/lessons/new">
          <button className="inline-flex items-center gap-2 px-4 py-2.5 bg-primary text-white rounded-xl font-medium hover:bg-primary/90 transition-colors shadow-md shadow-primary/20">
            <Plus className="w-4 h-4" />
            新建課程
          </button>
        </Link>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-8 h-8 text-primary animate-spin" />
        </div>
      ) : !lessons?.length ? (
        <div className="text-center py-20">
          <BookOpen className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
          <p className="text-muted-foreground">目前還沒有課程，點擊「新建課程」開始建立。</p>
        </div>
      ) : (
        <div className="space-y-3">
          {lessons.map((lesson, idx) => (
            <motion.div
              key={lesson.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.03 }}
              className="bg-card rounded-xl p-4 sm:p-5 border border-border/50 shadow-sm hover:shadow-md transition-shadow"
            >
              <div className="flex items-center gap-4">
                <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center text-primary font-bold text-sm shrink-0">
                  {lesson.lessonNumber}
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
              </div>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}
