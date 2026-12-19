import React from "react";
import { Link, useLocation, useParams } from "wouter";
import { PhysicalClassLink } from "@/components/cohorts/physical-class-link";
import { CohortReplayLinks } from "@/components/cohorts/cohort-replay-links";
import { motion } from "framer-motion";
import {
  PlayCircle,
  Clock,
  ArrowRight,
  ArrowLeft,
  Lock,
  BookOpen,
  Loader2,
  CheckCircle2,
  Sparkles,
} from "lucide-react";

interface Lesson {
  id: number;
  courseId?: number | null;
  slug: string;
  lessonNumber: number;
  title: string;
  summary: string;
  duration: string;
  unlocked: boolean;
  completed: boolean;
  submitted?: boolean;
  requireAssignment?: boolean;
  tierLocked?: boolean;
  accessLevel?: AccessLevel | null;
  accessibleLessons?: number | null;
  releaseDate?: string | null;
}

interface AccessLevel {
  id: number | null;
  code: string;
  title: string;
}

interface CourseMeta {
  id: number;
  slug: string;
  title: string;
  subtitle: string | null;
  description: string | null;
  comingSoon: boolean;
  comingSoonMessage: string | null;
  enrolled: boolean;
  accessLevel?: AccessLevel | null;
  accessibleLessons?: number | null;
  lessonCount?: number;
}

const containerVariants = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.06 } },
};

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  show: { opacity: 1, y: 0, transition: { type: "spring" as const, stiffness: 300, damping: 24 } },
};

