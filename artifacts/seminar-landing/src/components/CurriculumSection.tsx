import { motion } from "framer-motion";
import { Lightbulb, Target, DollarSign, Cpu, Globe, Users, CreditCard, Search, BarChart3, Megaphone, MessageSquare, RefreshCw } from "lucide-react";

const phases = [
  {
    label: "第一階段：找到你的賺錢方向",
    color: "from-violet-500 to-purple-500",
    dotColor: "bg-violet-500",
    lessons: [
      { num: 1, icon: Lightbulb, title: "AI 時代的一人公司邏輯", desc: "看懂 AI 紅利，找到屬於你的自動賺錢模式", result: "你的 AI 創業方向" },
      { num: 2, icon: Target, title: "個人變現定位", desc: "分析你的優勢，選擇最適合的賺錢賽道", result: "你的「變現定位」" },
      { num: 3, icon: DollarSign, title: "商業模式設計", desc: "會員制 / 訂閱制 / 點數制，設計你的收入結構", result: "你的「賺錢架構」" },
    ],
  },
  {
    label: "第二階段：打造你的賺錢系統",
    color: "from-blue-500 to-cyan-500",
    dotColor: "bg-blue-500",
    lessons: [
      { num: 4, icon: Cpu, title: "AI 建系統心法", desc: "不寫程式，用 AI 指令打造完整商業系統", result: "掌握 AI 建系統能力" },
      { num: 5, icon: Globe, title: "AI 快速建站", desc: "銷售頁、商品頁、課程頁一鍵生成", result: "你的賺錢網站" },
      { num: 6, icon: Users, title: "會員與回購系統", desc: "會員等級 + 點數回饋，讓客戶持續消費", result: "可持續收入模型" },
      { num: 7, icon: CreditCard, title: "自動收錢系統", desc: "金流串接：信用卡 / LINE Pay / Stripe", result: "24 小時自動收款", hot: true },
    ],
  },
  {
    label: "第三階段：讓客戶自動找上門",
    color: "from-emerald-500 to-teal-500",
    dotColor: "bg-emerald-500",
    lessons: [
      { num: 8, icon: Search, title: "SEO 自動流量", desc: "讓 Google 幫你帶來免費客戶", result: "長期免費流量" },
      { num: 9, icon: BarChart3, title: "數據追蹤與優化", desc: "用數據掌握客戶行為，越賺越多", result: "數據化賺錢能力" },
      { num: 10, icon: Megaphone, title: "META 廣告放大器", desc: "用廣告把收入從萬元放大到十萬", result: "可放大的收入來源" },
    ],
  },
  {
    label: "第四階段：自動化閉環，躺著也能賺",
    color: "from-orange-500 to-amber-500",
    dotColor: "bg-orange-500",
    lessons: [
      { num: 11, icon: MessageSquare, title: "AI 自動成交系統", desc: "AI 客服自動回覆、自動成交、自動收款", result: "全自動成交系統" },
      { num: 12, icon: RefreshCw, title: "賺錢閉環", desc: "流量 → 成交 → 回購 → 放大，永動機模式", result: "完整賺錢閉環", hot: true },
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
            12 堂課，打造你的<span className="text-primary">自動賺錢系統</span>
          </h2>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            從零到自動收入，四大階段帶你完成「AI 一人公司」的完整佈局。
          </p>
          <div className="w-24 h-1.5 bg-gradient-to-r from-primary to-accent mx-auto rounded-full mt-8" />
        </motion.div>

        <div className="max-w-3xl mx-auto space-y-10">
          {phases.map((phase, pi) => (
            <motion.div
              key={pi}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-50px" }}
              transition={{ duration: 0.5 }}
            >
              <div className="flex items-center gap-3 mb-4">
                <div className={`h-8 w-1.5 rounded-full bg-gradient-to-b ${phase.color}`} />
                <h3 className="text-lg font-bold text-foreground">{phase.label}</h3>
              </div>

              <div className="space-y-3">
                {phase.lessons.map((lesson) => (
                  <div
                    key={lesson.num}
                    className={`group flex items-center gap-4 px-5 py-4 rounded-xl border transition-all duration-300 hover:-translate-x-1 ${lesson.hot ? "bg-gradient-to-r from-primary/5 to-accent/5 border-primary/40 hover:border-primary" : "bg-card border-border hover:border-primary/30"}`}
                  >
                    <div className={`w-9 h-9 rounded-lg bg-gradient-to-br ${phase.color} flex items-center justify-center shrink-0`}>
                      <span className="text-xs font-black text-white">{lesson.num}</span>
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <h4 className="text-sm font-bold text-foreground">{lesson.title}</h4>
                        {lesson.hot && <span className="text-xs">🔥</span>}
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5">{lesson.desc}</p>
                    </div>

                    <div className="hidden sm:block shrink-0 text-right">
                      <span className="text-[11px] text-muted-foreground">🎯 {lesson.result}</span>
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
