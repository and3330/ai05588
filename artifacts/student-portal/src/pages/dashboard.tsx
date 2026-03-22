import React from "react";
import { motion } from "framer-motion";
import { PlayCircle, Clock, ArrowRight, Lock } from "lucide-react";
import { BeautifulButton } from "@/components/ui/beautiful-button";
import { useGetMe } from "@workspace/api-client-react";

// Mock data for courses
const COURSES = [
  {
    id: 1,
    lesson: "第一堂",
    title: "AI 工具總覽與底層邏輯",
    description: "了解 ChatGPT, Claude 等主流工具的運作原理，並學會如何下達精準的 Prompt 指令。",
    duration: "45 分鐘",
    unlocked: true,
  },
  {
    id: 2,
    lesson: "第二堂",
    title: "一人公司自動化工作流程",
    description: "結合 Zapier/Make 與 AI，打造自動回覆、資料整理的 24 小時無人值守系統。",
    duration: "60 分鐘",
    unlocked: true,
  },
  {
    id: 3,
    lesson: "第三堂",
    title: "AI 內容創作矩陣",
    description: "不露臉也能經營個人品牌！自動生成圖文、短影音腳本，實現流量變現。",
    duration: "55 分鐘",
    unlocked: false,
  },
  {
    id: 4,
    lesson: "第四堂",
    title: "打造自動賺錢機器",
    description: "將前面所學模組化，實際部署一個能為你帶來被動收入的微型 AI 產品。",
    duration: "75 分鐘",
    unlocked: false,
  }
];

const containerVariants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: 0.1
    }
  }
};

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  show: { opacity: 1, y: 0, transition: { type: "spring" as const, stiffness: 300, damping: 24 } }
};

export default function Dashboard() {
  const { data: user } = useGetMe();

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
            準備好開始今天的學習了嗎，<span className="text-gradient">{user?.name}</span>？
          </h1>
          <p className="mt-4 text-lg text-muted-foreground max-w-2xl">
            「AI一人公司｜打造你的自動賺錢系統」課程已為您準備就緒。依照順序完成課程，建立屬於你的收入機器。
          </p>
        </div>
      </motion.div>

      <div>
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-2xl font-display font-bold">課程總覽</h2>
          <span className="px-4 py-1.5 rounded-full bg-primary/10 text-primary font-medium text-sm">
            完成度 0%
          </span>
        </div>

        <motion.div 
          variants={containerVariants}
          initial="hidden"
          animate="show"
          className="grid grid-cols-1 md:grid-cols-2 gap-6"
        >
          {COURSES.map((course) => (
            <motion.div key={course.id} variants={itemVariants}>
              <div className="group h-full bg-card rounded-[1.5rem] p-6 shadow-lg shadow-black/[0.03] border border-border/50 hover:shadow-xl hover:border-primary/20 hover:-translate-y-1 transition-all duration-300 relative overflow-hidden flex flex-col">
                
                {/* Status Indicator */}
                <div className="absolute top-6 right-6">
                  {course.unlocked ? (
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
                  <span className="inline-block px-3 py-1 bg-secondary/10 text-secondary text-xs font-bold rounded-lg mb-3">
                    {course.lesson}
                  </span>
                  <h3 className="text-xl font-bold font-display text-foreground pr-10">
                    {course.title}
                  </h3>
                </div>
                
                <p className="text-muted-foreground text-sm flex-1 leading-relaxed">
                  {course.description}
                </p>

                <div className="mt-6 pt-6 border-t border-border/50 flex items-center justify-between">
                  <div className="flex items-center text-sm text-muted-foreground font-medium">
                    <Clock className="w-4 h-4 mr-1.5 opacity-70" />
                    {course.duration}
                  </div>
                  
                  {course.unlocked ? (
                    <button className="text-primary font-bold text-sm flex items-center group/btn hover:text-secondary transition-colors disabled:opacity-50">
                      開始學習
                      <ArrowRight className="w-4 h-4 ml-1 transform group-hover/btn:translate-x-1 transition-transform" />
                    </button>
                  ) : (
                    <span className="text-sm font-medium text-muted-foreground">
                      尚未解鎖
                    </span>
                  )}
                </div>
              </div>
            </motion.div>
          ))}
        </motion.div>
      </div>
    </div>
  );
}
