import { motion } from "framer-motion";
import { Lightbulb, Target, DollarSign, Cpu, Globe, Users, CreditCard, Search, BarChart3, Megaphone, MessageSquare, RefreshCw } from "lucide-react";

const phases = [
  {
    label: "第一階段：思維啟蒙",
    color: "from-violet-500 to-purple-500",
    tagColor: "bg-violet-500/10 text-violet-400 border-violet-500/20",
    lessons: [
      { num: 1, icon: Lightbulb, title: "AI 時代創業邏輯", desc: "看懂 AI 紅利與一人公司模式", result: "找到你的 AI 創業方向" },
      { num: 2, icon: Target, title: "AI 職能評估", desc: "分析你的能力，選擇最適合的變現賽道", result: "你的「個人變現定位」" },
      { num: 3, icon: DollarSign, title: "商業模式設計", desc: "會員制 / 點數 / 訂閱，開始收第一筆錢", result: "你的「賺錢架構」" },
    ],
  },
  {
    label: "第二階段：系統打造",
    color: "from-blue-500 to-cyan-500",
    tagColor: "bg-blue-500/10 text-blue-400 border-blue-500/20",
    lessons: [
      { num: 4, icon: Cpu, title: "No Coding + AI 操作心法", desc: "不用寫程式，用 AI 下指令開發系統", result: "掌握 AI 建系統能力" },
      { num: 5, icon: Globe, title: "AI 快速建站實戰", desc: "Landing Page、商品頁、課程頁快速生成", result: "一個可用網站" },
      { num: 6, icon: Users, title: "會員與點數系統", desc: "會員等級 + 點數回饋機制", result: "可持續收入模型" },
      { num: 7, icon: CreditCard, title: "自動收錢系統", desc: "金流串接：信用卡 / LINE Pay / Stripe", result: "可以收錢的網站", hot: true },
    ],
  },
  {
    label: "第三階段：流量與成交",
    color: "from-emerald-500 to-teal-500",
    tagColor: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
    lessons: [
      { num: 8, icon: Search, title: "SEO 流量系統", desc: "讓 Google 幫你帶來免費客戶", result: "長期流量入口" },
      { num: 9, icon: BarChart3, title: "數據追蹤系統", desc: "用 GTM 掌握客戶行為與轉換", result: "數據化營運能力" },
      { num: 10, icon: Megaphone, title: "META 廣告實戰", desc: "冷 / 熱 / 再行銷廣告架構", result: "可放大的流量來源" },
    ],
  },
  {
    label: "第四階段：自動化與閉環",
    color: "from-orange-500 to-amber-500",
    tagColor: "bg-orange-500/10 text-orange-400 border-orange-500/20",
    lessons: [
      { num: 11, icon: MessageSquare, title: "自動化成交系統", desc: "LINE / AI 客服自動回覆與成交", result: "自動成交系統" },
      { num: 12, icon: RefreshCw, title: "AI 創業閉環", desc: "流量 → 收錢 → 回流 → 放大", result: "完整商業閉環", hot: true },
    ],
  },
];

export function CurriculumSection() {
  return (
    <section className="py-24 bg-muted/30 relative overflow-hidden border-y border-border/50">
      <div className="absolute top-0 left-0 w-[500px] h-[500px] bg-primary/10 rounded-full blur-[150px] pointer-events-none" />
      <div className="absolute bottom-0 right-0 w-[400px] h-[400px] bg-accent/10 rounded-full blur-[120px] pointer-events-none" />

      <div className="container mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-100px" }}
          className="text-center mb-16"
        >
          <h2 className="text-3xl md:text-5xl font-bold text-foreground mb-6">
            12 堂課完整<span className="text-primary">課程大綱</span>
          </h2>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            從零到一，四大階段帶你打造完整的 AI 自動化賺錢系統。
          </p>
          <div className="w-24 h-1.5 bg-gradient-to-r from-primary to-accent mx-auto rounded-full mt-8" />
        </motion.div>

        <div className="max-w-5xl mx-auto space-y-10">
          {phases.map((phase, pi) => (
            <motion.div
              key={pi}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-50px" }}
              transition={{ duration: 0.5 }}
            >
              <div className="flex items-center gap-3 mb-5">
                <div className={`h-8 w-1.5 rounded-full bg-gradient-to-b ${phase.color}`} />
                <h3 className="text-lg font-bold text-foreground">{phase.label}</h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {phase.lessons.map((lesson) => (
                  <div
                    key={lesson.num}
                    className={`group bg-card border rounded-xl p-5 hover:-translate-y-1 transition-all duration-300 ${lesson.hot ? "border-primary/50 hover:border-primary hover:shadow-[0_0_25px_-10px_rgba(139,92,246,0.4)]" : "border-border hover:border-primary/30"}`}
                  >
                    <div className="flex items-center gap-3 mb-3">
                      <div className={`w-9 h-9 rounded-lg bg-gradient-to-br ${phase.color} flex items-center justify-center shrink-0`}>
                        <span className="text-xs font-black text-white">{lesson.num}</span>
                      </div>
                      <h4 className="text-sm font-bold text-foreground leading-snug">{lesson.title}</h4>
                      {lesson.hot && <span className="text-xs">🔥</span>}
                    </div>
                    <p className="text-xs text-muted-foreground mb-3 leading-relaxed">{lesson.desc}</p>
                    <div className={`inline-flex items-center px-2 py-0.5 rounded-full border text-[11px] font-medium ${phase.tagColor}`}>
                      🎯 {lesson.result}
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
