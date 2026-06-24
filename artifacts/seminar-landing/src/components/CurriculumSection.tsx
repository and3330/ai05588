import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  Lightbulb, Target, Heart,
  FileText, Cpu, Globe, Users, CreditCard,
  Search, BarChart3, Megaphone, ShieldCheck,
  MessageSquare, Bot, Video, Share2, RefreshCw,
  AlertTriangle, CalendarDays, Check, Flame, Trophy,
  ShoppingCart, TrendingUp, ArrowRight,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useTrackView } from "../lib/useTrackView";
import { tracking } from "../lib/tracking";

interface Lesson {
  num: number;
  icon: LucideIcon;
  title: string;
  desc: string;
  result: string;
  hot?: boolean;
}

interface Phase {
  label: string;
  badge: string;
  color: string;
  dotColor: string;
  warning?: string;
  milestone?: string;
  lessons: Lesson[];
}

const phases: Phase[] = [
  {
    label: "第一階段｜覺醒與定位",
    badge: "第 1－3 單元",
    color: "from-violet-500 to-purple-500",
    dotColor: "bg-violet-500",
    milestone: "里程碑：找到你的定位與第一個收入模型",
    lessons: [
      { num: 1, icon: Lightbulb, title: "AI 時代淘汰誰？AI 創業家系統", desc: "AI衝擊 · 三種槓桿 · AI系統思維 · 五大AI工具介紹", result: "你的創業藍圖" },
      { num: 2, icon: Target, title: "商業模式設計｜AI 打造你的第一個收入模型", desc: "收入模型 · 變現公式 · 教學型／販售型／服務型 · 商業模式設計", result: "你的第一個收入模型" },
      { num: 3, icon: Heart, title: "打造你的人生故事｜感動別人之前，先說清楚你是誰", desc: "感動公式 · 六個自我介紹元素 · AI整理故事 · 官網靈魂素材", result: "完整自我介紹故事稿" },
    ],
  },
  {
    label: "第二階段｜動手建站",
    badge: "第 4－8 單元",
    color: "from-blue-500 to-cyan-500",
    dotColor: "bg-blue-500",
    milestone: "里程碑：可以收錢的完整官網上線",
    lessons: [
      { num: 4, icon: FileText, title: "正式落地官方網站｜先為你的商業模式做出第一步", desc: "官網架構 · 首頁標題 · 關於我 · 服務介紹 · 行動呼籲", result: "你的第一個官方網站" },
      { num: 5, icon: Cpu, title: "Replit 的基礎架構邏輯課程｜為系統增加能量", desc: "認識介面 · 架構邏輯 · AI 指令實操 · 系統化建站思維", result: "掌握建站核心邏輯" },
      { num: 6, icon: Globe, title: "正式落地你的網站｜與你的客人開始第一次接觸", desc: "Landing Page · 商品頁 · 課程頁 · 關於我頁面完整建置", result: "完整上線的官方網站" },
      { num: 7, icon: CreditCard, title: "金流串接，開始收錢", desc: "信用卡 / LINE Pay / Stripe · 註冊→付款→成為會員完整流程", result: "可以收錢的網站", hot: true },
      { num: 8, icon: Users, title: "會員系統，自動化流程", desc: "會員等級設計 · 自動開通權限 · 點數回饋 · 自動化營運流程", result: "自動化會員系統" },
    ],
  },
  {
    label: "第三階段｜流量與成交",
    badge: "第 9－12 單元",
    color: "from-emerald-500 to-teal-500",
    dotColor: "bg-emerald-500",
    warning: "卡點：有流量但不成交？第 12 單元解決",
    milestone: "里程碑：流量進來，訂單自動成交",
    lessons: [
      { num: 9, icon: Search, title: "SEO 流量系統｜免費客戶入口", desc: "收錄邏輯 · 關鍵字佈局 · AI文章批量生產 · 長期免費流量", result: "免費客戶入口" },
      { num: 10, icon: BarChart3, title: "GTM 數據追蹤｜客戶行為分析", desc: "點擊／註冊／成交追蹤 · 找出轉換斷點 · 數據化決策", result: "數據化營運能力" },
      { num: 11, icon: Megaphone, title: "META 廣告實戰｜精準流量獲取", desc: "冷流量／熱流量／再行銷架構 · AI輔助廣告文案", result: "可放大的付費流量", hot: true },
      { num: 12, icon: ShieldCheck, title: "成交心理學｜流量轉換訂單", desc: "銷售頁優化 · 信任建立機制 · 成交話術 · 訂單轉換", result: "提升整體轉換率" },
    ],
  },
  {
    label: "第四階段｜自動化與閉環",
    badge: "第 13－17 單元",
    color: "from-orange-500 to-amber-500",
    dotColor: "bg-orange-500",
    milestone: "里程碑：完整商業閉環，系統自動運轉",
    lessons: [
      { num: 13, icon: MessageSquare, title: "自動化成交系統｜LINE + ManyChat", desc: "LINE官方帳號 · ManyChat基礎設定 · 自動回覆與成交流程", result: "24小時自動成交" },
      { num: 14, icon: Bot, title: "ManyChat AI 進階｜打造你的專屬 AI 助理", desc: "文字聊天API · 生成圖片API · 大語言系統建立知識庫", result: "會說話、會生圖、會賣東西的AI助理" },
      { num: 15, icon: Video, title: "用 AI + 剪映製作你的第一支影片", desc: "故事→腳本→AI生圖→剪映剪輯→字幕配樂→發佈短影音", result: "第一支可帶流量的短影音" },
      { num: 16, icon: Share2, title: "內容複利系統｜一份內容十個平台", desc: "AI批量產出 · 多平台分發 · 長效流量滾雪球", result: "持續曝光不費力" },
      { num: 17, icon: RefreshCw, title: "AI 創業閉環｜打造你的自動賺錢機器", desc: "流量→成交→回購→放大 · 長期營運與擴張策略", result: "完整商業閉環", hot: true },
    ],
  },
];

