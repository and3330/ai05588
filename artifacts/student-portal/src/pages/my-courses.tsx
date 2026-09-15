import React from "react";
import { Link, useLocation, useSearch } from "wouter";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  BookOpen,
  Loader2,
  Lock,
  ArrowRight,
  CheckCircle2,
  Sparkles,
  Coins,
  Clock,
  X,
  CreditCard,
  ShieldCheck,
  MessageCircle,
  Search,
  SlidersHorizontal,
  PlayCircle,
} from "lucide-react";

const LINE_URL = "https://lin.ee/xTi1XBz";
import { useGetMe } from "@workspace/api-client-react";

export interface CourseCard {
  id: number;
  slug: string;
  title: string;
  subtitle: string | null;
  description: string | null;
  coverImageUrl: string | null;
  landingUrl: string | null;
  comingSoon: boolean;
  comingSoonMessage: string | null;
  upsellPriceUsd: number | null;
  enrolled: boolean;
  totalLessons: number;
  completedLessons: number;
  accessLevel?: {
    id: number | null;
    code: string;
    title: string;
  } | null;
  accessibleLessons?: number | null;
}

export function formatUpsellPrice(price: number | null | undefined): string {
  if (price === 0) return "免費";
  const v = typeof price === "number" && price > 0 ? price : 99;
  return Number.isInteger(v) ? `$${v}` : `$${v.toFixed(2)}`;
}

// Legacy course catalog entries did not always persist a landing URL. Keep
// their established routes intact; scoped access never falls back to these.
export const LANDING_FALLBACK: Record<string, string> = {
  vibecoding: "/course/vibecoding",
  "ai-video": "/course/ai-video",
};

export const COVER_COLOR: Record<string, string> = {
  vibecoding: "from-violet-500 via-fuchsia-500 to-pink-500",
  "ai-video": "from-orange-500 via-rose-500 to-red-500",
};