export default function CourseDetail() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug;
  const [, setLocation] = useLocation();

  const [course, setCourse] = React.useState<CourseMeta | null>(null);
  const [lessons, setLessons] = React.useState<Lesson[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [err, setErr] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!slug) return;
    setLoading(true);
    setErr(null);
    Promise.all([
      fetch(`/api/courses/${slug}`, { credentials: "include" }).then(async (r) => {
        if (!r.ok) throw new Error((await r.json().catch(() => ({}))).message || "找不到課程");
        return r.json();
      }),
      fetch(`/api/lessons?courseSlug=${encodeURIComponent(slug)}`, { credentials: "include" }).then(async (r) => {
        if (!r.ok) throw new Error((await r.json().catch(() => ({}))).message || "讀取失敗");
        return r.json();
      }),
    ])
      .then(([c, ls]) => {
        setCourse(c);
        setLessons(ls);
      })
      .catch((e) => setErr(e.message || "讀取失敗"))
      .finally(() => setLoading(false));
  }, [slug]);

  const entryLesson = React.useMemo(() => {
    if (!course || !course.enrolled || lessons.length === 0) return null;

    // The endpoint is already course-slug scoped. Keep the optional id check
    // as an extra guard for responses that include courseId.
    const scopedLessons = lessons
      .filter((lesson) => lesson.courseId == null || lesson.courseId === course.id)
      .sort((a, b) => a.lessonNumber - b.lessonNumber);

    return (
      scopedLessons.find((lesson) => lesson.unlocked && !lesson.completed) ??
      scopedLessons.find((lesson) => lesson.unlocked) ??
      null
    );
  }, [course, lessons]);

  React.useEffect(() => {
    if (!loading && !err && entryLesson) {
      setLocation(`/lessons/${entryLesson.slug}`, { replace: true });
    }
  }, [entryLesson, err, loading, setLocation]);

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-4 bg-muted rounded w-28" />
        <div className="rounded-2xl border border-border overflow-hidden">
          <div className="h-32 bg-muted" />
          <div className="p-5 space-y-3">
            <div className="h-6 bg-muted rounded w-1/2" />
            <div className="h-4 bg-muted rounded w-2/3" />
          </div>
        </div>
        <div className="space-y-3">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="bg-card rounded-xl border border-border p-4 flex items-center gap-4">
              <div className="w-10 h-10 rounded-full bg-muted shrink-0" />
              <div className="flex-1 space-y-2">
                <div className="h-4 bg-muted rounded w-1/3" />
                <div className="h-3 bg-muted rounded w-1/2" />
              </div>
              <div className="w-16 h-8 bg-muted rounded" />
            </div>
          ))}
        </div>
      </div>
    );
  }
  if (err || !course) {
    return (
      <div className="space-y-4">
        <Link href="/my-courses">
          <a className="inline-flex items-center gap-2 text-muted-foreground hover:text-primary">
            <ArrowLeft className="w-4 h-4" /> 返回我的課程
          </a>
        </Link>
        <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-4 text-sm">{err || "找不到課程"}</div>
      </div>
    );
  }

  if (entryLesson) {
    return (
      <div className="flex min-h-64 flex-col items-center justify-center gap-3 text-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <p className="text-sm font-medium text-muted-foreground">正在開啟課程單元...</p>
      </div>
    );
  }

  const completedCount = lessons.filter((l) => l.completed && !l.tierLocked).length;
  const totalCount = lessons.length;
  const accessibleCount = course.accessibleLessons ?? totalCount;
  const isEmpty = totalCount === 0;

  return (
    <div className="space-y-8">
      <div>
        <Link href="/my-courses">
          <a className="inline-flex items-center gap-2 text-muted-foreground hover:text-primary text-sm">
            <ArrowLeft className="w-4 h-4" /> 我的課程
          </a>
        </Link>
      </div>

      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="glass-panel p-8 sm:p-10 rounded-[2rem] relative overflow-hidden"
      >
        <div className="absolute top-0 right-0 w-64 h-64 bg-gradient-to-bl from-primary/20 to-secondary/20 rounded-full blur-3xl -mr-10 -mt-10 pointer-events-none" />
        <div className="relative z-10">
          <h1 className="text-2xl sm:text-3xl font-display font-bold text-foreground">
            {course.title}
          </h1>
          {course.subtitle && (
            <p className="mt-3 text-lg text-muted-foreground">{course.subtitle}</p>
          )}
          {course.description && (
            <p className="mt-4 text-muted-foreground max-w-2xl">{course.description}</p>
          )}
          {course.accessLevel && (
            <div className="mt-5 inline-flex items-center gap-2 rounded-xl border border-primary/20 bg-primary/5 px-3 py-2 text-sm">
              <Lock className="h-4 w-4 text-primary" />
              <span className="text-muted-foreground">目前課程權限</span>
              <span className="font-bold text-primary">{course.accessLevel.title}</span>
            </div>
          )}
        </div>
      </motion.div>

      {course.enrolled && <PhysicalClassLink courseSlug={course.slug} variant="banner" />}
      <CohortReplayLinks courseSlug={course.slug} />

      {!course.enrolled && !course.comingSoon && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-primary/20 bg-primary/5 p-5 sm:p-6" data-testid="course-buy-notice">
          <div className="min-w-0">
            <p className="font-bold text-foreground">
              {course.lessonCount ? `完整課程共 ${course.lessonCount} 堂` : "這是完整課程的試看內容"}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              {isEmpty ? "購買後即可開始上課。" : "下面是可以免費試看的單元，其餘單元購買後開放。"}
            </p>
          </div>
          <Link href="/my-courses?tab=all" className="shrink-0 rounded-xl bg-primary px-5 py-3 text-sm font-bold text-primary-foreground hover:bg-primary/90">查看方案與價格</Link>
        </div>
      )}

      {course.comingSoon && isEmpty && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-6 flex gap-4 items-start">
          <div className="w-10 h-10 rounded-xl bg-amber-100 flex items-center justify-center shrink-0">
            <Sparkles className="w-5 h-5 text-amber-600" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-amber-900">課程準備中</h3>
            <p className="text-sm text-amber-800 mt-1">
              {course.comingSoonMessage || "課程內容正在製作中，上線後您會自動取得觀看權限。"}
            </p>
          </div>
        </div>
      )}

      {!isEmpty && (
        <div>
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-2xl font-display font-bold flex items-center gap-2">
              <BookOpen className="w-6 h-6 text-primary" />
              課程內容
            </h2>
            <span className="px-4 py-1.5 rounded-full bg-primary/10 text-primary font-medium text-sm">
              {!course.enrolled
                ? `免費試看 ${totalCount} 堂`
                : course.accessLevel
                ? `可觀看 ${accessibleCount}/${totalCount} 堂．已完成 ${completedCount}/${accessibleCount} 堂`
                : `已完成 ${completedCount}/${totalCount} 堂`}
            </span>
          </div>

          <motion.div
            variants={containerVariants}
            initial="hidden"
            animate="show"
            className="grid grid-cols-1 md:grid-cols-2 gap-6"
          >
            {lessons.map((lesson, idx) => {
              const prevLesson = idx > 0 ? lessons[idx - 1] : null;
              const prevRequiresAssignment = prevLesson?.requireAssignment ?? false;
              return (
                <motion.div key={lesson.id} variants={itemVariants}>
                  {lesson.unlocked ? (
                    <Link href={`/lessons/${lesson.slug}`}>
                      <a>
                        <LessonCard lesson={lesson} prevRequiresAssignment={prevRequiresAssignment} />
                      </a>
                    </Link>
                  ) : (
                    <LessonCard lesson={lesson} prevRequiresAssignment={prevRequiresAssignment} />
                  )}
                </motion.div>
              );
            })}
          </motion.div>
        </div>
      )}
    </div>
  );
}

