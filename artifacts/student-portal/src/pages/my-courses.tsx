import React from "react";
import { Link } from "wouter";
import { motion } from "framer-motion";
import {
  BookOpen,
  Loader2,
  Lock,
  ArrowRight,
  CheckCircle2,
  Sparkles,
  Coins,
  Clock,
} from "lucide-react";

import { useGetMe } from "@workspace/api-client-react";

const SEMINAR_URL = "/";

interface CourseCard {
  id: number;
  slug: string;
  title: string;
  subtitle: string | null;
  description: string | null;
  coverImageUrl: string | null;
  landingUrl: string | null;
  comingSoon: boolean;
  comingSoonMessage: string | null;
  enrolled: boolean;
  totalLessons: number;
  completedLessons: number;
}

const COVER_COLOR: Record<string, string> = {
  vibecoding: "from-violet-500 via-fuchsia-500 to-pink-500",
  "ai-video": "from-orange-500 via-rose-500 to-red-500",
};

export default function MyCourses() {
  const { data: user } = useGetMe();
  const [courses, setCourses] = React.useState<CourseCard[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [err, setErr] = React.useState<string | null>(null);

  React.useEffect(() => {
    fetch("/api/courses", { credentials: "include" })
      .then(async (r) => {
        if (!r.ok) {
          const d = await r.json().catch(() => ({}));
          throw new Error(d.message || "讀取失敗");
        }
        return r.json();
      })
      .then((data) => setCourses(data))
      .catch((e) => setErr(e.message || "讀取失敗"))
      .finally(() => setLoading(false));
  }, []);

  const credits = user?.credits ?? 0;
  const isLowCredits = credits < 10;

  const handleLockedClick = (course: CourseCard) => {
    window.location.href = course.landingUrl || SEMINAR_URL;
  };

  return (
    <div className="space-y-8">
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="glass-panel p-8 sm:p-10 rounded-[2rem] relative overflow-hidden"
      >
        <div className="absolute top-0 right-0 w-64 h-64 bg-gradient-to-bl from-primary/20 to-secondary/20 rounded-full blur-3xl -mr-10 -mt-10 pointer-events-none" />
        <div className="relative z-10">
          <h1 className="text-3xl sm:text-4xl font-display font-bold text-foreground">
            歡迎回來，<span className="text-gradient">{user?.name}</span>
          </h1>
          <p className="mt-4 text-lg text-muted-foreground max-w-2xl">
            選擇您要學習的課程開始今天的進度，或瀏覽尚未購買的課程加入學習。
          </p>
        </div>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className={`rounded-[1.5rem] p-6 border ${isLowCredits ? "border-orange-300/50 bg-orange-50/50" : "border-border/50 bg-card"} shadow-lg shadow-black/[0.03] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4`}
      >
        <div className="flex items-center gap-4">
          <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${isLowCredits ? "bg-orange-100" : "bg-primary/10"}`}>
            <Coins className={`w-6 h-6 ${isLowCredits ? "text-orange-600" : "text-primary"}`} />
          </div>
          <div>
            <p className="text-sm text-muted-foreground">目前積分餘額</p>
            <p className={`text-2xl font-bold ${isLowCredits ? "text-orange-600" : "text-foreground"}`}>
              {credits.toLocaleString()} <span className="text-base font-medium text-muted-foreground">點</span>
            </p>
            <p className="text-xs text-muted-foreground mt-0.5">1 積分 = NT$1，用於 AI 工具與進階功能</p>
          </div>
        </div>
        <Link href="/topup">
          <button className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold whitespace-nowrap transition-all hover:-translate-y-0.5 ${isLowCredits ? "bg-gradient-to-r from-primary to-accent text-white shadow-lg shadow-primary/25" : "border border-border hover:border-primary/30 text-foreground"}`}>
            {isLowCredits ? <Sparkles className="w-4 h-4" /> : <Coins className="w-4 h-4" />}
            {isLowCredits ? "立即充值" : "充值積分"}
          </button>
        </Link>
      </motion.div>

      <div>
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-2xl font-display font-bold flex items-center gap-2">
            <BookOpen className="w-6 h-6 text-primary" />
            我的課程
          </h2>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="w-8 h-8 text-primary animate-spin" />
          </div>
        ) : err ? (
          <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-4 text-sm">{err}</div>
        ) : courses.length === 0 ? (
          <div className="bg-card rounded-2xl border border-border p-12 text-center text-muted-foreground">
            目前沒有任何課程。
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {courses.map((c) => (
              <CourseTile
                key={c.id}
                course={c}
                onLockedClick={() => handleLockedClick(c)}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function CourseTile({
  course,
  onLockedClick,
}: {
  course: CourseCard;
  onLockedClick: () => void;
}) {
  const colorClass = COVER_COLOR[course.slug] || "from-blue-500 via-cyan-500 to-teal-500";
  const progressPct =
    course.totalLessons > 0
      ? Math.round((course.completedLessons / course.totalLessons) * 100)
      : 0;

  if (!course.enrolled) {
    return (
      <button
        type="button"
        onClick={onLockedClick}
        className="group block w-full text-left rounded-[1.5rem] overflow-hidden bg-card border border-border/50 shadow-lg shadow-black/[0.03] hover:shadow-xl hover:-translate-y-1 transition-all"
      >
        <CardInner
          course={course}
          colorClass={colorClass}
          progressPct={0}
          notPurchased
        />
      </button>
    );
  }

  return (
    <Link href={`/courses/${course.slug}`}>
      <a className="group block rounded-[1.5rem] overflow-hidden bg-card border border-border/50 shadow-lg shadow-black/[0.03] hover:shadow-xl hover:-translate-y-1 transition-all cursor-pointer">
        <CardInner course={course} colorClass={colorClass} progressPct={progressPct} />
      </a>
    </Link>
  );
}

function CardInner({
  course,
  colorClass,
  progressPct,
  notPurchased = false,
}: {
  course: CourseCard;
  colorClass: string;
  progressPct: number;
  notPurchased?: boolean;
}) {
  return (
    <>
      <div
        className={`relative aspect-[16/8] bg-gradient-to-br ${colorClass} flex items-center justify-center overflow-hidden`}
        style={
          course.coverImageUrl
            ? { backgroundImage: `url(${course.coverImageUrl})`, backgroundSize: "cover", backgroundPosition: "center" }
            : undefined
        }
      >
        {!course.coverImageUrl && (
          <BookOpen className="w-16 h-16 text-white/80" />
        )}
        {notPurchased && (
          <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
            <div className="bg-white/95 backdrop-blur-sm rounded-full px-4 py-1.5 text-xs font-bold text-foreground inline-flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5" />
              尚未購買
            </div>
          </div>
        )}
        {course.comingSoon && !notPurchased && (
          <div className="absolute top-3 right-3 bg-amber-500 text-white text-xs font-bold px-2.5 py-1 rounded-full">
            課程準備中
          </div>
        )}
      </div>

      <div className="p-6 space-y-3">
        <div>
          <h3 className="text-xl font-display font-bold text-foreground group-hover:text-primary transition-colors">
            {course.title}
          </h3>
          {course.subtitle && (
            <p className="text-sm text-muted-foreground mt-1">{course.subtitle}</p>
          )}
        </div>

        {course.description && !notPurchased && (
          <p className="text-sm text-muted-foreground line-clamp-2">{course.description}</p>
        )}

        {notPurchased ? (
          <div className="pt-2 flex items-center justify-between">
            <span className="text-xs text-muted-foreground inline-flex items-center gap-1">
              {course.totalLessons > 0 ? (
                <>
                  <Clock className="w-3.5 h-3.5" />
                  {course.totalLessons} 堂課
                </>
              ) : (
                "即將推出"
              )}
            </span>
            <span className="text-primary font-bold text-sm inline-flex items-center group-hover:translate-x-1 transition-transform">
              了解詳情 <ArrowRight className="w-4 h-4 ml-1" />
            </span>
          </div>
        ) : course.comingSoon && course.totalLessons === 0 ? (
          <div className="pt-2 text-sm text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
            {course.comingSoonMessage || "課程內容準備中，敬請期待。"}
          </div>
        ) : (
          <div className="pt-2">
            <div className="flex items-center justify-between text-xs text-muted-foreground mb-1.5">
              <span>學習進度</span>
              <span className="font-bold text-foreground">
                {course.completedLessons}/{course.totalLessons} 堂
              </span>
            </div>
            <div className="h-2 bg-muted rounded-full overflow-hidden">
              <div
                className={`h-full bg-gradient-to-r ${
                  progressPct === 100 ? "from-green-500 to-emerald-500" : "from-primary to-accent"
                } transition-all`}
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <div className="flex items-center justify-between mt-3">
              {progressPct === 100 ? (
                <span className="text-xs text-green-600 font-bold inline-flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" /> 已完成
                </span>
              ) : (
                <span className="text-xs text-muted-foreground">
                  {course.completedLessons > 0 ? "繼續學習" : "開始學習"}
                </span>
              )}
              <span className="text-primary font-bold text-sm inline-flex items-center group-hover:translate-x-1 transition-transform">
                進入課程 <ArrowRight className="w-4 h-4 ml-1" />
              </span>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
