import { motion } from "framer-motion";
import { TrendingDown, ArrowRight } from "lucide-react";

const comparisons = [
  {
    label: "請一個全職員工",
    before: "月薪 4～6 萬",
    after: "AI 全自動，0 人事成本",
    highlight: "省下整個團隊的薪水",
  },
  {
    label: "外包做網站 + 系統",
    before: "10～30 萬",
    after: "自己用 AI 搞定",
    highlight: "把錢省下來當利潤",
  },
  {
    label: "請客服人員",
    before: "月薪 3～4 萬",
    after: "AI 客服 24 小時免費上班",
    highlight: "不請人也能服務全球客戶",
  },
  {
    label: "請行銷團隊投廣告",
    before: "月費 5～10 萬",
    after: "AI 自動產內容 + 投放",
    highlight: "一個人搞定整套行銷",
  },
];

export function SavingsSection() {
  return (
    <section className="py-24 bg-muted/30 relative overflow-hidden border-y border-border/50">
      <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-accent/10 rounded-full blur-[150px] pointer-events-none" />
      <div className="absolute bottom-0 left-0 w-[400px] h-[400px] bg-primary/10 rounded-full blur-[120px] pointer-events-none" />

      <div className="container mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-100px" }}
          className="text-center mb-16"
        >
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-accent/10 border border-accent/20 text-accent mb-6">
            <TrendingDown className="w-4 h-4" />
            <span className="text-sm font-bold tracking-wide">一人公司 vs 傳統公司</span>
          </div>
          <h2 className="text-3xl md:text-5xl font-bold text-foreground mb-6">
            AI 一人公司，<span className="text-accent">省掉 90% 營運成本</span>
          </h2>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            別人請 10 個人做的事，你一個人 + AI 就能搞定
          </p>
          <div className="w-24 h-1.5 bg-gradient-to-r from-accent to-primary mx-auto rounded-full mt-8" />
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-5xl mx-auto mb-16">
          {comparisons.map((item, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-50px" }}
              transition={{ delay: i * 0.1, duration: 0.5 }}
              className="bg-card border border-border rounded-2xl p-6 md:p-8 hover:border-accent/50 hover:shadow-[0_0_30px_-15px_rgba(56,189,248,0.3)] transition-all duration-300"
            >
              <p className="text-sm font-semibold text-muted-foreground mb-4 uppercase tracking-wider">{item.label}</p>
              <div className="flex items-center gap-4 mb-4">
                <div className="flex-1">
                  <p className="text-xs text-muted-foreground mb-1">傳統公司</p>
                  <p className="text-2xl font-black text-destructive line-through opacity-70">{item.before}</p>
                </div>
                <ArrowRight className="w-6 h-6 text-accent shrink-0" />
                <div className="flex-1">
                  <p className="text-xs text-muted-foreground mb-1">AI 一人公司</p>
                  <p className="text-2xl font-black text-accent">{item.after}</p>
                </div>
              </div>
              <div className="px-3 py-1.5 rounded-full bg-accent/10 border border-accent/20 inline-block">
                <span className="text-sm font-medium text-accent">{item.highlight}</span>
              </div>
            </motion.div>
          ))}
        </div>

      </div>
    </section>
  );
}
