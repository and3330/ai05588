import React from "react";
import { useQuery } from "@tanstack/react-query";
import { useGetMe } from "@workspace/api-client-react";
import { 
  BookOpen, Wand2, FileDown, 
  Gift, History, Coins, MessageCircle, HelpCircle, CalendarCheck, Settings as SettingsIcon,
  Loader2, AlertCircle, Megaphone, Users, ALargeSmall
} from "lucide-react";
import { ProfileHeader } from "../components/settings/profile-header";
import { LearningStats } from "../components/settings/learning-stats";
import { MenuGroups, MenuGroup } from "../components/settings/menu-groups";
import { AccountSettings } from "../components/settings/account-settings";
import { CommunityDialog } from "../components/community-dialog";
import { useLocation } from "wouter";
import { useMembership } from "@/hooks/use-membership";
import { usePortalView } from "@/hooks/use-portal-view";

// Fetch courses
function useCourses() {
  return useQuery({
    queryKey: ["my-courses-stats"],
    queryFn: async () => {
      const res = await fetch("/api/courses", { credentials: "include" });
      if (!res.ok) throw new Error("Failed to load courses");
      return res.json() as Promise<{
        id: string;
        slug: string;
        title: string;
        enrolled: boolean;
        totalLessons: number;
        completedLessons: number;
        accessLevel?: {
          id: number | null;
          code: string;
          title: string;
        } | null;
        accessibleLessons?: number | null;
      }[]>;
    }
  });
}

// Fetch referral summary
function useReferralMy() {
  return useQuery({
    queryKey: ["my-referral-summary"],
    queryFn: async () => {
      try {
        const res = await fetch("/api/referral/my", { credentials: "include" });
        if (!res.ok) {
          return null; // Don't throw to avoid breaking UI if referral is disabled or user has none
        }
        return res.json() as Promise<{
          balance: number;
          unpaidBonus: number;
          totalCommission: number;
          directFriends: number;
        }>;
      } catch (err) {
        return null;
      }
    },
    retry: false
  });
}

export default function Settings() {
  const { data: user, isLoading: userLoading } = useGetMe();
  const { isFree } = useMembership();
  const { view: portalView, update: updatePortalView } = usePortalView();
  const { data: courses = [], isLoading: coursesLoading, isError: coursesError, refetch: refetchCourses } = useCourses();
  const { data: referral } = useReferralMy();
  const [view, setView] = React.useState<"main" | "account">("main");
  const [communityOpen, setCommunityOpen] = React.useState(false);

  // If in account settings view
  if (view === "account") {
    return <AccountSettings onBack={() => setView("main")} />;
  }

  if (userLoading || coursesLoading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
        <Loader2 className="w-8 h-8 animate-spin mb-4 text-primary" />
        <p className="animate-pulse">載入中...</p>
      </div>
    );
  }

  if (coursesError) {
    return (
      <div className="bg-red-50 text-red-600 p-6 rounded-3xl flex flex-col items-center justify-center text-center">
        <AlertCircle className="w-10 h-10 mb-4" />
        <p className="font-medium mb-4">無法載入您的學習資料，請稍後再試。</p>
        <button 
          onClick={() => refetchCourses()}
          className="px-4 py-2 bg-red-100 hover:bg-red-200 rounded-xl transition-colors font-medium text-red-700"
        >
          重新嘗試
        </button>
      </div>
    );
  }

  const activeCourses = courses.filter(c => c.enrolled);
  const completedCoursesCount = activeCourses.filter((course) => {
    const availableLessons = typeof course.accessibleLessons === "number"
      ? course.accessibleLessons
      : course.totalLessons;
    const completedLessons = course.accessLevel
      ? Math.min(course.completedLessons, availableLessons)
      : course.completedLessons;
    return availableLessons > 0 && completedLessons >= availableLessons;
  }).length;

  const menuGroups: MenuGroup[] = [
    {
      title: "學習中心",
      items: [
        { icon: BookOpen, label: "我的課程", href: "/my-courses", iconColor: "text-blue-500", iconBg: "bg-blue-500/10", value: `${activeCourses.length}` },
        { icon: Megaphone, label: "公告與知識文章", href: "/announcements", iconColor: "text-orange-500", iconBg: "bg-orange-500/10" },
        { icon: Wand2, label: "AI 課程工具", href: "/tools", iconColor: "text-violet-500", iconBg: "bg-violet-500/10" },
        ...(isFree ? [] : [{ icon: FileDown, label: "資源下載", href: "/downloads", iconColor: "text-emerald-500", iconBg: "bg-emerald-500/10" }]),
      ]
    },
    {
      title: "推薦與積分",
      items: [
        { 
          icon: Gift, 
          label: "推薦分潤", 
          href: "/referral", 
          iconColor: "text-rose-500", 
          iconBg: "bg-rose-500/10",
          value: referral ? `NT$ ${referral.balance.toLocaleString()}` : undefined
        },
        { icon: History, label: "積分紀錄", href: "/credit-history", iconColor: "text-amber-500", iconBg: "bg-amber-500/10" },
        { icon: Coins, label: "積分充值", href: "/topup", iconColor: "text-amber-500", iconBg: "bg-amber-500/10" },
      ]
    },
    {
      title: "其他與支援",
      items: [
        ...(portalView ? [{ icon: ALargeSmall, label: "換成大字簡易版", onClick: () => updatePortalView({ mode: "easy" }), iconColor: "text-violet-600", iconBg: "bg-violet-500/10" }] : []),
        { icon: Users, label: "社群討論區", href: "/forum", iconColor: "text-cyan-500", iconBg: "bg-cyan-500/10" },
        { icon: MessageCircle, label: "社群 & 聯繫", onClick: () => setCommunityOpen(true), iconColor: "text-sky-500", iconBg: "bg-sky-500/10" },
        { icon: HelpCircle, label: "常見問答", href: "/faq", iconColor: "text-indigo-500", iconBg: "bg-indigo-500/10" },
        { icon: CalendarCheck, label: "一對一預約", href: "/consultation", iconColor: "text-pink-500", iconBg: "bg-pink-500/10" },
        { icon: SettingsIcon, label: "帳號設定", onClick: () => setView("account"), iconColor: "text-slate-500", iconBg: "bg-slate-500/10" },
      ]
    }
  ];

  return (
    <div className="max-w-2xl mx-auto pb-20 md:pb-0">
      <ProfileHeader 
        user={user} 
        coursesCount={activeCourses.length} 
        completedCoursesCount={completedCoursesCount} 
      />
      
      <LearningStats courses={courses} />

      <MenuGroups groups={menuGroups} />

      <CommunityDialog 
        open={communityOpen} 
        onOpenChange={setCommunityOpen} 
      />
    </div>
  );
}