export default function MyCourses() {
  const { data: user } = useGetMe();
  const [courses, setCourses] = React.useState<CourseCard[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [err, setErr] = React.useState<string | null>(null);
  const [upsellCourse, setUpsellCourse] = React.useState<CourseCard | null>(null);
  const [upsellSuccess, setUpsellSuccess] = React.useState<string | null>(null);

  const loadCourses = React.useCallback(() => {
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

  React.useEffect(() => {
    loadCourses();
  }, [loadCourses]);

  // Handle Stripe return ?upsell=success&slug=xxx
  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("upsell") === "success") {
      const slug = params.get("slug") || "";
      setUpsellSuccess(slug);
      // Clear query string
      const url = new URL(window.location.href);
      url.searchParams.delete("upsell");
      url.searchParams.delete("slug");
      window.history.replaceState({}, "", url.toString());
      // Refresh courses to show newly enrolled course
      loadCourses();
    }
  }, [loadCourses]);

  const credits = user?.credits ?? 0;
  const isLowCredits = credits < 10;

  // User qualifies for upsell if they already own at least one course.
  const hasAnyEnrollment = courses.some((c) => c.enrolled);

  const handleLockedClick = (course: CourseCard) => {
    if (hasAnyEnrollment) {
      setUpsellCourse(course);
    } else {
      const href = course.landingUrl || (!course.accessLevel ? LANDING_FALLBACK[course.slug] : undefined);
      if (href) window.location.href = href;
    }
  };

  return (
    <>
      <MobileCourseView 
        courses={courses} 
        handleLockedClick={handleLockedClick} 
        loading={loading} 
        err={err} 
        hasAnyEnrollment={hasAnyEnrollment}
      />

      <div className="hidden md:block space-y-8">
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

      {upsellSuccess && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-2xl border border-green-300 bg-green-50 p-5 flex items-start gap-3"
        >
          <CheckCircle2 className="w-6 h-6 text-green-600 flex-shrink-0 mt-0.5" />
          <div className="flex-1">
            <p className="font-bold text-green-900">加購成功！課程已開通</p>
            <p className="text-sm text-green-800 mt-1">
              您新加購的課程已加入「我的課程」，可立即開始學習。
            </p>
          </div>
          <button
            onClick={() => setUpsellSuccess(null)}
            className="text-green-700 hover:text-green-900 p-1"
            aria-label="關閉"
          >
            <X className="w-4 h-4" />
          </button>
        </motion.div>
      )}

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
        <Link href="/topup" className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold whitespace-nowrap transition-all hover:-translate-y-0.5 ${isLowCredits ? "bg-gradient-to-r from-primary to-accent text-white shadow-lg shadow-primary/25" : "border border-border hover:border-primary/30 text-foreground"}`}>
          {isLowCredits ? <Sparkles className="w-4 h-4" /> : <Coins className="w-4 h-4" />}
          {isLowCredits ? "立即充值" : "充值積分"}
        </Link>
      </motion.div>

      {!loading && !err && !hasAnyEnrollment && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-[2rem] border border-primary/25 bg-gradient-to-br from-primary/5 via-card to-card p-8 sm:p-10"
        >
          <div className="flex items-center gap-2 text-primary font-bold text-sm mb-3">
            <Sparkles className="w-4 h-4" />
            尚未開通課程
          </div>
          <h2 className="text-2xl sm:text-3xl font-display font-bold mb-3">
            選一門課，開通你的學習後台
          </h2>
          <p className="text-muted-foreground max-w-2xl mb-8">
            購買任一課程後，AI 工具、生成紀錄、社群討論區、資源下載區等功能會自動開通。
            目前你可以先看看下方課程介紹，或直接聯繫客服。
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
            {[
              { step: "1", title: "選擇課程", desc: "看課程介紹與方案內容" },
              { step: "2", title: "完成付款", desc: "支援信用卡、分期與轉帳" },
              { step: "3", title: "自動開通", desc: "回到後台即可開始上課" },
            ].map((s) => (
              <div key={s.step} className="rounded-2xl border border-border bg-background/60 p-5">
                <div className="w-8 h-8 rounded-full bg-primary/10 text-primary font-bold flex items-center justify-center mb-3">
                  {s.step}
                </div>
                <p className="font-bold mb-1">{s.title}</p>
                <p className="text-sm text-muted-foreground">{s.desc}</p>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-3">
            {courses
              .filter((c) => !c.comingSoon && !!(c.landingUrl || (!c.accessLevel && LANDING_FALLBACK[c.slug])))
              .map((c) => {
                const href = c.landingUrl || (!c.accessLevel ? LANDING_FALLBACK[c.slug] : undefined);
                if (!href) return null;
                return (
                  <a
                    key={c.id}
                    href={href}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-primary to-accent text-white font-bold text-sm shadow-lg shadow-primary/25 hover:-translate-y-0.5 transition-all"
                  >
                    {c.title}
                    <ArrowRight className="w-4 h-4" />
                  </a>
                );
              })}
            <a
              href={LINE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl border border-border font-bold text-sm hover:border-primary/40 transition-all"
            >
              <MessageCircle className="w-4 h-4" />
              問客服
            </a>
          </div>
        </motion.div>
      )}

      <div>
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-2xl font-display font-bold flex items-center gap-2">
            <BookOpen className="w-6 h-6 text-primary" />
            我的課程
          </h2>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {[0, 1].map((i) => (
              <div key={i} className="bg-card rounded-2xl border border-border overflow-hidden animate-pulse">
                <div className="h-36 bg-muted" />
                <div className="p-5 space-y-3">
                  <div className="h-5 bg-muted rounded w-2/3" />
                  <div className="h-4 bg-muted rounded w-1/2" />
                  <div className="h-10 bg-muted rounded" />
                </div>
              </div>
            ))}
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
                canUpsell={hasAnyEnrollment}
              />
            ))}
          </div>
        )}
      </div>

      <AnimatePresence>
        {upsellCourse && (
          <UpsellModal
            course={upsellCourse}
            onClose={() => setUpsellCourse(null)}
          />
        )}
      </AnimatePresence>
      </div>
    </>
  );
}

function MobileCourseView({ 
  courses, 
  handleLockedClick, 
  loading, 
  err,
  hasAnyEnrollment,
}: { 
  courses: CourseCard[];
  handleLockedClick: (c: CourseCard) => void;
  loading: boolean;
  err: string | null;
  hasAnyEnrollment: boolean;
}) {
  const search = useSearch();
  const [, navigate] = useLocation();
  const activeTab = new URLSearchParams(search).get("tab") === "my" ? "my" : "all";
  const setActiveTab = (tab: "all" | "my") => {
    navigate(`/my-courses?tab=${tab}`, { replace: true });
  };
  const [searchQuery, setSearchQuery] = React.useState("");
  const [filter, setFilter] = React.useState("all");

  React.useEffect(() => {
    setFilter("all");
  }, [activeTab]);

  const chips = activeTab === "all" 
    ? [
        { id: "all", label: "全部" }, 
        { id: "available", label: "未開通" }, 
        { id: "coming", label: "準備中" }
      ]
    : [
        { id: "all", label: "全部" }, 
        { id: "in_progress", label: "學習中" }, 
        { id: "not_started", label: "未開始" },
        { id: "completed", label: "已完成" }
      ];

  const filtered = courses.filter(c => {
    if (activeTab === "my" && !c.enrolled) return false;
    
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchesSearch = c.title.toLowerCase().includes(q) || (c.subtitle && c.subtitle.toLowerCase().includes(q));
      if (!matchesSearch) return false;
    }

    if (activeTab === "all") {
       if (filter === "available") return !c.enrolled && !c.comingSoon;
       if (filter === "coming") return c.comingSoon;
    } else {
       if (filter === "in_progress") return c.enrolled && c.completedLessons > 0 && c.completedLessons < c.totalLessons;
       if (filter === "completed") return c.enrolled && c.totalLessons > 0 && c.completedLessons === c.totalLessons;
       if (filter === "not_started") return c.enrolled && c.completedLessons === 0;
    }

    return true;
  });

  return (
    <div className="md:hidden flex flex-col min-h-full">
      <div className="sticky top-0 z-30 bg-background/95 backdrop-blur-md px-4 pt-4 pb-3 border-b border-border/50 shadow-sm">
        <div className="flex items-center gap-3 mb-4">
          <div className="flex bg-muted/70 p-1 rounded-full w-[160px] shrink-0">
            <button 
              onClick={() => setActiveTab("all")}
              className={`flex-1 text-xs font-bold py-1.5 rounded-full transition-colors ${activeTab === 'all' ? 'bg-primary text-white shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}
            >
              所有課程
            </button>
            <button 
              onClick={() => setActiveTab("my")}
              className={`flex-1 text-xs font-bold py-1.5 rounded-full transition-colors ${activeTab === 'my' ? 'bg-primary text-white shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}
            >
              我的課程
            </button>
          </div>
          <div className="flex-1 relative">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <input 
              type="text" 
              placeholder="搜尋..." 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-muted/50 border border-transparent focus:border-primary/30 rounded-full pl-8 pr-3 py-1.5 text-xs outline-none transition-colors"
            />
          </div>
        </div>
        
        <div className="flex gap-2 overflow-x-auto pb-1 -mx-4 px-4" style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}>
          {chips.map(c => (
            <button
              key={c.id}
              onClick={() => setFilter(c.id)}
              className={`whitespace-nowrap px-3.5 py-1.5 text-xs font-medium rounded-full transition-colors ${filter === c.id ? 'bg-primary text-white' : 'bg-muted text-muted-foreground hover:text-foreground hover:bg-muted/80'}`}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>

      <div className="divide-y divide-border/60">
         {loading ? (
           <div className="flex justify-center py-12">
             <Loader2 className="w-8 h-8 animate-spin text-primary/50" />
           </div>
         ) : err ? (
           <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-4 text-sm text-center">{err}</div>
         ) : filtered.length === 0 ? (
           <div className="py-12 text-center text-muted-foreground flex flex-col items-center justify-center">
             <BookOpen className="w-10 h-10 mb-3 opacity-20" />
             <span className="text-sm font-medium">找不到符合的課程</span>
           </div>
         ) : (
            filtered.map(course => <MobileCourseCard key={course.id} course={course} onLockedClick={() => handleLockedClick(course)} purchaseAvailable={hasAnyEnrollment || !!course.landingUrl || (!course.accessLevel && !!LANDING_FALLBACK[course.slug])} />)
         )}
      </div>
    </div>
  )
}

function MobileCourseCard({ course, onLockedClick, purchaseAvailable }: { course: CourseCard; onLockedClick: () => void; purchaseAvailable: boolean }) {
  const colorClass = COVER_COLOR[course.slug] || "from-blue-500 via-cyan-500 to-teal-500";
  const { availableLessons, completedLessons, progressPct } = getCourseProgress(course);
  
  const inner = (
    <div className="flex gap-3 px-4 py-4 transition-colors active:bg-muted/40">
      <div className={`w-[110px] h-[80px] shrink-0 rounded-xl relative overflow-hidden bg-gradient-to-br ${colorClass}`}>
        {course.coverImageUrl ? (
          <img src={course.coverImageUrl} className="w-full h-full object-cover" alt={course.title} />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <BookOpen className="w-6 h-6 text-white/50" />
          </div>
        )}
        {course.comingSoon && !course.enrolled && (
          <div className="absolute top-1.5 left-1.5 bg-amber-500 text-white text-[10px] font-bold px-1.5 py-0.5 rounded shadow-sm">
            準備中
          </div>
        )}
        {!course.enrolled && !course.comingSoon && (
          <div className="absolute inset-0 bg-black/30 flex items-center justify-center">
            <Lock className="w-5 h-5 text-white/90" />
          </div>
        )}
        {course.enrolled && (
          <div className="absolute inset-0 bg-black/10 flex items-center justify-center">
            <PlayCircle className="w-8 h-8 text-white drop-shadow-md opacity-80" />
          </div>
        )}
      </div>

      <div className="flex-1 min-w-0 flex flex-col justify-between py-0.5">
        <div>
          <div className="flex items-center gap-1.5 mb-1.5">
            {course.enrolled ? (
              progressPct === 100 ? (
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-green-100 text-green-700">已完成</span>
              ) : progressPct > 0 ? (
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-blue-100 text-blue-700">學習中</span>
              ) : (
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-muted text-muted-foreground">未開始</span>
              )
            ) : (
              <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${purchaseAvailable ? "bg-orange-100 text-orange-700" : "bg-muted text-muted-foreground"}`}>
                {purchaseAvailable ? "可加購" : "暫無購買連結"}
              </span>
            )}
            {course.accessLevel && (
              <span className="max-w-[92px] truncate text-[10px] font-bold px-1.5 py-0.5 rounded bg-primary/10 text-primary" title={course.accessLevel.title}>
                {course.accessLevel.title}
              </span>
            )}
            
            {course.totalLessons > 0 && (
              <span className="text-[10px] text-muted-foreground flex items-center gap-0.5">
                <Clock className="w-3 h-3" /> {course.totalLessons} 堂
              </span>
            )}
          </div>
          <h3 className="font-bold text-sm text-foreground leading-snug line-clamp-2">{course.title}</h3>
          {course.subtitle && (
            <p className="text-[11px] text-muted-foreground truncate mt-0.5">{course.subtitle}</p>
          )}
        </div>
        
        <div className="mt-2">
          {course.enrolled ? (
            <div className="flex items-center gap-2">
              <div className="flex-1 h-1.5 bg-muted rounded-full overflow-hidden">
                <div 
                  className={`h-full bg-gradient-to-r ${progressPct === 100 ? "from-green-500 to-emerald-500" : "from-primary to-accent"}`}
                  style={{ width: `${progressPct}%` }}
                />
              </div>
                <span className="text-[10px] font-bold text-muted-foreground shrink-0">
                  {course.accessLevel ? `${completedLessons}/${availableLessons}` : `${progressPct}%`}
                </span>
            </div>
          ) : (
            <div className={`text-[13px] font-bold ${purchaseAvailable ? "text-orange-600" : "text-muted-foreground"}`}>
              {purchaseAvailable ? formatUpsellPrice(course.upsellPriceUsd) : "請聯繫客服"}
            </div>
          )}
        </div>
      </div>
    </div>
  );

  if (course.enrolled) {
    return <Link href={`/courses/${course.slug}`} className="block group">{inner}</Link>;
  }
  return <button onClick={onLockedClick} disabled={!purchaseAvailable} className="block w-full text-left group disabled:cursor-default">{inner}</button>;
}

