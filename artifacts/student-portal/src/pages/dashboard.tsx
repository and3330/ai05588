import React from "react";
import { Link } from "wouter";
import { motion, AnimatePresence } from "framer-motion";
import { PlayCircle, Clock, ArrowRight, Lock, BookOpen, Loader2, Coins, Sparkles, CheckCircle2, MessageCircle, Users, X, Smartphone } from "lucide-react";
import { useGetMe, useGetLessons } from "@workspace/api-client-react";

const containerVariants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.08 },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  show: {
    opacity: 1,
    y: 0,
    transition: { type: "spring" as const, stiffness: 300, damping: 24 },
  },
};

const COMMUNITY_DISMISSED_KEY = "nocoding_community_banner_dismissed";

function CommunityJoinBanner() {
  const [dismissed, setDismissed] = React.useState(() => {
    return localStorage.getItem(COMMUNITY_DISMISSED_KEY) === "true";
  });

  const handleDismiss = () => {
    localStorage.setItem(COMMUNITY_DISMISSED_KEY, "true");
    setDismissed(true);
  };

  if (dismissed) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -10 }}
        className="relative rounded-[1.5rem] overflow-hidden border border-violet-200/60 bg-gradient-to-br from-violet-50 via-white to-blue-50 shadow-lg shadow-violet-100/30"
      >
        <div className="absolute top-0 right-0 w-40 h-40 bg-gradient-to-bl from-violet-200/30 to-transparent rounded-full blur-2xl -mr-10 -mt-10 pointer-events-none" />
        <button
          onClick={handleDismiss}
          className="absolute top-4 right-4 z-20 p-1.5 rounded-full bg-white/80 hover:bg-white text-muted-foreground hover:text-foreground transition-colors shadow-sm"
        >
          <X className="w-4 h-4" />
        </button>
        <div className="relative z-10 p-6 sm:p-8">
          <div className="flex items-center gap-2 mb-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-500 to-blue-500 flex items-center justify-center shadow-md shadow-violet-200">
              <Users className="w-5 h-5 text-white" />
            </div>
            <div>
              <h3 className="text-lg font-display font-bold text-foreground">加入學員社群</h3>
              <p className="text-xs text-muted-foreground">與同學交流、獲取最新課程資訊</p>
            </div>
          </div>
          <p className="text-sm text-muted-foreground mb-5">
            歡迎加入我們的學員專屬社群！在這裡你可以與其他同學互動交流、分享學習心得，也能第一時間收到課程更新和活動通知。
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <a
              href="https://line.me/ti/g2/KLulAHwWZf5K35G9NQEpmumr2tdUvL47VcWbhw?utm_source=invitation&utm_medium=link_copy&utm_campaign=default"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-3 px-4 py-3 rounded-xl bg-[#06C755]/10 border border-[#06C755]/20 hover:bg-[#06C755]/15 hover:border-[#06C755]/40 transition-all group"
            >
              <div className="w-9 h-9 rounded-lg bg-[#06C755] flex items-center justify-center flex-shrink-0">
                <MessageCircle className="w-4.5 h-4.5 text-white" />
              </div>
              <div className="min-w-0">
                <p className="font-bold text-sm text-foreground group-hover:text-[#06C755] transition-colors">加入 LINE 社群</p>
                <p className="text-xs text-muted-foreground">台灣地區推薦</p>
              </div>
            </a>
            <a
              href="https://chat.whatsapp.com/Hpgyal1696G9mMUXuaBZRR"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-3 px-4 py-3 rounded-xl bg-[#25D366]/10 border border-[#25D366]/20 hover:bg-[#25D366]/15 hover:border-[#25D366]/40 transition-all group"
            >
              <div className="w-9 h-9 rounded-lg bg-[#25D366] flex items-center justify-center flex-shrink-0">
                <Smartphone className="w-4.5 h-4.5 text-white" />
              </div>
              <div className="min-w-0">
                <p className="font-bold text-sm text-foreground group-hover:text-[#25D366] transition-colors">加入 WhatsApp 社群</p>
                <p className="text-xs text-muted-foreground">海外地區推薦</p>
              </div>
            </a>
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}

export default function Dashboard() {
  const { data: user } = useGetMe();
  const { data: lessons, isLoading } = useGetLessons();

  const completedCount = lessons?.filter((l: any) => l.completed).length ?? 0;
  const unlockedCount = lessons?.filter((l: any) => l.unlocked).length ?? 0;
  const totalCount = lessons?.length ?? 12;
  const credits = user?.credits ?? 0;
  const isLowCredits = credits < 10;

  return (
    <div className="space-y-8">
      <CommunityJoinBanner />

      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="glass-panel p-8 sm:p-10 rounded-[2rem] relative overflow-hidden"
      >
        <div className="absolute top-0 right-0 w-64 h-64 bg-gradient-to-bl from-primary/20 to-secondary/20 rounded-full blur-3xl -mr-10 -mt-10 pointer-events-none" />

        <div className="relative z-10">
          <h1 className="text-3xl sm:text-4xl font-display font-bold text-foreground">
            準備好開始今天的學習了嗎，
            <span className="text-gradient">{user?.name}</span>？
          </h1>
          <p className="mt-4 text-lg text-muted-foreground max-w-2xl">
            「AI創業家｜用AI打造你的第一個賺錢系統」課程已為您準備就緒。依照順序完成課程，建立屬於你的收入機器。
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
        {isLowCredits && (
          <Link href="/topup">
            <button className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-primary to-accent text-white font-bold shadow-lg shadow-primary/25 hover:shadow-xl hover:shadow-primary/40 transition-all hover:-translate-y-0.5 text-sm whitespace-nowrap">
              <Sparkles className="w-4 h-4" />
              立即充值
            </button>
          </Link>
        )}
        {!isLowCredits && (
          <Link href="/topup">
            <button className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-border hover:border-primary/30 text-foreground font-medium transition-all hover:-translate-y-0.5 text-sm whitespace-nowrap">
              <Coins className="w-4 h-4" />
              充值積分
            </button>
          </Link>
        )}
      </motion.div>

      <div>
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-2xl font-display font-bold flex items-center gap-2">
            <BookOpen className="w-6 h-6 text-primary" />
            課程總覽
          </h2>
          <span className="px-4 py-1.5 rounded-full bg-primary/10 text-primary font-medium text-sm">
            已完成 {completedCount}/{totalCount} 堂
          </span>
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="w-8 h-8 text-primary animate-spin" />
          </div>
        ) : (
          <motion.div
            variants={containerVariants}
            initial="hidden"
            animate="show"
            className="grid grid-cols-1 md:grid-cols-2 gap-6"
          >
            {lessons?.map((lesson, idx) => {
              const prevLesson = idx > 0 ? lessons[idx - 1] : null;
              const prevRequiresAssignment = prevLesson?.requireAssignment ?? false;
              const tierLocked = (lesson as { tierLocked?: boolean }).tierLocked === true;
              return (
                <motion.div key={lesson.id} variants={itemVariants}>
                  {tierLocked ? (
                    <Link href="/upgrade">
                      <LessonCard
                        lesson={lesson}
                        prevRequiresAssignment={prevRequiresAssignment}
                        tierLocked
                      />
                    </Link>
                  ) : lesson.unlocked ? (
                    <Link href={`/lessons/${lesson.slug}`}>
                      <LessonCard lesson={lesson} prevRequiresAssignment={prevRequiresAssignment} />
                    </Link>
                  ) : (
                    <LessonCard lesson={lesson} prevRequiresAssignment={prevRequiresAssignment} />
                  )}
                </motion.div>
              );
            })}
          </motion.div>
        )}
      </div>
    </div>
  );
}