const loop: { icon: LucideIcon; title: string; desc: string }[] = [
  { icon: Users, title: "流量", desc: "吸引精準客戶" },
  { icon: ShoppingCart, title: "成交", desc: "完成首次購買" },
  { icon: RefreshCw, title: "回購", desc: "建立信任與忠誠" },
  { icon: TrendingUp, title: "放大", desc: "擴大營收規模" },
  { icon: Bot, title: "自動運作", desc: "系統 24 小時運轉" },
];

function formatDate(iso: string): string {
  const d = new Date(iso);
  const m = d.getMonth() + 1;
  const day = d.getDate();
  return `${m}/${day} 開放`;
}

export function CurriculumSection() {
  const [dates, setDates] = useState<Record<number, string | null>>({});
  const trackRef = useTrackView(() => tracking.viewCurriculum());

  useEffect(() => {
    fetch("/api/public/lesson-dates")
      .then((r) => (r.ok ? r.json() : {}))
      .then((data) => setDates(data))
      .catch(() => {});
  }, []);

  return (
    <section ref={trackRef} className="py-24 bg-muted/30 relative overflow-hidden border-y border-border/50">
      <div className="absolute top-0 left-0 w-[500px] h-[500px] bg-primary/10 rounded-full blur-[150px] pointer-events-none" />
      <div className="absolute bottom-0 right-0 w-[400px] h-[400px] bg-accent/10 rounded-full blur-[120px] pointer-events-none" />

      <div className="container mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-100px" }}
          className="text-center mb-14"
        >
          <h2 className="text-3xl md:text-5xl font-bold text-foreground mb-6">
            17 堂課，打造你的<span className="text-primary">自動賺錢系統</span>
          </h2>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            17 單元 · 4 大階段 · 從覺醒到自動賺錢，帶你完成「AI 創業家」的完整佈局。
          </p>
          <div className="w-24 h-1.5 bg-gradient-to-r from-primary to-accent mx-auto rounded-full mt-8" />
        </motion.div>

        <div className="max-w-5xl mx-auto space-y-14">
          {phases.map((phase, pi) => (
            <motion.div
              key={phase.label}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-60px" }}
              transition={{ duration: 0.5 }}
            >
              {/* phase header */}
              <div className="flex flex-wrap items-center gap-3 mb-6">
                <span className={`inline-flex items-center justify-center w-9 h-9 rounded-xl bg-gradient-to-br ${phase.color} text-white text-base font-black shadow-lg`}>
                  {pi + 1}
                </span>
                <h3 className="text-xl sm:text-2xl font-bold text-foreground">{phase.label}</h3>
                <span className="inline-flex items-center rounded-full border border-border bg-card px-3 py-1 text-xs sm:text-sm font-bold text-muted-foreground">
                  {phase.badge}
                </span>
              </div>

              {/* lessons */}
              <div className="grid gap-4 sm:grid-cols-2">
                {phase.lessons.map((lesson) => {
                  const date = dates[lesson.num];
                  return (
                    <div
                      key={lesson.num}
                      className="flex gap-4 rounded-2xl border border-border bg-card p-5 shadow-lg shadow-primary/5 transition-colors hover:border-primary/40"
                    >
                      <div className="shrink-0">
                        <div className={`flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br ${phase.color} shadow-lg`}>
                          <lesson.icon className="h-6 w-6 text-white" />
                        </div>
                        <div className="mt-2 text-center text-xs font-black text-muted-foreground">
                          {String(lesson.num).padStart(2, "0")}
                        </div>
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-start gap-2">
                          <h4 className="flex-1 font-bold text-foreground leading-snug">{lesson.title}</h4>
                          {lesson.hot && (
                            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-red-500/10 px-2 py-0.5 text-[11px] font-bold text-red-500">
                              <Flame className="h-3 w-3" />
                              熱門
                            </span>
                          )}
                        </div>
                        <p className="mt-1.5 text-sm text-muted-foreground leading-relaxed">{lesson.desc}</p>
                        <div className="mt-3 flex flex-wrap items-center gap-2">
                          <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-bold text-primary">
                            <Check className="h-3.5 w-3.5" />
                            {lesson.result}
                          </span>
                          {date && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-accent/10 px-2.5 py-1 text-xs font-bold text-accent">
                              <CalendarDays className="h-3.5 w-3.5" />
                              {formatDate(date)}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* warning / milestone callouts */}
              {(phase.warning || phase.milestone) && (
                <div className="mt-4 space-y-2.5">
                  {phase.warning && (
                    <div className="flex items-center gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/5 px-4 py-3 text-sm font-bold text-amber-600">
                      <AlertTriangle className="h-4 w-4 shrink-0" />
                      {phase.warning}
                    </div>
                  )}
                  {phase.milestone && (
                    <div className="flex items-center gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/5 px-4 py-3 text-sm font-bold text-emerald-600">
                      <Trophy className="h-4 w-4 shrink-0" />
                      {phase.milestone}
                    </div>
                  )}
                </div>
              )}
            </motion.div>
          ))}
        </div>

        {/* closed-loop flow */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-50px" }}
          transition={{ duration: 0.6 }}
          className="max-w-5xl mx-auto mt-16 rounded-3xl border border-border bg-card p-6 sm:p-8 shadow-xl shadow-primary/5"
        >
          <h3 className="text-center text-xl sm:text-2xl font-bold text-foreground mb-8">
            完整 <span className="text-primary">AI 創業商業閉環</span>
          </h3>
          <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:justify-center">
            {loop.map((step, i) => (
              <div key={step.title} className="flex flex-col items-center gap-3 sm:flex-row">
                <div className="flex flex-col items-center text-center w-full sm:w-28">
                  <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-primary to-accent shadow-lg shadow-primary/20">
                    <step.icon className="h-7 w-7 text-white" />
                  </div>
                  <p className="mt-2.5 font-bold text-foreground">{step.title}</p>
                  <p className="text-xs text-muted-foreground leading-snug">{step.desc}</p>
                </div>
                {i < loop.length - 1 && (
                  <ArrowRight className="h-5 w-5 shrink-0 rotate-90 text-primary/50 sm:rotate-0" />
                )}
              </div>
            ))}
          </div>
        </motion.div>
      </div>
    </section>
  );
}
