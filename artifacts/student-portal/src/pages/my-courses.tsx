import React from "react";
import { Link, useLocation, useSearch } from "wouter";
import { PhysicalClassLink } from "@/components/cohorts/physical-class-link";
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
  MessageCircle,
  Search,
  PlayCircle,
} from "lucide-react";

const LINE_URL = "https://lin.ee/xTi1XBz";
import { useGetMe } from "@workspace/api-client-react";
import { FreeMemberGuide } from "@/components/free-member-guide";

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
  crossCourseUpsellEnabled?: boolean;
  upsellEligible?: boolean;
  enrolled: boolean;
  courseOwned?: boolean;
  monthlyOnlyAccess?: boolean;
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
  if (typeof price !== "number" || price < 0) return "查看方案";
  return Number.isInteger(price) ? `$${price}` : `$${price.toFixed(2)}`;
}

export function getCrossCourseUpsellPriceUsd(price: number | null | undefined): number {
  return typeof price === "number" && Number.isFinite(price) && price >= 0 ? price : 99;
}

export function formatCrossCourseUpsellPriceUsd(price: number | null | undefined): string {
  const normalizedPrice = getCrossCourseUpsellPriceUsd(price);
  if (normalizedPrice === 0) return "免費";
  return `$${Number.isInteger(normalizedPrice) ? normalizedPrice : normalizedPrice.toFixed(2)} USD`;
}