function LessonCard({
  lesson,
  prevRequiresAssignment,
}: {
  lesson: Lesson;
  prevRequiresAssignment: boolean;
}) {
  return (
    <div
      className={`group h-full bg-card rounded-[1.5rem] p-6 shadow-lg shadow-black/[0.03] border transition-all duration-300 relative overflow-hidden flex flex-col ${
        lesson.completed
          ? "border-green-500/30 hover:shadow-xl hover:border-green-500/50 hover:-translate-y-1 cursor-pointer"
          : lesson.unlocked
            ? "border-border/50 hover:shadow-xl hover:border-primary/20 hover:-translate-y-1 cursor-pointer"
            : "border-border/50 opacity-70"
      }`}
    >
      <div className="absolute top-6 right-6">
        {lesson.completed ? (
          <div className="w-8 h-8 rounded-full bg-green-500/15 flex items-center justify-center text-green-600">
            <CheckCircle2 className="w-4 h-4" />
          </div>
        ) : lesson.unlocked ? (
          <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-primary group-hover:scale-110 transition-transform">
            <PlayCircle className="w-4 h-4" />
          </div>
        ) : (
          <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center text-muted-foreground">
            <Lock className="w-4 h-4" />
          </div>
        )}
      </div>

      <div className="mb-4">
        <span className={`inline-block px-3 py-1 text-xs font-bold rounded-lg mb-3 ${
          lesson.completed ? "bg-green-500/10 text-green-600" : "bg-secondary/10 text-secondary"
        }`}>
          第 {lesson.lessonNumber} 堂
        </span>
        <h3 className="text-xl font-bold font-display text-foreground pr-10">{lesson.title}</h3>
      </div>

      <p className="text-muted-foreground text-sm flex-1 leading-relaxed">{lesson.summary}</p>

      <div className="mt-6 pt-6 border-t border-border/50 flex items-center justify-between">
        <div className="flex items-center text-sm text-muted-foreground font-medium">
          <Clock className="w-4 h-4 mr-1.5 opacity-70" />
          {lesson.duration}
        </div>

        {lesson.completed && lesson.requireAssignment && !lesson.submitted ? (
          <span className="text-amber-600 font-bold text-sm flex items-center">
            尚未交作業
            <ArrowRight className="w-4 h-4 ml-1" />
          </span>
        ) : lesson.completed ? (
          <span className="text-green-600 font-bold text-sm flex items-center">
            已完成
            <ArrowRight className="w-4 h-4 ml-1" />
          </span>
        ) : lesson.unlocked ? (
          <span className="text-primary font-bold text-sm flex items-center group/btn hover:text-secondary transition-colors">
            開始學習
            <ArrowRight className="w-4 h-4 ml-1 transform group-hover:translate-x-1 transition-transform" />
          </span>
        ) : (
          <span className="text-sm font-medium text-muted-foreground">
            {lesson.releaseDate && new Date(lesson.releaseDate) > new Date()
              ? `${new Date(lesson.releaseDate).toLocaleDateString("zh-TW", { month: "numeric", day: "numeric" })} 開放`
              : lesson.tierLocked
                ? lesson.accessLevel
                  ? `「${lesson.accessLevel.title}」未包含此單元`
                  : "此方案未包含此單元"
                : prevRequiresAssignment ? "完成上一堂課並提交作業" : "完成上一堂課解鎖"}
          </span>
        )}
      </div>
    </div>
  );
}