function LessonCard({
  lesson,
  prevRequiresAssignment,
  tierLocked = false,
}: {
  lesson: {
    lessonNumber: number;
    title: string;
    summary: string;
    duration: string;
    unlocked: boolean;
    completed: boolean;
    submitted?: boolean;
    requireAssignment?: boolean;
  };
  prevRequiresAssignment: boolean;
  tierLocked?: boolean;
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
          lesson.completed
            ? "bg-green-500/10 text-green-600"
            : "bg-secondary/10 text-secondary"
        }`}>
          第 {lesson.lessonNumber} 堂
        </span>
        <h3 className="text-xl font-bold font-display text-foreground pr-10">
          {lesson.title}
        </h3>
      </div>

      <p className="text-muted-foreground text-sm flex-1 leading-relaxed">
        {lesson.summary}
      </p>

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
        ) : tierLocked ? (
          <span className="text-sm font-bold text-amber-600 flex items-center">
            Upgrade to Full
            <ArrowRight className="w-4 h-4 ml-1" />
          </span>
        ) : (
          <span className="text-sm font-medium text-muted-foreground">
            {(lesson as { releaseDate?: string }).releaseDate && new Date((lesson as { releaseDate?: string }).releaseDate!) > new Date()
              ? `${new Date((lesson as { releaseDate?: string }).releaseDate!).toLocaleDateString("zh-TW", { month: "numeric", day: "numeric" })} 開放`
              : prevRequiresAssignment ? "完成上一堂課並提交作業" : "完成上一堂課解鎖"}
          </span>
        )}
      </div>
    </div>
  );
}