// Retained for compatibility with consumers that still import this catalog.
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
  const [upsellAccessConfirmed, setUpsellAccessConfirmed] = React.useState<string | null>(null);
  const [upsellConfirmation, setUpsellConfirmation] = React.useState<{
    slug: string;
    attempt: number;
    status: "checking" | "pending";
    error?: string;
  } | null>(null);
  const upsellConfirmationId = React.useRef(0);
  const courseRequest = React.useRef<AbortController | null>(null);

  const loadCourses = React.useCallback(async (background = false): Promise<CourseCard[]> => {
    courseRequest.current?.abort();
    const controller = new AbortController();
    courseRequest.current = controller;
    if (!background) setLoading(true);
    setErr(null);
    try {
      const response = await fetch("/api/courses", { credentials: "include", cache: "no-store", signal: controller.signal });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.message || "讀取失敗");
      }
      if (!Array.isArray(data)) throw new Error("課程資料格式異常，請重新確認課程");
      if (controller.signal.aborted) throw new Error("課程查詢已更新");
      // Only this sales/catalog view normalizes ownership. Lesson APIs keep
      // `enrolled` as learning access, including monthly-only gifts.
      const nextCourses: CourseCard[] = Array.isArray(data) ? data.map((c:CourseCard)=>({
        ...c,monthlyOnlyAccess:c.courseOwned===false && c.enrolled,
        enrolled:c.courseOwned ?? c.enrolled,
      })) : [];
      setCourses(nextCourses);
      return nextCourses;
    } catch (error) {
      if (!controller.signal.aborted) setErr(error instanceof Error ? error.message : "讀取失敗");
      throw error;
    } finally {
      if (courseRequest.current === controller) setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    setCourses([]);
    if (!user?.id) return;
    void loadCourses().catch(() => {});
    const refresh = () => {
      if (document.visibilityState === "visible") void loadCourses(true).catch(() => {});
    };
    window.addEventListener("focus", refresh);
    window.addEventListener("pageshow", refresh);
    document.addEventListener("visibilitychange", refresh);
    const interval = window.setInterval(refresh, 30000);
    return () => {
      courseRequest.current?.abort();
      ++upsellConfirmationId.current;
      window.clearInterval(interval);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("pageshow", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [loadCourses, user?.id]);

  const confirmUpsell = React.useCallback(async (slug: string) => {
    const confirmationId = ++upsellConfirmationId.current;
    const maxAttempts = 4;

    setUpsellAccessConfirmed(null);
    setUpsellConfirmation({ slug, attempt: 1, status: "checking" });

    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      if (upsellConfirmationId.current !== confirmationId) return;
      setUpsellConfirmation({ slug, attempt, status: "checking" });

      try {
        const latestCourses = await loadCourses();
        if (latestCourses.some((course) => course.slug === slug && course.enrolled)) {
          if (upsellConfirmationId.current !== confirmationId) return;
          setUpsellConfirmation(null);
          setUpsellAccessConfirmed(slug);
          return;
        }
      } catch (error) {
        if (attempt === maxAttempts && upsellConfirmationId.current === confirmationId) {
          setUpsellConfirmation({
            slug,
            attempt,
            status: "pending",
            error: error instanceof Error ? error.message : "暫時無法確認課程權限",
          });
          return;
        }
      }

      if (attempt < maxAttempts) {
        await new Promise<void>((resolve) => window.setTimeout(resolve, 750));
      }
    }

    if (upsellConfirmationId.current === confirmationId) {
      setUpsellConfirmation({
        slug,
        attempt: maxAttempts,
        status: "pending",
      });
    }
  }, [loadCourses]);

  // A checkout return can arrive before the webhook necessarily grants access.
  // Only show access confirmation after a fresh courses response contains the
  // purchased course; the bounded confirmation can be retried from the UI.
  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("upsell") === "success") {
      const slug = params.get("slug") || "";
      // Clear query string
      const url = new URL(window.location.href);
      url.searchParams.delete("upsell");
      url.searchParams.delete("slug");
      window.history.replaceState({}, "", url.toString());

      if (slug) {
        void confirmUpsell(slug);
      }
    }
  }, [confirmUpsell]);

  const credits = user?.credits ?? 0;
  const isLowCredits = credits < 10;

  // upsellEligible is the authoritative server-owned enrollment signal. The
  // enrolled fallback keeps older course payloads usable until every caller
  // receives the new field.
  const hasAnyEnrollment = courses.some(
    (course) => course.upsellEligible === true
      || (course.upsellEligible === undefined && course.enrolled),
  );

  // The course to drop back into: the first one held that still has lessons left, else the first held.
  const heldCourses = courses.filter((course) => course.enrolled && !course.comingSoon);
  const resumeCourse = heldCourses.find((course) => course.completedLessons < course.totalLessons) ?? heldCourses[0] ?? null;

  const handleLockedClick = (course: CourseCard) => {
    setUpsellCourse(course);
  };

  return (
    <>
      {!loading && !hasAnyEnrollment && user?.role === "student" && <div className="hidden md:block"><FreeMemberGuide name={user?.name} /></div>}
      {err && <p role="alert" className="mx-4 mb-3 text-sm text-red-700 md:mx-0">無法更新課程權益：{err}。請重新確認，勿重複付款。</p>}
      {upsellAccessConfirmed && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          data-testid="status-course-access-confirmed"
          className="mx-4 mt-4 mb-4 rounded-2xl border border-green-300 bg-green-50 p-5 flex items-start gap-3 md:mx-0 md:mt-0 md:mb-8"
        >
          <CheckCircle2 className="w-6 h-6 text-green-600 flex-shrink-0 mt-0.5" />
          <div className="flex-1">
            <p className="font-bold text-green-900">課程權限已確認</p>
            <p className="text-sm text-green-800 mt-1">
              已確認此課程已加入「我的課程」，現在可以開始學習。
            </p>
          </div>
          <button
            onClick={() => setUpsellAccessConfirmed(null)}
            className="text-green-700 hover:text-green-900 p-1"
            aria-label="關閉"
          >
            <X className="w-4 h-4" />
          </button>
        </motion.div>
      )}

      {upsellConfirmation && !upsellAccessConfirmed && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          data-testid="status-upsell-confirmation"
          className="mx-4 mt-4 mb-4 rounded-2xl border border-amber-300 bg-amber-50 p-5 flex items-start gap-3 md:mx-0 md:mt-0 md:mb-8"
        >
          <Loader2 className="w-6 h-6 text-amber-600 flex-shrink-0 mt-0.5 animate-spin" />
          <div className="flex-1">
            <p className="font-bold text-amber-900">
              {upsellConfirmation.status === "checking" ? "正在確認課程權限…" : "課程權限仍在確認中"}
            </p>
            <p className="text-sm text-amber-800 mt-1">
              {upsellConfirmation.error || "結帳頁面已返回，但課程權限尚未同步。請稍候再確認，系統不會重複扣款。"}
            </p>
            {upsellConfirmation.status === "pending" && (
              <button
                type="button"
                onClick={() => void confirmUpsell(upsellConfirmation.slug)}
                data-testid="button-retry-upsell-confirmation"
                className="mt-3 rounded-xl border border-amber-400 bg-white px-4 py-2 text-sm font-bold text-amber-900 hover:bg-amber-100 transition-colors"
              >
                重新確認
              </button>
            )}
          </div>
          <button
            onClick={() => setUpsellConfirmation(null)}
            className="text-amber-700 hover:text-amber-900 p-1"
            aria-label="關閉"
          >
            <X className="w-4 h-4" />
          </button>
        </motion.div>
      )}

      <MobileCourseView 
        courses={courses} 
        handleLockedClick={handleLockedClick} 
        loading={loading} 
        err={err}
      />

      <div className="hidden md:block space-y-8">
        {(loading || hasAnyEnrollment || user?.role !== "student") && (
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="glass-panel p-8 sm:p-10 rounded-[2rem] relative overflow-hidden"
      >
        <div className="absolute top-0 right-0 w-64 h-64 bg-gradient-to-bl from-primary/20 to-secondary/20 rounded-full blur-3xl -mr-10 -mt-10 pointer-events-none" />
        <div className="relative z-10">
          <h1 className="text-2xl sm:text-3xl font-display font-bold text-foreground">
            歡迎回來，<span className="text-gradient">{user?.name}</span>
          </h1>
          <p className="mt-4 text-lg text-muted-foreground max-w-2xl">
            選擇您要學習的課程開始今天的進度，或瀏覽尚未購買的課程加入學習。
          </p>
          {resumeCourse && (
            <Link href={`/courses/${resumeCourse.slug}`} className="mt-6 inline-flex max-w-full items-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-bold text-primary-foreground shadow-md shadow-primary/20 hover:bg-primary/90" data-testid="resume-course">
              <PlayCircle className="h-4 w-4 shrink-0" />
              <span className="truncate">繼續上課：{resumeCourse.title}</span>
            </Link>
          )}
        </div>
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
            目前你可以選擇下方課程方案，或直接聯繫客服。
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
              .filter((c) => !c.enrolled)
              .map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => handleLockedClick(c)}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-primary to-accent text-white font-bold text-sm shadow-lg shadow-primary/25 hover:-translate-y-0.5 transition-all"
                  >
                    {c.title}
                    <ArrowRight className="w-4 h-4" />
                  </button>
              ))}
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
              />
            ))}
          </div>
        )}
      </div>

      <AnimatePresence>
        {upsellCourse && (
          <UpsellModal
            course={upsellCourse}
            hasAnyEnrollment={hasAnyEnrollment && upsellCourse.crossCourseUpsellEnabled !== false}
            onCoursesRefresh={loadCourses}
            onAccessConfirmed={(slug) => {
              setUpsellConfirmation(null);
              setUpsellAccessConfirmed(slug);
            }}
            onClose={() => setUpsellCourse(null)}
          />
        )}
      </AnimatePresence>
      </div>
      <div className="mx-4 mb-24 mt-6 md:mb-0 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-3 md:mx-0">
        <p className="text-sm text-muted-foreground">已付款？課程權益會自動同步，也可手動重新確認，無須再次購買。</p>
        <button
          type="button"
          disabled={loading}
          onClick={() => void loadCourses().catch(() => {})}
          className="rounded-lg border border-primary px-3 py-2 text-sm font-semibold text-primary hover:bg-primary/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-50"
        >
          {loading ? "確認中…" : "重新確認課程"}
        </button>
      </div>
    </>
  );
}

