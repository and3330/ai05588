import React from "react";
import { useGetMe } from "@workspace/api-client-react";
import {
  Loader2,
  Search,
  BarChart3,
  CheckCircle2,
  Circle,
  AlertCircle,
  ChevronDown,
  ChevronUp,
} from "lucide-react";

interface Lesson {
  id: number;
  lessonNumber: number;
  title: string;
  courseId: number | null;
  courseTitle: string | null;
}

interface StudentProgress {
  id: number;
  name: string;
  email: string;
  createdAt: string;
  completedCount: number;
  totalLessons: number;
  progressPercent: number;
  completedLessonIds: number[];
}

interface ProgressData {
  lessons: Lesson[];
  students: StudentProgress[];
}

export default function AdminProgress() {
  const { data: currentUser, isLoading: authLoading } = useGetMe();
  const [data, setData] = React.useState<ProgressData | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [search, setSearch] = React.useState("");
  const [expandedId, setExpandedId] = React.useState<number | null>(null);
  const [sortBy, setSortBy] = React.useState<"progress" | "name" | "date">("progress");

  const isAdmin = currentUser?.role === "admin";

  React.useEffect(() => {
    if (authLoading || !isAdmin) return;

    async function fetchProgress() {
      try {
        setError(null);
        const res = await fetch(`/api/admin/progress`, { credentials: "include" });
        if (!res.ok) throw new Error(`伺服器回應錯誤 (${res.status})`);
        const result = await res.json();
        setData(result);
      } catch (err) {
        console.error(err);
        setError(err instanceof Error ? err.message : "載入學習進度失敗");
      } finally {
        setLoading(false);
      }
    }
    fetchProgress();
  }, [authLoading, isAdmin]);

  if (authLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 text-primary animate-spin" />
      </div>
    );
  }

  if (!isAdmin) {
    return <div className="text-center py-20 text-muted-foreground">沒有權限</div>;
  }

  const students = data?.students ?? [];
  const lessons = data?.lessons ?? [];

  const filtered = students.filter(
    (s) =>
      !search ||
      s.name.toLowerCase().includes(search.toLowerCase()) ||
      s.email.toLowerCase().includes(search.toLowerCase()),
  );

  const sorted = [...filtered].sort((a, b) => {
    if (sortBy === "progress") return b.progressPercent - a.progressPercent;
    if (sortBy === "name") return a.name.localeCompare(b.name, "zh-TW");
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });

  const avgProgress =
    students.length > 0
      ? Math.round(students.reduce((sum, s) => sum + s.progressPercent, 0) / students.length)
      : 0;
  const fullyCompleted = students.filter((s) => s.progressPercent === 100).length;
  const neverStarted = students.filter((s) => s.completedCount === 0).length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-display font-bold text-foreground">學習進度總覽</h1>
        <p className="text-muted-foreground mt-1">查看每位學員的課程完成狀態</p>
      </div>

      {!loading && !error && data && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <StatCard label="學員總數" value={students.length} />
          <StatCard label="平均進度" value={`${avgProgress}%`} />
          <StatCard label="已完課" value={fullyCompleted} accent="green" />
          <StatCard label="尚未開始" value={neverStarted} accent="orange" />
        </div>
      )}

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input
            type="text"
            placeholder="搜尋姓名或 Email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-border bg-white text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
          />
        </div>
        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
          className="px-4 py-2.5 rounded-xl border border-border bg-white text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all appearance-none cursor-pointer"
        >
          <option value="progress">依進度排序</option>
          <option value="name">依姓名排序</option>
          <option value="date">依註冊時間排序</option>
        </select>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-8 h-8 text-primary animate-spin" />
        </div>
      ) : error ? (
        <div className="text-center py-20">
          <AlertCircle className="w-12 h-12 text-destructive/50 mx-auto mb-4" />
          <p className="text-destructive font-medium mb-2">載入失敗</p>
          <p className="text-sm text-muted-foreground">{error}</p>
        </div>
      ) : sorted.length === 0 ? (
        <div className="text-center py-20">
          <BarChart3 className="w-12 h-12 text-muted-foreground/30 mx-auto mb-4" />
          <p className="text-muted-foreground">沒有找到符合條件的學員</p>
        </div>
      ) : (
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">共 {sorted.length} 位學員</p>
          {sorted.map((student) => (
            <StudentRow
              key={student.id}
              student={student}
              lessons={lessons}
              expanded={expandedId === student.id}
              onToggle={() =>
                setExpandedId(expandedId === student.id ? null : student.id)
              }
            />
          ))}
        </div>
      )}
    </div>
  );
}

