import React from "react";
import MyCourses, { CourseCard, COVER_COLOR, UpsellModal } from "./my-courses";
import { Announcement } from "./announcements";
import { Link } from "wouter";
import { 
  BookOpen, FileDown, MessageCircle, HelpCircle, Users, Settings, 
  Sparkles, Coins, Wand2, Bot, Bell, ChevronRight, Lock, Loader2, Pin, RefreshCw, PlayCircle
} from "lucide-react";
import { useGetMe } from "@workspace/api-client-react";
import { AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { CommunityDialog } from "@/components/community-dialog";
import { FreeMemberGuide } from "@/components/free-member-guide";

const SHORTCUTS = [
  { label: "全部課程", icon: BookOpen, href: "/my-courses", color: "text-blue-500", bg: "bg-blue-50" },
  { label: "資源中心", icon: FileDown, href: "/downloads", color: "text-indigo-500", bg: "bg-indigo-50" },
  { label: "知識文章", icon: Bot, href: "/announcements", color: "text-purple-500", bg: "bg-purple-50" },
  { label: "課程工具", icon: Wand2, href: "/tools", color: "text-fuchsia-500", bg: "bg-fuchsia-50" },
  { label: "討論區", icon: MessageCircle, href: "/forum", color: "text-rose-500", bg: "bg-rose-50" },
  { label: "常見問答", icon: HelpCircle, href: "/faq", color: "text-orange-500", bg: "bg-orange-50" },
  { label: "加入社群", icon: Users, href: "https://line.me/ti/g2/KLulAHwWZf5K35G9NQEpmumr2tdUvL47VcWbhw?utm_source=invitation&utm_medium=link_copy&utm_campaign=default", color: "text-green-500", bg: "bg-green-50", external: true },
  { label: "個人中心", icon: Settings, href: "/settings", color: "text-slate-500", bg: "bg-slate-50" },
];

function MobileDashboard() {
  const [communityOpen, setCommunityOpen] = React.useState(false);
  const { data: user, isLoading: isUserLoading } = useGetMe();
  const [courses, setCourses] = React.useState<CourseCard[]>([]);
  const [announcements, setAnnouncements] = React.useState<Announcement[]>([]);
  const [loadingCourses, setLoadingCourses] = React.useState(true);
  const [loadingAnn, setLoadingAnn] = React.useState(true);
  
  const [coursesError, setCoursesError] = React.useState<string | null>(null);
  const [annError, setAnnError] = React.useState<string | null>(null);

  const [upsellCourse, setUpsellCourse] = React.useState<CourseCard | null>(null);

  const loadCourses = React.useCallback(() => {
    setLoadingCourses(true);
    setCoursesError(null);
    fetch("/api/courses", { credentials: "include", cache: "no-store" })
      .then(async (r) => {
        if (!r.ok) {
          const d = await r.json().catch(() => ({}));
          throw new Error(d.message || "讀取失敗");
        }
        return r.json();
      })
      .then((data) => setCourses(data || []))
      .catch((e) => setCoursesError(e.message || "讀取課程失敗"))
      .finally(() => setLoadingCourses(false));
  }, []);

  const loadAnnouncements = React.useCallback(() => {
    setLoadingAnn(true);
    setAnnError(null);
    fetch("/api/announcements", { credentials: "include" })
      .then(async (r) => {
        if (!r.ok) {
          const d = await r.json().catch(() => ({}));
          throw new Error(d.message || "讀取失敗");
        }
        return r.json();
      })
      .then((data: Announcement[]) => {
        const items = data || [];
        const articles = items
          .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        setAnnouncements(articles.slice(0, 5));
      })
      .catch((e) => setAnnError(e.message || "讀取文章失敗"))
      .finally(() => setLoadingAnn(false));
  }, []);

  React.useEffect(() => {
    loadCourses();
    loadAnnouncements();
  }, [loadCourses, loadAnnouncements]);

  const credits = user?.credits ?? 0;
  const isLowCredits = credits < 10;
  const hasAnyEnrollment = courses.some(
    (course) => course.upsellEligible === true
      || (course.upsellEligible === undefined && course.enrolled),
  );
  const heldCourses = courses.filter((course) => course.enrolled && !course.comingSoon);
  const resumeCourse = heldCourses.find((course) => course.completedLessons < course.totalLessons) ?? heldCourses[0] ?? null;
  const handleLockedClick = (course: CourseCard) => {
    setUpsellCourse(course);
  };

  return (
    <div className="md:hidden min-w-0 max-w-full overflow-hidden pb-4 space-y-6">
      {!loadingCourses && !hasAnyEnrollment && user?.role === "student" && <div className="-mx-4"><FreeMemberGuide name={user?.name} /></div>}
      {/* (1) Welcome Banner */}
      <div className="bg-primary/5 rounded-3xl p-5 border border-primary/10">
        {(loadingCourses || hasAnyEnrollment || user?.role !== "student") && (
        <div className="flex items-center justify-between mb-4">
          <div>
            <h1 className="text-xl font-display font-bold text-foreground flex items-center gap-2">
              歡迎回來，{isUserLoading ? <span className="w-16 h-6 bg-primary/10 rounded animate-pulse inline-block" /> : user?.name}
            </h1>
            <p className="text-xs text-muted-foreground mt-1 line-clamp-2 pr-4 leading-relaxed">
              {hasAnyEnrollment ? "從上次的進度接著學，或看看其他課程。" : "先試看、讀文章，準備好了再選一門課。"}
            </p>
          </div>
          <div className="w-10 h-10 rounded-full bg-gradient-to-br from-primary to-accent flex items-center justify-center shrink-0">
            <Sparkles className="w-5 h-5 text-white" />
          </div>
        </div>
        )}
        {resumeCourse && (
          <Link href={`/courses/${resumeCourse.slug}`} className="mb-3 flex items-center gap-2 rounded-2xl bg-primary px-4 py-3.5 text-sm font-bold text-primary-foreground shadow-md shadow-primary/20 active:scale-[0.99]" data-testid="resume-course">
            <PlayCircle className="h-5 w-5 shrink-0" />
            <span className="min-w-0 truncate">繼續上課：{resumeCourse.title}</span>
          </Link>
        )}
        <div className={cn("rounded-2xl p-4 flex items-center justify-between gap-3 shadow-sm", (isLowCredits && !isUserLoading) ? "bg-orange-50 border border-orange-200" : "bg-white border border-border/50")}>
          <div className="flex items-center gap-3">
            <div className={cn("w-10 h-10 rounded-full flex items-center justify-center shrink-0", (isLowCredits && !isUserLoading) ? "bg-orange-100" : "bg-primary/10")}>
              <Coins className={cn("w-5 h-5", (isLowCredits && !isUserLoading) ? "text-orange-600" : "text-primary")} />
            </div>
            <div className="min-w-0">
              <div className="flex items-baseline gap-1">
                {isUserLoading ? (
                  <span className="w-12 h-6 bg-muted rounded animate-pulse inline-block" />
                ) : (
                  <span className={cn("text-xl font-bold", isLowCredits ? "text-orange-600" : "text-foreground")}>
                    {credits.toLocaleString()}
                  </span>
                )}
                <span className="text-xs text-muted-foreground font-medium">積分</span>
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">1 積分 = NT$1，用於 AI 工具與進階功能</p>
            </div>
          </div>
          <Link href="/topup" className={cn("shrink-0 px-3 py-1.5 rounded-full text-xs font-bold transition-transform active:scale-95 whitespace-nowrap", (isLowCredits && !isUserLoading) ? "bg-gradient-to-r from-primary to-accent text-white" : "bg-muted text-muted-foreground hover:bg-muted/80")}>
            充值
          </Link>
        </div>
      </div>

      {/* (2) Shortcuts Grid */}
      <div className="grid grid-cols-4 gap-y-5 gap-x-2 px-1">
        {SHORTCUTS.map((item, idx) => {
          const inner = (
            <div className="flex flex-col items-center justify-center gap-1.5 active:scale-95 transition-transform">
              <div className={cn("w-12 h-12 rounded-2xl flex items-center justify-center", item.bg)}>
                <item.icon className={cn("w-5 h-5", item.color)} />
              </div>
              <span className="text-xs font-medium text-foreground whitespace-nowrap">{item.label}</span>
            </div>
          );
          if (item.label === "加入社群") {
            return (
              <button key={idx} type="button" onClick={() => setCommunityOpen(true)} aria-haspopup="dialog">
                {inner}
              </button>
            );
          }
          if (item.external) {
            return (
              <a key={idx} href={item.href} target="_blank" rel="noopener noreferrer">
                {inner}
              </a>
            );
          }
          return (
            <Link key={idx} href={item.href}>
              {inner}
            </Link>
          );
        })}
      </div>

      {/* (3) Academy Courses */}
      <div>
        <div className="flex items-center justify-between px-1 mb-3">
          <h2 className="text-base font-display font-bold flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-primary" />
            學院課程
          </h2>
          <Link href="/my-courses" className="text-xs font-bold text-muted-foreground flex items-center gap-0.5">
            全部課程 <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        </div>
        
        <div
          role="region"
          aria-label="學院課程，可左右滑動"
          tabIndex={0}
          className="flex w-full min-w-0 gap-3 overflow-x-auto overscroll-x-contain pb-4 px-4 snap-x snap-mandatory scroll-px-4"
          style={{ WebkitOverflowScrolling: "touch" }}
        >
          {loadingCourses ? (
            [0, 1, 2].map(i => (
              <div key={i} className="w-[240px] shrink-0 h-[170px] bg-muted/50 animate-pulse rounded-2xl" />
            ))
          ) : coursesError ? (
            <div className="py-8 w-full flex flex-col items-center justify-center text-center px-4">
              <p className="text-red-500 text-sm mb-3">{coursesError}</p>
              <button 
                onClick={loadCourses}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-red-50 text-red-600 rounded-lg text-xs font-bold hover:bg-red-100 transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5" /> 重新載入
              </button>
            </div>
          ) : courses.length === 0 ? (
             <div className="py-8 w-full text-center text-muted-foreground text-sm">目前沒有任何課程</div>
          ) : (
            courses.map(course => {
              const colorClass = COVER_COLOR[course.slug] || "from-blue-500 via-cyan-500 to-teal-500";
              const availableLessons = typeof course.accessibleLessons === "number"
                ? course.accessibleLessons
                : course.totalLessons;
              const completedLessons = course.accessLevel
                ? Math.min(course.completedLessons, availableLessons)
                : course.completedLessons;
              const progressPct = availableLessons > 0 ? Math.round((completedLessons / availableLessons) * 100) : 0;
              
              const inner = (
                <div className="w-[260px] shrink-0 bg-card border border-border/50 rounded-2xl overflow-hidden shadow-sm snap-center active:scale-[0.98] transition-transform block">
                  <div className={cn("h-[120px] relative bg-gradient-to-br", colorClass)}>
                    {course.coverImageUrl ? (
                      <img src={course.coverImageUrl} className="w-full h-full object-cover" alt={course.title} />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <BookOpen className="w-8 h-8 text-white/50" />
                      </div>
                    )}
                    {course.comingSoon && !course.enrolled && (
                      <div className="absolute top-2 left-2 bg-amber-500 text-white text-xs font-bold px-1.5 py-0.5 rounded shadow-sm">
                        準備中
                      </div>
                    )}
                    {!course.enrolled && !course.comingSoon && (
                      <div className="absolute inset-0 bg-black/30 flex items-center justify-center">
                        <Lock className="w-6 h-6 text-white/90" />
                      </div>
                    )}
                  </div>
                  <div className="p-3 text-left">
                    <h3 className="font-bold text-sm text-foreground line-clamp-1">{course.title}</h3>
                    <div className="flex items-center justify-between mt-2">
                      {course.enrolled ? (
                        <div className="flex-1 mr-3 flex items-center gap-2">
                          <div className="flex-1 h-1.5 bg-muted rounded-full overflow-hidden">
                            <div 
                              className={cn("h-full bg-gradient-to-r", progressPct === 100 ? "from-green-500 to-emerald-500" : "from-primary to-accent")}
                              style={{ width: `${progressPct}%` }}
                            />
                          </div>
                          <span className="text-xs font-bold text-muted-foreground">
                            {course.accessLevel ? `${completedLessons}/${availableLessons}` : `${progressPct}%`}
                          </span>
                        </div>
                      ) : (
                        <span className="text-xs font-bold text-orange-600">查看方案</span>
                      )}
                    </div>
                  </div>
                </div>
              );
              
              if (course.enrolled) {
                return (
                  <Link key={course.id} href={`/courses/${course.slug}`} className="block w-[260px] shrink-0 snap-start">
                    {inner}
                  </Link>
                );
              }
              return (
                <button key={course.id} onClick={() => handleLockedClick(course)} className="w-[260px] shrink-0 snap-start text-left block">
                  {inner}
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* (4) Articles */}
      <div>
        <div className="flex items-center justify-between px-1 mb-3">
          <h2 className="text-base font-display font-bold flex items-center gap-2">
            <Bot className="w-4 h-4 text-purple-500" />
            知識文章
          </h2>
          <Link href="/announcements" className="text-xs font-bold text-muted-foreground flex items-center gap-0.5">
            更多 <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        </div>
        
        <div className="space-y-3 px-1">
          {loadingAnn ? (
            [0, 1].map(i => <div key={i} className="h-16 bg-muted/50 animate-pulse rounded-2xl" />)
          ) : annError ? (
            <div className="py-8 w-full flex flex-col items-center justify-center text-center px-4">
              <p className="text-red-500 text-sm mb-3">{annError}</p>
              <button 
                onClick={loadAnnouncements}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-red-50 text-red-600 rounded-lg text-xs font-bold hover:bg-red-100 transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5" /> 重新載入
              </button>
            </div>
          ) : announcements.length === 0 ? (
            <div className="py-6 text-center text-muted-foreground text-sm">目前沒有任何文章</div>
          ) : (
            announcements.map(ann => {
              const isArticle = ann.category !== "announcement";
              return (
                <Link key={ann.id} href={`/announcements?id=${ann.id}`} className="block bg-card border border-border/50 p-3 rounded-2xl active:scale-[0.98] transition-transform">
                  <div className="flex gap-3">
                    <div className="w-10 h-10 rounded-xl bg-purple-50 flex items-center justify-center shrink-0">
                      {isArticle ? <Bot className="w-5 h-5 text-purple-500" /> : <Bell className="w-5 h-5 text-blue-500" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 mb-1">
                        <span className={`text-xs font-bold px-1.5 py-0.5 rounded ${isArticle ? "bg-purple-100 text-purple-700" : "bg-blue-100 text-blue-700"}`}>
                          {isArticle ? "知識" : "公告"}
                        </span>
                        {ann.pinned && (
                          <span className="flex items-center gap-1 bg-red-100 text-red-600 text-xs font-bold px-1.5 py-0.5 rounded">
                            <Pin className="w-3 h-3" /> 置頂
                          </span>
                        )}
                        <span className="text-xs text-muted-foreground">{new Date(ann.createdAt).toLocaleDateString("zh-TW")}</span>
                      </div>
                      <h3 className="text-sm font-bold text-foreground line-clamp-1">{ann.title}</h3>
                    </div>
                  </div>
                </Link>
              );
            })
          )}
        </div>
      </div>

      <CommunityDialog open={communityOpen} onOpenChange={setCommunityOpen} />
      <AnimatePresence>
        {upsellCourse && (
          <UpsellModal
            course={upsellCourse}
            hasAnyEnrollment={hasAnyEnrollment}
            onCoursesRefresh={loadCourses}
            onClose={() => setUpsellCourse(null)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

// Render MobileDashboard directly for mobile, MyCourses for desktop.
function useIsMobile() {
  const [isMobile, setIsMobile] = React.useState(window.innerWidth < 768);
  React.useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);
  return isMobile;
}

export default function Dashboard() {
  const isMobile = useIsMobile();
  
  if (isMobile) {
    return <MobileDashboard />;
  }
  
  return <MyCourses />;
}
