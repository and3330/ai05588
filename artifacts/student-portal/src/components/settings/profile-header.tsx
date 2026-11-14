import React from "react";
import { Coins, BookOpen, BookCheck } from "lucide-react";
import { cn } from "@/lib/utils";
import { useMembership } from "@/hooks/use-membership";

interface ProfileHeaderProps {
  user: any;
  coursesCount: number;
  completedCoursesCount: number;
}

export function ProfileHeader({ user, coursesCount, completedCoursesCount }: ProfileHeaderProps) {
  const initial = user?.name ? user.name.charAt(0).toUpperCase() : "U";
  const { isFree } = useMembership();
  
  return (
    <div className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-violet-600 to-blue-600 text-white p-6 sm:p-8 shadow-xl shadow-blue-900/10 mb-8">
      {/* Decorative background elements */}
      <div className="absolute top-0 right-0 -mt-16 -mr-16 w-64 h-64 bg-white/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-0 left-0 -mb-16 -ml-16 w-48 h-48 bg-white/10 rounded-full blur-3xl pointer-events-none" />
      
      <div className="relative z-10">
        <div className="flex items-center gap-5 mb-8">
          <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-white/20 backdrop-blur-md border border-white/30 flex items-center justify-center text-2xl sm:text-3xl font-display font-bold shadow-inner shrink-0">
            {initial}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-3 mb-1.5 flex-wrap">
              <h1 className="text-xl sm:text-2xl font-bold font-display truncate">
                {user?.name || "學員"}
              </h1>
              <span className="px-2.5 py-0.5 rounded-full bg-white/20 backdrop-blur-sm text-xs font-semibold whitespace-nowrap border border-white/20">
                {user?.role === "admin" ? "管理員" : user?.courseTier === "starter" ? "體驗會員" : isFree ? "免費會員" : "正式會員"}
              </span>
            </div>
            <p className="text-white/80 text-sm truncate font-mono">
              ID: {user?.id || "---"}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-4 sm:gap-6 bg-black/10 backdrop-blur-md rounded-2xl p-4 sm:p-5 border border-white/10">
          <div className="flex flex-col items-center justify-center gap-1 text-center">
            <span className="text-2xl font-bold font-display">{coursesCount}</span>
            <span className="text-xs sm:text-sm text-white/80 flex items-center gap-1.5">
              <BookOpen className="w-3.5 h-3.5" />
              課程
            </span>
          </div>
          <div className="flex flex-col items-center justify-center gap-1 text-center border-x border-white/10">
            <span className="text-2xl font-bold font-display">{completedCoursesCount}</span>
            <span className="text-xs sm:text-sm text-white/80 flex items-center gap-1.5">
              <BookCheck className="w-3.5 h-3.5" />
              已完課
            </span>
          </div>
          <div className="flex flex-col items-center justify-center gap-1 text-center">
            <span className="text-2xl font-bold font-display">{user?.credits ?? 0}</span>
            <span className="text-xs sm:text-sm text-white/80 flex items-center gap-1.5">
              <Coins className="w-3.5 h-3.5" />
              積分
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