function StatCard({
  label,
  value,
  accent,
}: {
  label: string;
  value: string | number;
  accent?: "green" | "orange";
}) {
  const colors =
    accent === "green"
      ? "bg-green-50 border-green-200"
      : accent === "orange"
        ? "bg-orange-50 border-orange-200"
        : "bg-white border-border";

  return (
    <div className={`rounded-xl border p-4 ${colors}`}>
      <p className="text-xs text-muted-foreground mb-1">{label}</p>
      <p className="text-xl font-bold text-foreground">{value}</p>
    </div>
  );
}

function StudentRow({
  student,
  lessons,
  expanded,
  onToggle,
}: {
  student: StudentProgress;
  lessons: Lesson[];
  expanded: boolean;
  onToggle: () => void;
}) {
  const completedSet = new Set(student.completedLessonIds);
  const courseGroups = new Map<number | null, { title: string; lessons: Lesson[] }>();
  for (const lesson of lessons) {
    const courseId = lesson.courseId ?? null;
    if (!courseGroups.has(courseId)) {
      courseGroups.set(courseId, {
        title: lesson.courseTitle || (courseId == null ? "尚未歸屬課程的單元" : "未命名課程"),
        lessons: [],
      });
    }
    courseGroups.get(courseId)!.lessons.push(lesson);
  }
  const barColor =
    student.progressPercent === 100
      ? "bg-green-500"
      : student.progressPercent >= 50
        ? "bg-primary"
        : student.progressPercent > 0
          ? "bg-amber-500"
          : "bg-gray-300";

  return (
    <div className="rounded-xl border border-border bg-white overflow-hidden">
      <button
        onClick={onToggle}
        className="w-full px-4 py-4 flex items-center gap-4 hover:bg-muted/30 transition-colors text-left"
      >
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <span className="font-medium text-foreground truncate">{student.name}</span>
            <span className="text-xs text-muted-foreground hidden sm:inline">{student.email}</span>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex-1 max-w-xs h-2 bg-muted rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${barColor}`}
                style={{ width: `${student.progressPercent}%` }}
              />
            </div>
            <span className="text-sm font-medium text-muted-foreground whitespace-nowrap">
              {student.completedCount}/{student.totalLessons} 堂
            </span>
          </div>
        </div>
        <span
          className={`text-sm font-bold whitespace-nowrap ${
            student.progressPercent === 100
              ? "text-green-600"
              : student.progressPercent > 0
                ? "text-primary"
                : "text-muted-foreground"
          }`}
        >
          {student.progressPercent}%
        </span>
        {expanded ? (
          <ChevronUp className="w-4 h-4 text-muted-foreground shrink-0" />
        ) : (
          <ChevronDown className="w-4 h-4 text-muted-foreground shrink-0" />
        )}
      </button>

      {expanded && (
        <div className="px-4 pb-4 border-t border-border pt-3">
          <p className="text-xs text-muted-foreground mb-1 sm:hidden">{student.email}</p>
          <p className="text-xs text-muted-foreground mb-3">
            註冊時間：{new Date(student.createdAt).toLocaleDateString("zh-TW")}
          </p>
          <div className="space-y-5">
            {Array.from(courseGroups, ([courseId, group]) => {
              const courseLessons = [...group.lessons].sort(
                (a, b) => a.lessonNumber - b.lessonNumber || a.id - b.id,
              );
              const completed = courseLessons.filter((lesson) => completedSet.has(lesson.id)).length;
              const percent = Math.round((completed / courseLessons.length) * 100);
              return (
                <section key={courseId ?? "unassigned"} className="min-w-0 rounded-xl border border-border p-3 sm:p-4" aria-label={group.title}>
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-semibold text-sm text-foreground break-words">{group.title}</h3>
                    <span className="text-xs text-muted-foreground whitespace-nowrap">
                      已完成 {completed}/{courseLessons.length} 堂 · {percent}%
                    </span>
                  </div>
                  <div className="mb-3 h-1.5 overflow-hidden rounded-full bg-muted">
                    <div className={`h-full rounded-full ${percent === 100 ? "bg-green-500" : "bg-primary"}`} style={{ width: `${percent}%` }} />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {courseLessons.map((lesson) => {
              const done = completedSet.has(lesson.id);
              return (
                <div
                  key={lesson.id}
                  className={`flex min-w-0 items-center gap-2 px-3 py-2 rounded-lg text-sm ${
                    done
                      ? "bg-green-50 text-green-700"
                      : "bg-muted/50 text-muted-foreground"
                  }`}
                >
                  {done ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                  ) : (
                    <Circle className="w-4 h-4 shrink-0" />
                  )}
                  <span className="min-w-0 break-words">
                    第{lesson.lessonNumber}堂 {lesson.title}
                  </span>
                </div>
              );
            })}
                  </div>
                </section>
              );
            })}
            {courseGroups.size === 0 && (
              <p className="text-sm text-muted-foreground">目前沒有課程單元。</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