function MobileCourseView({ 
  courses, 
  handleLockedClick, 
  loading, 
  err,
}: { 
  courses: CourseCard[];
  handleLockedClick: (c: CourseCard) => void;
  loading: boolean;
  err: string | null;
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
             filtered.map(course => <MobileCourseCard key={course.id} course={course} onLockedClick={() => handleLockedClick(course)} />)
         )}
      </div>
    </div>
  )
}

function MobileCourseCard({ course, onLockedClick }: { course: CourseCard; onLockedClick: () => void }) {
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
          <div className="absolute top-1.5 left-1.5 bg-amber-500 text-white text-xs font-bold px-1.5 py-0.5 rounded shadow-sm">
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
                <span className="text-xs font-bold px-1.5 py-0.5 rounded bg-green-100 text-green-700">已完成</span>
              ) : progressPct > 0 ? (
                <span className="text-xs font-bold px-1.5 py-0.5 rounded bg-blue-100 text-blue-700">學習中</span>
              ) : (
                <span className="text-xs font-bold px-1.5 py-0.5 rounded bg-muted text-muted-foreground">未開始</span>
              )
            ) : (
              <span className="text-xs font-bold px-1.5 py-0.5 rounded bg-orange-100 text-orange-700">
                未購買
              </span>
            )}
            {course.accessLevel && (
              <span className="max-w-[92px] truncate text-xs font-bold px-1.5 py-0.5 rounded bg-primary/10 text-primary" title={course.accessLevel.title}>
                {course.accessLevel.title}
              </span>
            )}
            
            {course.totalLessons > 0 && (
              <span className="text-xs text-muted-foreground flex items-center gap-0.5">
                <Clock className="w-3 h-3" /> {course.totalLessons} 堂
              </span>
            )}
          </div>
          <h3 className="font-bold text-sm text-foreground leading-snug line-clamp-2">{course.title}</h3>
          {course.subtitle && (
            <p className="text-xs text-muted-foreground truncate mt-0.5">{course.subtitle}</p>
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
                <span className="text-xs font-bold text-muted-foreground shrink-0">
                  {course.accessLevel ? `${completedLessons}/${availableLessons}` : `${progressPct}%`}
                </span>
            </div>
          ) : (
            <div className="text-[13px] font-bold text-orange-600">
              查看方案
            </div>
          )}
        </div>
      </div>
    </div>
  );

  if (course.enrolled) {
    return (
      <div>
        <Link href={`/courses/${course.slug}`} className="block group">{inner}</Link>
        <PhysicalClassLink courseSlug={course.slug} className="mt-1 ml-[calc(110px+0.75rem)]" />
      </div>
    );
  }
  return <div><button onClick={onLockedClick} className="block w-full text-left group">{inner}</button>
    {course.monthlyOnlyAccess && <Link href={`/courses/${course.slug}`} className="block py-2 text-sm text-primary underline">觀看已贈送的每月直播（未含主課程）</Link>}
  </div>;
}

