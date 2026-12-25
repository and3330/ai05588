import React from "react";
import { Link, Redirect, useLocation } from "wouter";
import { useGetMe, useLogout, getGetMeQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import { BookOpen, Settings, LogOut, Menu, X, Loader2, Sparkles, Award, Bot, Wand2, Coins, ClipboardList, FileCheck, Wrench, Users, ChevronDown, ChevronLeft, ChevronRight, BarChart3, History, MessageCircle, Video, Smartphone, PieChart, CalendarCheck, Download, Megaphone, FileDown, Gift, Globe, Bell, Brain, HelpCircle, Mail, Receipt, Flame, Tag, Clapperboard, Languages, Building2, Home, User, CalendarDays } from "lucide-react";
import { cn } from "@/lib/utils";
import { useLang } from "@/lib/i18n";
import { adminNavForRole, findAdminChild } from "@/lib/admin-nav";
import { AdminSectionNav } from "./admin-section-nav";

interface NavItem {
  href: string;
  label: string;
  icon: React.ElementType;
  external?: boolean;
  /** Admin registry section; active for every child route of the section. */
  sectionId?: string;
}

function itemActive(item: NavItem, location: string) {
  if (item.external) return false;
  if (item.sectionId) return findAdminChild(location)?.section.id === item.sectionId;
  return location === item.href || (item.href !== "/" && location.startsWith(item.href + "/"));
}

const ADMIN_ICONS: Record<string, React.ElementType> = {
  book: BookOpen, calendar: CalendarDays, check: FileCheck, globe: Globe, flame: Flame, tag: Tag, mail: Mail,
  clipboard: ClipboardList, pie: PieChart, gift: Gift, calendarCheck: CalendarCheck, users: Users, megaphone: Megaphone,
  wrench: Wrench, sparkles: Sparkles, video: Video, brain: Brain, fileDown: FileDown,
};

interface NavGroup {
  title: string;
  emoji: string;
  items: NavItem[];
}

const LAST_SEEN_KEY = "nocoding_announcements_last_seen";

const MOBILE_TABS = [
  { href: "/dashboard", match: ["/dashboard"], label: "首頁", icon: Home },
  { href: "/my-courses?tab=all", match: ["/my-courses", "/courses", "/lessons"], label: "課程", icon: BookOpen },
  { href: "/downloads", match: ["/downloads", "/announcements", "/software", "/showcase"], label: "資源", icon: FileDown },
  { href: "/referral", match: ["/referral"], label: "推廣", icon: Gift },
  { href: "/settings", match: ["/settings", "/credit-history"], label: "我的", icon: User },
];

function MobileBottomTabs({ free = false }: { free?: boolean }) {
  const [location] = useLocation();

  // Special active state handling since /dashboard redirects to /my-courses.
  // To prevent both "首頁" and "課程" lighting up, we treat /my-courses as "課程",
  // and "首頁" remains inactive unless actually on /dashboard.
  // If we want "首頁" to light up on my-courses instead, we can adjust logic here.
  const isMatch = (paths: string[]) => {
    return paths.some((p) => location === p || location.startsWith(p + "/"));
  };

  return (
    <div className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-background/90 backdrop-blur-lg border-t border-border/60 pb-[env(safe-area-inset-bottom)] shadow-[0_-10px_20px_-10px_rgba(0,0,0,0.05)]">
      <nav className="flex items-center justify-between px-2 h-[60px]" aria-label="底部導覽">
        {MOBILE_TABS.map((base) => {
          const tab = free && base.href === "/downloads" ? { ...base, href: "/announcements" } : base;
          const active = isMatch(tab.match);
          return (
            <Link 
              key={tab.href} 
              href={tab.href}
              className={cn(
                "flex flex-col items-center justify-center w-full h-full min-w-0 transition-colors relative",
                active ? "text-primary" : "text-muted-foreground hover:text-foreground"
              )}
              aria-current={active ? "page" : undefined}
            >
              <tab.icon className={cn("w-6 h-6 mb-0.5 transition-all duration-200", active && "scale-110")} strokeWidth={active ? 2.5 : 2} />
              <span className="whitespace-nowrap text-[13px] font-medium leading-none">{tab.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

function UnreadAnnouncementsBanner() {
  const [location] = useLocation();
  const [unreadCount, setUnreadCount] = React.useState(0);
  const [dismissed, setDismissed] = React.useState(() => {
    try { return sessionStorage.getItem("unread-bar-closed") === "1"; } catch { return false; }
  });
  const [unreadTypes, setUnreadTypes] = React.useState<{ announcements: number; articles: number }>({ announcements: 0, articles: 0 });

  React.useEffect(() => {
    if (location === "/announcements") {
      localStorage.setItem(LAST_SEEN_KEY, new Date().toISOString());
      setUnreadCount(0);
      setDismissed(false);
      return;
    }

    fetch("/api/announcements", { credentials: "include" })
      .then((r) => {
        if (!r.ok) return [];
        return r.json();
      })
      .then((items: { id: number; category: string; createdAt: string }[]) => {
        if (!Array.isArray(items) || items.length === 0) {
          setUnreadCount(0);
          setUnreadTypes({ announcements: 0, articles: 0 });
          return;
        }
        const lastSeen = localStorage.getItem(LAST_SEEN_KEY);
        const lastSeenDate = lastSeen ? new Date(lastSeen) : new Date(0);
        const unread = items.filter((a) => new Date(a.createdAt) > lastSeenDate);
        const annCount = unread.filter((a) => a.category === "announcement").length;
        const artCount = unread.filter((a) => a.category !== "announcement").length;
        setUnreadTypes({ announcements: annCount, articles: artCount });
        setUnreadCount(unread.length);
      })
      .catch(() => {
        setUnreadCount(0);
        setUnreadTypes({ announcements: 0, articles: 0 });
      });
  }, [location]);

  if (unreadCount === 0 || dismissed || location === "/announcements") return null;

  let message = "";
  if (unreadTypes.announcements > 0 && unreadTypes.articles > 0) {
    message = `${unreadTypes.announcements} 則新公告、${unreadTypes.articles} 篇新文章`;
  } else if (unreadTypes.announcements > 0) {
    message = `你有 ${unreadTypes.announcements} 則新公告`;
  } else {
    message = `你有 ${unreadTypes.articles} 篇新知識文章`;
  }

  return (
    <AnimatePresence>
      <motion.div
        initial={{ height: 0, opacity: 0 }}
        animate={{ height: "auto", opacity: 1 }}
        exit={{ height: 0, opacity: 0 }}
        className="flex-shrink-0"
      >
        <div className="bg-gradient-to-r from-violet-500 to-blue-500 text-white px-4 py-2.5 flex items-center justify-between gap-3">
          <Link href="/announcements">
            <span className="flex min-w-0 items-center gap-2 cursor-pointer hover:underline underline-offset-2 text-sm font-medium">
              <Bell className="w-4 h-4 shrink-0" />
              <span className="truncate">{message}</span>
            </span>
          </Link>
          <button
            onClick={() => { setDismissed(true); try { sessionStorage.setItem("unread-bar-closed", "1"); } catch { /* storage unavailable */ } }}
            aria-label="關閉提醒"
            className="-m-2 p-2 text-white/80 hover:text-white transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}

interface SidebarLayoutProps {
  children: React.ReactNode;
}

export function SidebarLayout({ children }: SidebarLayoutProps) {
  const [location, setLocation] = useLocation();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = React.useState(false);
  const [isDesktopSidebarCollapsed, setIsDesktopSidebarCollapsed] = React.useState(
    () => location.startsWith("/lessons/"),
  );
  const wasLessonView = React.useRef(location.startsWith("/lessons/"));
  const queryClient = useQueryClient();
  const { lang, setLang } = useLang();
  
  const { data: user, isLoading, isError } = useGetMe({
    query: {
      queryKey: getGetMeQueryKey(),
      retry: false,
    },
  });
  
  const logoutMutation = useLogout({
    mutation: {
      onSuccess: () => {
        queryClient.removeQueries({ queryKey: getGetMeQueryKey() });
        setLocation("/login");
      }
    }
  });

  const [hasAiVideoCourse, setHasAiVideoCourse] = React.useState(false);
  const [hasAnyCourse, setHasAnyCourse] = React.useState(false);
  const [coursesLoaded, setCoursesLoaded] = React.useState(false);
  const [isTaiwan, setIsTaiwan] = React.useState(false);
  const [hasDigitalDownloads, setHasDigitalDownloads] = React.useState(false);

  React.useEffect(() => {
    if (!isLoading && isError) {
      setLocation("/login");
    }
  }, [isLoading, isError, setLocation]);

  React.useEffect(() => {
    const isLessonView = location.startsWith("/lessons/");
    if (isLessonView && !wasLessonView.current) {
      setIsDesktopSidebarCollapsed(true);
    }
    wasLessonView.current = isLessonView;
  }, [location]);

  React.useEffect(() => {
    if (!user) return;
    fetch("/api/courses", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : []))
      .then((courses: { slug: string; enrolled: boolean }[]) => {
        if (!Array.isArray(courses)) return;
        setHasAiVideoCourse(
          courses.some((c) => c.slug === "ai-video" && c.enrolled),
        );
        setHasAnyCourse(courses.some((c) => c.enrolled));
      })
      .catch(() => {
        setHasAiVideoCourse(false);
        // Fail open: never lock a paying student out because of a network error.
        setHasAnyCourse(true);
      })
      .finally(() => setCoursesLoaded(true));
    fetch("/api/tax-lookup/availability", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : { available: false }))
      .then((d) => setIsTaiwan(Boolean(d.available)))
      .catch(() => setIsTaiwan(false));
  }, [user]);

  React.useEffect(() => {
    setHasDigitalDownloads(false);
    if (!user?.id) return;
    let controller: AbortController | undefined;
    // Course gifts granted by staff become visible on navigation or window focus.
    const refresh = () => {
      controller?.abort();
      const current = new AbortController();
      controller = current;
      fetch("/api/digital-downloads/summary", { credentials: "include", signal: current.signal })
        .then(r => r.ok ? r.json() : { count: 0 })
        .then(d => { if (!current.signal.aborted) setHasDigitalDownloads(Number(d.count) > 0); })
        .catch(() => { if (!current.signal.aborted) setHasDigitalDownloads(false); });
    };
    refresh();
    window.addEventListener("focus", refresh);
    return () => { controller?.abort(); window.removeEventListener("focus", refresh); };
  }, [user?.id, location]);

  const isStudentRole = user?.role !== "admin" && user?.role !== "sub_admin";

  if (isLoading || !user || (isStudentRole && !coursesLoaded)) {
    return (
      <div className="min-h-screen w-full flex flex-col items-center justify-center bg-background">
        <Loader2 className="w-12 h-12 text-primary animate-spin mb-4" />
        <p className="text-muted-foreground font-medium animate-pulse">正在載入您的學習空間...</p>
      </div>
    );
  }

  const isStarterTier = user.courseTier === "starter";

  // No course purchased yet: everything a free account can use, and nothing it cannot.
  // Paid downloads and the AI tools stay out; the API refuses them for free accounts anyway.
  const noCourseGroups: NavGroup[] = [
    {
      title: "開始使用",
      emoji: "🚀",
      items: [
        { href: "/my-courses?tab=all", label: "課程總覽", icon: BookOpen },
        { href: "/my-cohorts", label: "選課與報名", icon: CalendarDays },
      ],
    },
    {
      title: "免費資源",
      emoji: "📚",
      items: [
        { href: "/announcements", label: "公告 & 知識文章", icon: Megaphone },
        { href: "/forum", label: "社群討論區", icon: MessageCircle },
        { href: "/showcase", label: "夥伴網頁", icon: Globe },
        { href: "/software", label: "軟體推薦", icon: Download },
      ],
    },
    {
      title: "AI 工具",
      emoji: "🤖",
      items: [
        { href: "/ai-tools", label: "AI 創作工具", icon: Wand2 },
        { href: "/topup", label: "積分充值", icon: Coins },
      ],
    },
    {
      title: "我的帳號",
      emoji: "👤",
      items: [
        { href: "/referral", label: "推薦分潤", icon: Gift },
        { href: "/faq", label: "常見問答", icon: HelpCircle },
        { href: "/settings", label: "個人設定", icon: Settings },
      ],
    },
  ];

  const fullStudentGroups: NavGroup[] = [
    {
      title: "學習中心",
      emoji: "📚",
      items: [
        { href: "/my-courses", label: "我的課程", icon: BookOpen },
        { href: "/my-cohorts", label: "選課與報名", icon: CalendarDays },
        { href: "/results", label: "我的成果", icon: Award },
        { href: "/tools", label: "AI 課程工具", icon: Wand2 },
        ...(isStarterTier
          ? [{ href: "/upgrade", label: "Upgrade to Full", icon: Award }]
          : [{ href: "/consultation", label: "一對一預約", icon: CalendarCheck }]),
        { href: "/forum", label: "社群討論區", icon: MessageCircle },
        { href: "/faq", label: "常見問答", icon: HelpCircle },
        ...(isTaiwan
          ? [{ href: "/enterprise-support", label: "台灣企業轉型輔助", icon: Building2 }]
          : []),
      ],
    },
    {
      title: "AI 工具",
      emoji: "🤖",
      items: [
        { href: "/ai-tools", label: "AI 創作工具", icon: Wand2 },
        { href: "/ai-tools/history", label: "生成紀錄", icon: Video },
        ...(isStarterTier
          ? []
          : [{ href: "/ai-chat", label: "AI 助教", icon: Bot }]),
        { href: "/shared-tools", label: "AI 助手共享池", icon: Users },
      ],
    },
    ...(hasAiVideoCourse
      ? [
          {
            title: "AI 影音實戰",
            emoji: "🎬",
            items: [
              { href: "/ai-video-tools", label: "AI 影音工具", icon: Clapperboard },
            ],
          },
        ]
      : []),
    {
      title: "資源中心",
      emoji: "📢",
      items: [
        { href: "/announcements", label: "公告 & 知識文章", icon: Megaphone },
        { href: "/downloads", label: "資源下載區", icon: FileDown },
        { href: "/showcase", label: "夥伴網頁", icon: Globe },
        { href: "/software", label: "軟體推薦", icon: Download },
      ],
    },
    {
      title: "社群 & 聯繫",
      emoji: "🔗",
      items: [
        { href: "https://lin.ee/xTi1XBz", label: "加入 LINE", icon: MessageCircle, external: true },
        { href: "https://line.me/ti/g2/KLulAHwWZf5K35G9NQEpmumr2tdUvL47VcWbhw?utm_source=invitation&utm_medium=link_copy&utm_campaign=default", label: "加入 LINE 社群", icon: Users, external: true },
        ...(hasAiVideoCourse
          ? [{ href: "https://line.me/ti/g2/4IPUT4Qj9zWIe5Osija8cyMFfzlBRS6a4H7vKQ?utm_source=invitation&utm_medium=link_copy&utm_campaign=default", label: "加入 AI影音商戰平台", icon: Users, external: true }]
          : []),
        { href: "https://wa.me/85251648207", label: "加入 WhatsApp", icon: Smartphone, external: true },
        { href: "https://chat.whatsapp.com/Hpgyal1696G9mMUXuaBZRR", label: "加入 WhatsApp 社群", icon: Users, external: true },
      ],
    },
    {
      title: "帳戶",
      emoji: "⚙️",
      items: [
        { href: "/referral", label: "推薦分潤", icon: Gift },
        { href: "/credit-history", label: "積分紀錄", icon: History },
        { href: "/settings", label: "個人設定", icon: Settings },
      ],
    },
  ];

  const isAdmin = user.role === "admin";
  const isSubAdmin = user.role === "sub_admin";

  // Students who type an admin address go back to their dashboard instead of
  // seeing an empty admin page (the API refuses them either way).
  if (isStudentRole && (location.startsWith("/admin") || findAdminChild(location))) return <Redirect to="/dashboard" />;

  const adminGroups: NavGroup[] = adminNavForRole(user.role).map((g) => ({
    title: g.title,
    emoji: "",
    items: g.sections.map((sec) => ({
      href: sec.href,
      label: sec.label,
      icon: ADMIN_ICONS[sec.icon] ?? Wrench,
      sectionId: sec.id,
    })),
  }));

  const baseStudentGroups: NavGroup[] =
    isStudentRole && !hasAnyCourse ? noCourseGroups : fullStudentGroups;
  const studentGroups: NavGroup[] = hasDigitalDownloads
    ? baseStudentGroups.map((group, index) => (index === 0
      ? { ...group, items: [...group.items, { href: "/my-downloads", label: "我的下載", icon: FileDown }] }
      : group))
    : baseStudentGroups;

  const allGroups = [...studentGroups, ...adminGroups];

  const handleLogout = () => {
    logoutMutation.mutate();
  };

  const SidebarContent = () => (
    <>
      <div className="flex items-center gap-3 px-6 py-8">
        <img src="/logo-nobg.png" alt="AI大學|AI University" className="w-10 h-10 shrink-0 object-contain" />
        <span className="min-w-0 break-words font-display font-bold text-xl leading-tight text-foreground">
          AI大學|AI University
        </span>
      </div>

      <div className="px-4 mb-4">
        <div className="p-4 rounded-2xl bg-primary/5 border border-primary/10">
          <p className="text-sm text-muted-foreground mb-1">歡迎回來，</p>
          <p className="font-bold text-foreground truncate">{user.name}</p>
        </div>
      </div>

      <div className="px-4 mb-6">
        <Link href="/topup">
          <div className="flex items-center justify-between p-3 rounded-xl bg-amber-50 border border-amber-200 cursor-pointer hover:bg-amber-100 transition-colors">
            <div className="flex items-center gap-2">
              <Coins className="w-4 h-4 text-amber-600" />
              <span className="text-sm font-bold text-amber-700">
                {user.credits ?? 0} 點積分
              </span>
            </div>
            <span className="text-xs font-bold text-amber-600 bg-amber-100 px-2 py-0.5 rounded-full">充值</span>
          </div>
        </Link>
      </div>

      <div className="px-4 mb-6">
        <div className="flex items-center gap-2 p-1 rounded-xl bg-muted/60 border border-border/60">
          <Languages className="w-4 h-4 text-muted-foreground ml-2 shrink-0" />
          <div className="flex flex-1 gap-1">
            <button
              type="button"
              onClick={() => lang !== "tw" && setLang("tw")}
              className={cn(
                "flex-1 py-1.5 rounded-lg text-sm font-medium transition-colors",
                lang === "tw"
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              繁體
            </button>
            <button
              type="button"
              onClick={() => lang !== "cn" && setLang("cn")}
              className={cn(
                "flex-1 py-1.5 rounded-lg text-sm font-medium transition-colors",
                lang === "cn"
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              简体
            </button>
          </div>
        </div>
      </div>

      <nav className="flex-1 px-4 space-y-1 overflow-y-auto">
        {allGroups.map((group) => (
          <NavGroupSection
            key={group.title}
            group={group}
            location={location}
            startOpen={isStudentRole}
            onNavigate={() => setIsMobileMenuOpen(false)}
          />
        ))}
      </nav>

      <div className="p-4 mt-auto">
        <button
          onClick={handleLogout}
          disabled={logoutMutation.isPending}
          className="flex w-full items-center gap-3 px-4 py-3 rounded-xl font-medium text-destructive/80 hover:bg-destructive/10 hover:text-destructive transition-all duration-200"
        >
          {logoutMutation.isPending ? (
            <Loader2 className="w-5 h-5 animate-spin" />
          ) : (
            <LogOut className="w-5 h-5" />
          )}
          登出系統
        </button>
      </div>
    </>
  );

  const CollapsedSidebarContent = () => (
    <>
      <div className="flex h-[88px] items-center justify-center border-b border-border/60">
        <button
          type="button"
          onClick={() => setIsDesktopSidebarCollapsed(false)}
          className="rounded-xl p-2 text-muted-foreground transition-colors hover:bg-primary/10 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-label="展開主選單"
          title="展開主選單"
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-2 py-4" aria-label="主選單">
        {allGroups.flatMap((group) => group.items.map((item) => ({ ...item, groupTitle: group.title }))).map((item) => {
          const isActive = itemActive(item, location);
          const Icon = item.icon;
          const className = cn(
            "flex h-11 w-full items-center justify-center rounded-xl transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            isActive
              ? "bg-primary text-primary-foreground shadow-md shadow-primary/20"
              : item.external
                ? "text-green-700 hover:bg-green-50"
                : "text-muted-foreground hover:bg-primary/10 hover:text-primary",
          );

          if (item.external) {
            return (
              <a
                key={`${item.groupTitle}-${item.href}`}
                href={item.href}
                target="_blank"
                rel="noopener noreferrer"
                className={className}
                aria-label={item.label}
                title={item.label}
              >
                <Icon className="h-5 w-5" />
              </a>
            );
          }

          return (
            <Link key={`${item.groupTitle}-${item.href}`} href={item.href}>
              <span className={className} aria-label={item.label} title={item.label}>
                <Icon className="h-5 w-5" />
              </span>
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-border/60 p-2">
        <button
          type="button"
          onClick={handleLogout}
          disabled={logoutMutation.isPending}
          className="flex h-11 w-full items-center justify-center rounded-xl text-destructive/80 transition-colors hover:bg-destructive/10 hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-label="登出系統"
          title="登出系統"
        >
          {logoutMutation.isPending ? <Loader2 className="h-5 w-5 animate-spin" /> : <LogOut className="h-5 w-5" />}
        </button>
      </div>
    </>
  );

  const isLessonView = location.startsWith("/lessons/");
  const isCourseCatalog = location === "/my-courses" || location === "/dashboard";

  return (
    <div className={cn("min-h-screen bg-background flex flex-col md:flex-row font-sans", isCourseCatalog && "h-[100dvh] overflow-hidden md:h-auto md:overflow-visible")}>
      {!isLessonView && (
        <div className="md:hidden flex items-center justify-between p-4 bg-white/80 backdrop-blur-md border-b border-border sticky top-0 z-40">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-primary to-secondary flex items-center justify-center">
              <Sparkles className="w-4 h-4 text-white" />
            </div>
            <span className="min-w-0 break-words font-display font-bold text-lg leading-tight">AI大學|AI University</span>
          </div>
          <button
            type="button"
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            className="p-2 text-foreground/70 hover:bg-muted rounded-lg transition-colors"
            aria-label={isMobileMenuOpen ? "關閉主選單" : "開啟主選單"}
            aria-expanded={isMobileMenuOpen}
          >
            {isMobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      )}

      <AnimatePresence>
        {!isLessonView && isMobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="md:hidden fixed inset-0 top-[73px] bg-white z-30 flex flex-col"
          >
            <SidebarContent />
          </motion.div>
        )}
      </AnimatePresence>

      <div
        className={cn(
          "hidden md:flex shrink-0 flex-col bg-white border-r border-border/60 shadow-xl shadow-black/5 z-10 transition-[width] duration-200",
          isDesktopSidebarCollapsed ? "w-16" : "w-72",
        )}
      >
        {isDesktopSidebarCollapsed ? (
          <CollapsedSidebarContent />
        ) : (
          <>
            <div className="flex justify-end px-3 pt-3">
              <button
                type="button"
                onClick={() => setIsDesktopSidebarCollapsed(true)}
                className="rounded-lg p-2 text-muted-foreground transition-colors hover:bg-primary/10 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                aria-label="收合主選單"
                title="收合主選單"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
            </div>
            <SidebarContent />
          </>
        )}
      </div>

      <div className={cn("flex-1 flex flex-col overflow-auto", isCourseCatalog && "min-h-0")}>
        <UnreadAnnouncementsBanner />
        <main className={cn(
          "flex-1", 
          isLessonView ? "p-4 sm:p-6 lg:p-8" : isCourseCatalog ? "p-0 md:p-6 lg:p-10" : "p-4 sm:p-6 lg:p-10",
          "max-md:pb-[calc(60px+env(safe-area-inset-bottom)+1rem)]",
          !isLessonView && "md:pb-4"
        )}>
          <div className={cn("mx-auto", isLessonView ? "max-w-[1600px]" : "max-w-5xl")}>
            {(user.role === "admin" || user.role === "sub_admin") && (location.startsWith("/admin/") || findAdminChild(location)) && (
              <AdminSectionNav role={user.role} />
            )}
            {children}
          </div>
        </main>
      </div>
      
      <MobileBottomTabs free={isStudentRole && coursesLoaded && !hasAnyCourse} />
    </div>
  );
}

function NavGroupSection({
  group,
  location,
  startOpen = false,
  onNavigate,
}: {
  group: NavGroup;
  location: string;
  /** Students have a short menu, so its groups start open; the long admin menu stays folded. */
  startOpen?: boolean;
  onNavigate: () => void;
}) {
  const hasActive = group.items.some((item) => itemActive(item, location));
  const [isOpen, setIsOpen] = React.useState(hasActive || startOpen);

  return (
    <div className="mb-1">
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        aria-expanded={isOpen}
        className="flex items-center justify-between w-full px-3 py-2 text-xs font-semibold text-muted-foreground/70 uppercase tracking-wider hover:text-muted-foreground transition-colors"
      >
        <span>{group.emoji ? `${group.emoji} ` : ""}{group.title}</span>
        <ChevronDown
          className={cn(
            "w-3.5 h-3.5 transition-transform duration-200",
            isOpen ? "rotate-0" : "-rotate-90"
          )}
        />
      </button>
      <AnimatePresence initial={false}>
        {isOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="space-y-1 pb-2">
              {group.items.map((item) => {
                const isActive = itemActive(item, location);
                if (item.external) {
                  return (
                    <a
                      key={item.href}
                      href={item.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-3 px-4 py-2.5 rounded-xl font-medium transition-all duration-200 group cursor-pointer text-sm text-green-700 hover:bg-green-50"
                      onClick={onNavigate}
                    >
                      <item.icon className="w-4 h-4 transition-transform duration-200 group-hover:scale-110" />
                      {item.label}
                    </a>
                  );
                }
                return (
                  <Link key={item.href} href={item.href} aria-current={isActive ? "page" : undefined} data-testid={item.sectionId ? `sidebar-admin-${item.sectionId}` : undefined}>
                    <span
                      className={cn(
                        "flex items-center gap-3 px-4 py-2.5 rounded-xl font-medium transition-all duration-200 group cursor-pointer text-sm",
                        isActive
                          ? "bg-primary text-primary-foreground shadow-md shadow-primary/20"
                          : "text-muted-foreground hover:bg-primary/10 hover:text-primary"
                      )}
                      onClick={onNavigate}
                    >
                      <item.icon className={cn("w-4 h-4 transition-transform duration-200", !isActive && "group-hover:scale-110")} />
                      {item.label}
                    </span>
                  </Link>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