function CourseTile({
  course,
  onLockedClick,
  canUpsell,
}: {
  course: CourseCard;
  onLockedClick: () => void;
  canUpsell: boolean;
}) {
  const colorClass = COVER_COLOR[course.slug] || "from-blue-500 via-cyan-500 to-teal-500";
  const { progressPct } = getCourseProgress(course);
  const purchaseAvailable = canUpsell || !!course.landingUrl || (!course.accessLevel && !!LANDING_FALLBACK[course.slug]);

  if (!course.enrolled) {
    return (
      <button
        type="button"
        onClick={onLockedClick}
        disabled={!purchaseAvailable}
        className="group block w-full text-left rounded-[1.5rem] overflow-hidden bg-card border border-border/50 shadow-lg shadow-black/[0.03] hover:shadow-xl hover:-translate-y-1 transition-all disabled:cursor-default disabled:hover:shadow-lg disabled:hover:translate-y-0"
      >
        <CardInner
          course={course}
          colorClass={colorClass}
          progressPct={0}
          notPurchased
          showUpsellBadge={canUpsell}
          purchaseAvailable={purchaseAvailable}
        />
      </button>
    );
  }

  return (
    <Link href={`/courses/${course.slug}`} className="group block rounded-[1.5rem] overflow-hidden bg-card border border-border/50 shadow-lg shadow-black/[0.03] hover:shadow-xl hover:-translate-y-1 transition-all cursor-pointer">
      <CardInner course={course} colorClass={colorClass} progressPct={progressPct} />
    </Link>
  );
}