function CourseTile({
  course,
  onLockedClick,
}: {
  course: CourseCard;
  onLockedClick: () => void;
}) {
  const colorClass = COVER_COLOR[course.slug] || "from-blue-500 via-cyan-500 to-teal-500";
  const { progressPct } = getCourseProgress(course);

  if (!course.enrolled) {
    return (
      <div>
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
      {course.monthlyOnlyAccess && <Link href={`/courses/${course.slug}`} className="block py-2 text-sm text-primary underline">觀看已贈送的每月直播（未含主課程）</Link>}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <Link href={`/courses/${course.slug}`} className="group block rounded-[1.5rem] overflow-hidden bg-card border border-border/50 shadow-lg shadow-black/[0.03] hover:shadow-xl hover:-translate-y-1 transition-all cursor-pointer">
        <CardInner course={course} colorClass={colorClass} progressPct={progressPct} />
      </Link>
      <PhysicalClassLink courseSlug={course.slug} className="px-3" />
    </div>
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
        {notPurchased && (
          <div className="absolute top-3 right-3 bg-gradient-to-r from-primary to-accent text-white text-xs font-bold px-2.5 py-1 rounded-full shadow-lg">
            查看方案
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
              查看方案
              <ArrowRight className="w-4 h-4 ml-1" />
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

interface ProductPlan {
  id: number;
  code: string;
  title: string;
  description: string | null;
  price: number;
  originalPrice: number | null;
  badge: string | null;
  features: string[];
  sortOrder: number;
}

interface ProductForSale {
  slug: string;
  title: string;
  currency: string;
}

interface ProductPlansResponse {
  product: ProductForSale;
  plans: ProductPlan[];
}

export function formatPlanPrice(price: number, currency: string): string {
  try {
    return new Intl.NumberFormat("zh-TW", {
      style: "currency",
      currency,
      maximumFractionDigits: Number.isInteger(price) ? 0 : 2,
    }).format(price);
  } catch {
    return `${currency} ${price}`;
  }
}

export function UpsellModal({
  course,
  hasAnyEnrollment,
  onCoursesRefresh,
  onAccessConfirmed,
  onClose,
}: {
  course: CourseCard;
  hasAnyEnrollment: boolean;
  onCoursesRefresh?: () => CourseCard[] | void | Promise<CourseCard[] | void>;
  onAccessConfirmed?: (slug: string) => void;
  onClose: () => void;
}) {
  const [product, setProduct] = React.useState<ProductForSale | null>(null);
  const [plans, setPlans] = React.useState<ProductPlan[]>([]);
  const [selectedPlanCode, setSelectedPlanCode] = React.useState<string | null>(null);
  const [loadingPlans, setLoadingPlans] = React.useState(true);
  const [saleError, setSaleError] = React.useState<string | null>(null);
  const [upsellLoading, setUpsellLoading] = React.useState(false);
  const colorClass = COVER_COLOR[course.slug] || "from-blue-500 via-cyan-500 to-teal-500";
  const upsellPriceUsd = getCrossCourseUpsellPriceUsd(course.upsellPriceUsd);

  React.useEffect(() => {
    const controller = new AbortController();
    setLoadingPlans(true);
    setSaleError(null);
    setProduct(null);
    setPlans([]);
    setSelectedPlanCode(null);

    if (hasAnyEnrollment) {
      setLoadingPlans(false);
      return () => controller.abort();
    }

    fetch(`/api/products/${encodeURIComponent(course.slug)}`, {
      credentials: "include",
      signal: controller.signal,
    })
      .then(async (response) => {
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.message || "此課程目前未開放販售。");
        return data as ProductPlansResponse;
      })
      .then((data) => {
        const activePlans = Array.isArray(data.plans) ? data.plans : [];
        setProduct(data.product ?? null);
        setPlans(activePlans);
        setSelectedPlanCode(activePlans[0]?.code ?? null);
      })
      .catch((error: unknown) => {
        if ((error as { name?: string }).name !== "AbortError") {
          setSaleError(error instanceof Error ? error.message : "此課程目前未開放販售。");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingPlans(false);
      });

    return () => controller.abort();
  }, [course.slug, hasAnyEnrollment]);

  const handleCrossCourseUpsell = async () => {
    if (upsellLoading) return;
    setUpsellLoading(true);
    setSaleError(null);

    try {
      const response = await fetch("/api/stripe/cross-course-upsell", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ courseSlug: course.slug }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data?.message || "建立加購付款連結失敗");
      }

      if (data?.free === true) {
        let refreshedCourses: CourseCard[] | void = undefined;
        try {
          refreshedCourses = await onCoursesRefresh?.();
        } catch {
          // The parent refresh records its own error state. The server has
          // already granted the free course, so close this action modal even
          // if the follow-up catalogue refresh is temporarily unavailable.
        }
        if (
          Array.isArray(refreshedCourses)
          && refreshedCourses.some((refreshedCourse) => (
            refreshedCourse.slug === course.slug && refreshedCourse.enrolled
          ))
        ) {
          onAccessConfirmed?.(course.slug);
        }
        onClose();
        return;
      }

      if (typeof data?.url !== "string" || !data.url) {
        throw new Error("付款連結尚未建立，請稍後再試");
      }
      window.location.assign(data.url);
    } catch (error) {
      setSaleError(error instanceof Error ? error.message : "加購失敗，請稍後再試");
    } finally {
      setUpsellLoading(false);
    }
  };

  const selectedPlan = plans.find((plan) => plan.code === selectedPlanCode) ?? null;
  const checkoutHref = selectedPlan
    ? `/course/${encodeURIComponent(course.slug)}/checkout?plan=${encodeURIComponent(selectedPlan.code)}`
    : null;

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
            課程方案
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

          {loadingPlans ? (
            <div className="flex items-center justify-center gap-2 rounded-2xl border border-border bg-muted/30 p-6 text-sm text-muted-foreground">
              <Loader2 className="h-5 w-5 animate-spin" />
              載入可購買方案…
            </div>
          ) : hasAnyEnrollment ? (
            <div className="space-y-4 rounded-2xl border border-primary/25 bg-primary/5 p-5">
              <div className="flex items-end justify-between gap-4">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wide text-primary">既有學員專屬加購價</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    已有其他課程權限，可用專屬價格加購本課程。
                    {course.slug === "ai-staff-gorkbot" && "加購成功另送一張一年有效的通用選課券，實體／直播擇一；到後台「選課與報名」選日期，不必再到前台購買。"}
                  </p>
                </div>
                <span className="shrink-0 font-display text-2xl font-bold text-foreground">
                  <span data-testid="text-upsell-price">
                    {formatCrossCourseUpsellPriceUsd(course.upsellPriceUsd)}
                  </span>
                </span>
              </div>
              <p className="text-sm text-muted-foreground">
                {upsellPriceUsd === 0
                  ? "此課程可免費開通，不需要付款。"
                  : "付款完成並確認權限後，課程會出現在「我的課程」。"}
              </p>
              {saleError && (
                <p role="alert" data-testid="status-cross-course-upsell-error" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                  {saleError}
                </p>
              )}
              <button
                type="button"
                onClick={handleCrossCourseUpsell}
                disabled={upsellLoading}
                aria-busy={upsellLoading}
                data-testid="button-cross-course-upsell"
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-primary to-accent p-4 text-sm font-bold text-white shadow-lg shadow-primary/25 transition-all hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0"
              >
                {upsellLoading ? (
                  <>
                    <Loader2 className="h-5 w-5 animate-spin" />
                    正在建立加購連結…
                  </>
                ) : upsellPriceUsd === 0 ? (
                  <>
                    免費開通
                    <ArrowRight className="h-5 w-5" />
                  </>
                ) : (
                  <>
                    使用 Stripe 前往付款
                    <ArrowRight className="h-5 w-5" />
                  </>
                )}
              </button>
            </div>
          ) : saleError || !product || plans.length === 0 ? (
            <div className="space-y-4 rounded-2xl border border-border bg-muted/30 p-5">
              <div>
                <p className="font-bold text-foreground">此課程目前未開放販售</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {saleError || "目前沒有可購買的有效方案，請洽客服了解後續安排。"}
                </p>
              </div>
              <a
                href={LINE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-border p-4 text-sm font-bold transition-all hover:border-primary/40"
              >
                <MessageCircle className="h-5 w-5 text-[#06C755]" />
                聯繫客服
              </a>
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">選擇方案</p>
              <div className="space-y-2.5" role="radiogroup" aria-label={`${course.title} 的購買方案`}>
                {plans.map((plan) => {
                  const selected = plan.code === selectedPlanCode;
                  return (
                    <button
                      key={plan.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => setSelectedPlanCode(plan.code)}
                      className={`w-full rounded-2xl border-2 p-4 text-left transition-colors ${
                        selected ? "border-primary bg-primary/5" : "border-border hover:border-primary/40"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold text-foreground">{plan.title}</span>
                            {plan.badge && <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-bold text-primary">{plan.badge}</span>}
                          </div>
                          {plan.description && <p className="mt-1 text-sm text-muted-foreground">{plan.description}</p>}
                        </div>
                        <span className="shrink-0 font-display text-lg font-bold text-foreground">{formatPlanPrice(plan.price, product.currency)}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
              {checkoutHref && (
                <a
                  href={checkoutHref}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-primary to-accent p-4 text-sm font-bold text-white shadow-lg shadow-primary/25 transition-all hover:-translate-y-0.5"
                >
                  前往結帳
                  <ArrowRight className="h-5 w-5" />
                </a>
              )}
            </div>
          )}

          <button
            onClick={onClose}
            className="w-full text-center text-xs text-muted-foreground hover:text-foreground transition-colors"
          >
            暫不加購
          </button>
        </div>
      </motion.div>
    </motion.div>,
    document.body
  );
}