function CardInner({
  course,
  colorClass,
  progressPct,
  notPurchased = false,
  showUpsellBadge = false,
  purchaseAvailable = true,
}: {
  course: CourseCard;
  colorClass: string;
  progressPct: number;
  notPurchased?: boolean;
  showUpsellBadge?: boolean;
  purchaseAvailable?: boolean;
}) {
  const { availableLessons, completedLessons } = getCourseProgress(course);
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
        {notPurchased && showUpsellBadge && (
          <div className="absolute top-3 right-3 bg-gradient-to-r from-primary to-accent text-white text-xs font-bold px-2.5 py-1 rounded-full shadow-lg">
            學員加購 {formatUpsellPrice(course.upsellPriceUsd)}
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
          {course.accessLevel && (
            <span className="mt-2 inline-flex max-w-full items-center gap-1 rounded-md bg-primary/10 px-2 py-1 text-xs font-bold text-primary">
              <Lock className="h-3 w-3 shrink-0" />
              <span className="truncate">目前權限：{course.accessLevel.title}</span>
            </span>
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
              {purchaseAvailable ? (showUpsellBadge ? "立即加購" : "了解詳情") : "暫無購買連結"}
              {purchaseAvailable && <ArrowRight className="w-4 h-4 ml-1" />}
            </span>
          </div>
        ) : course.comingSoon && course.totalLessons === 0 ? (
          <div className="pt-2 text-sm text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
            {course.comingSoonMessage || "課程內容準備中，敬請期待。"}
          </div>
        ) : (
          <div className="pt-2">
            <div className="flex items-center justify-between text-xs text-muted-foreground mb-1.5">
              <span>{course.accessLevel ? `可觀看 ${availableLessons}/${course.totalLessons} 堂` : "學習進度"}</span>
              <span className="font-bold text-foreground">
                {completedLessons}/{availableLessons} 堂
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
                  {completedLessons > 0 ? "繼續學習" : "開始學習"}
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

function getCourseProgress(course: CourseCard) {
  // New scoped entitlements provide an explicit number of available lessons.
  // Keep the historic total-based calculation byte-for-byte equivalent when
  // those optional fields are absent.
  const availableLessons = typeof course.accessibleLessons === "number"
    ? course.accessibleLessons
    : course.totalLessons;
  const completedLessons = course.accessLevel
    ? Math.min(course.completedLessons, availableLessons)
    : course.completedLessons;
  return {
    availableLessons,
    completedLessons,
    progressPct: availableLessons > 0 ? Math.round((completedLessons / availableLessons) * 100) : 0,
  };
}

export function UpsellModal({ course, onClose }: { course: CourseCard; onClose: () => void }) {
  const [submitting, setSubmitting] = React.useState<null | "stripe" | "airwallex">(null);
  const [err, setErr] = React.useState<string | null>(null);
  const [airwallexAvailable, setAirwallexAvailable] = React.useState(false);
  const colorClass = COVER_COLOR[course.slug] || "from-blue-500 via-cyan-500 to-teal-500";
  const isFree = course.upsellPriceUsd === 0;

  React.useEffect(() => {
    fetch("/api/airwallex/status", { credentials: "include" })
      .then((r) => r.json())
      .then((d) => setAirwallexAvailable(!!d?.available))
      .catch(() => setAirwallexAvailable(false));
  }, []);

  const startCheckout = async (gateway: "stripe" | "airwallex") => {
    setSubmitting(gateway);
    setErr(null);
    try {
      const endpoint =
        gateway === "stripe"
          ? "/api/stripe/cross-course-upsell"
          : "/api/airwallex/cross-course-upsell";
      const r = await fetch(endpoint, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ courseSlug: course.slug }),
      });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) {
        throw new Error(data.message || "建立付款連結失敗");
      }
      // Price 0 = free unlock: course already granted, show success directly.
      if (data.free) {
        const u = new URL(window.location.href);
        u.searchParams.set("upsell", "success");
        u.searchParams.set("slug", course.slug);
        window.location.href = u.toString();
        return;
      }
      if (!data.url) {
        throw new Error(data.message || "建立付款連結失敗");
      }
      window.location.href = data.url;
    } catch (e: any) {
      setErr(e.message || "建立付款連結失敗");
      setSubmitting(null);
    }
  };

  const goToLine = () => {
    window.open(LINE_URL, "_blank", "noopener,noreferrer");
  };

  return createPortal(
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 10 }}
        className="bg-card rounded-3xl max-w-lg w-full max-h-[90vh] overflow-y-auto shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className={`relative aspect-[16/8] bg-gradient-to-br ${colorClass} flex items-center justify-center`}
          style={
            course.coverImageUrl
              ? { backgroundImage: `url(${course.coverImageUrl})`, backgroundSize: "cover", backgroundPosition: "center" }
              : undefined
          }
        >
          {!course.coverImageUrl && <BookOpen className="w-16 h-16 text-white/80" />}
          <button
            onClick={onClose}
            className="absolute top-3 right-3 bg-white/90 hover:bg-white rounded-full p-2 transition-colors"
            aria-label="關閉"
          >
            <X className="w-4 h-4 text-foreground" />
          </button>
          <div className="absolute bottom-3 left-3 bg-gradient-to-r from-primary to-accent text-white text-xs font-bold px-3 py-1.5 rounded-full shadow-lg inline-flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" />
            學員專屬加購
          </div>
        </div>

        <div className="p-6 sm:p-8 space-y-5">
          <div>
            <h3 className="text-2xl font-display font-bold text-foreground">{course.title}</h3>
            {course.subtitle && (
              <p className="text-sm text-muted-foreground mt-1">{course.subtitle}</p>
            )}
          </div>

          {course.description && (
            <p className="text-sm text-muted-foreground leading-relaxed line-clamp-4">
              {course.description}
            </p>
          )}

          {course.totalLessons > 0 && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Clock className="w-4 h-4" />
              共 {course.totalLessons} 堂課程
            </div>
          )}

          <div className="bg-gradient-to-br from-primary/10 to-accent/10 border border-primary/20 rounded-2xl p-5">
            <p className="text-xs font-bold text-primary uppercase tracking-wide">
              {isFree ? "學員專屬免費開通" : "學員加購優惠價"}
            </p>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-4xl font-display font-bold text-foreground">{formatUpsellPrice(course.upsellPriceUsd)}</span>
              {!isFree && <span className="text-lg font-bold text-muted-foreground">USD</span>}
            </div>
            <p className="text-xs text-muted-foreground mt-2">
              {isFree
                ? "本課程開放既有學員免費開通，點擊下方按鈕即可立即學習。"
                : "一次付款，365 天課程觀看權限。完成付款後立即可學。"}
            </p>
          </div>

          {err && (
            <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-3 text-sm">
              {err}
            </div>
          )}

          {isFree ? (
            <div className="space-y-2.5">
              <button
                onClick={() => startCheckout("stripe")}
                disabled={submitting !== null}
                className="w-full flex items-center justify-center gap-3 p-4 rounded-2xl bg-gradient-to-r from-primary to-accent text-white font-bold shadow-lg shadow-primary/25 hover:-translate-y-0.5 transition-all disabled:opacity-60 disabled:hover:translate-y-0"
              >
                {submitting !== null ? (
                  <Loader2 className="w-5 h-5 animate-spin shrink-0" />
                ) : (
                  <Sparkles className="w-5 h-5 shrink-0" />
                )}
                <span className="text-sm">免費開通課程</span>
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              <p className="text-xs font-bold text-muted-foreground uppercase tracking-wide">
                選擇付款方式
              </p>

              <button
                onClick={() => startCheckout("stripe")}
                disabled={submitting !== null}
                className="w-full flex items-center gap-3 p-4 rounded-2xl bg-gradient-to-r from-primary to-accent text-white font-bold shadow-lg shadow-primary/25 hover:-translate-y-0.5 transition-all disabled:opacity-60 disabled:hover:translate-y-0"
              >
                <CreditCard className="w-6 h-6 shrink-0" />
                <div className="flex-1 text-left">
                  <p className="text-sm">Stripe 信用卡</p>
                  <p className="text-xs text-white/85 font-normal">支援 Visa / Mastercard / JCB / Amex 等國際卡</p>
                </div>
                {submitting === "stripe" ? (
                  <Loader2 className="w-5 h-5 animate-spin shrink-0" />
                ) : (
                  <ArrowRight className="w-5 h-5 shrink-0" />
                )}
              </button>

              {airwallexAvailable && (
                <button
                  onClick={() => startCheckout("airwallex")}
                  disabled={submitting !== null}
                  className="w-full flex items-center gap-3 p-4 rounded-2xl bg-card border-2 border-border hover:border-primary/40 transition-all disabled:opacity-60"
                >
                  <ShieldCheck className="w-6 h-6 text-primary shrink-0" />
                  <div className="flex-1 text-left">
                    <p className="text-sm font-bold">Airwallex 信用卡</p>
                    <p className="text-xs text-muted-foreground font-normal">適用台灣本地信用卡，發票走 Airwallex</p>
                  </div>
                  {submitting === "airwallex" ? (
                    <Loader2 className="w-5 h-5 animate-spin text-primary shrink-0" />
                  ) : (
                    <ArrowRight className="w-5 h-5 text-primary shrink-0" />
                  )}
                </button>
              )}

              <button
                onClick={goToLine}
                disabled={submitting !== null}
                className="w-full flex items-center gap-3 p-4 rounded-2xl bg-card border-2 border-border hover:border-primary/40 transition-all disabled:opacity-60"
              >
                <MessageCircle className="w-6 h-6 text-[#06C755] shrink-0" />
                <div className="flex-1 text-left">
                  <p className="text-sm font-bold">其他付款方式</p>
                  <p className="text-xs text-muted-foreground font-normal">分期、匯款等，請洽 LINE 客服</p>
                </div>
                <ArrowRight className="w-5 h-5 text-[#06C755] shrink-0" />
              </button>
            </div>
          )}

          <button
            onClick={onClose}
            disabled={submitting !== null}
            className="w-full text-center text-xs text-muted-foreground hover:text-foreground transition-colors disabled:opacity-50"
          >
            暫不加購
          </button>
        </div>
      </motion.div>
    </motion.div>,
    document.body
  );
}
