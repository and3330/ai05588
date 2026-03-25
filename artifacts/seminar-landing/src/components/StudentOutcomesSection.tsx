import { motion } from "framer-motion";
import { TrendingUp, Clock, Calendar, Trophy, ArrowRight } from "lucide-react";

const dimensions = [
  { label: "上完當天", icon: Clock },
  { label: "30 天後", icon: Calendar },
  { label: "90 天後", icon: TrendingUp },
  { label: "你的新身份", icon: Trophy },
];

const rows = [
  {
    dimension: "技能程度",
    before: ["聽完覺得好酷", "還在摸索工具怎麼用", "工具學了一堆，系統零", "AI 愛好者（不賺錢）"],
    after: ["帶走完整的賺錢藍圖", "第一套 AI 系統已上線", "系統開始自動帶來收入", "AI 一人公司創辦人"],
  },
  {
    dimension: "收入變化",
    before: ["$0", "$0", "$0", "花了學費，什麼都沒回來"],
    after: ["知道怎麼賺第一塊錢", "開始接到第一批客戶", "建立穩定的收入來源", "系統 24 小時自動賺錢"],
  },
  {
    dimension: "心理狀態",
    before: ["焦慮——知道要變但不知怎麼做", "自我懷疑中", "開始放棄", "回到原點"],
    after: ["篤定——路線圖就在手上", "有方向、有老師問", "看到成果，越來越有信心", "掌握命運的自由感"],
  },
];

export function StudentOutcomesSection() {
  return (
    <section className="py-24 bg-muted/30 relative overflow-hidden border-y border-border/50">
      <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-accent/10 rounded-full blur-[150px] pointer-events-none" />
      <div className="absolute bottom-0 left-0 w-[400px] h-[400px] bg-primary/8 rounded-full blur-[120px] pointer-events-none" />

      <div className="container mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-100px" }}
          className="text-center mb-16"
        >
          <h2 className="text-3xl md:text-5xl font-bold text-foreground mb-6">
            同樣學 AI，<span className="text-primary">結果差在哪？</span>
          </h2>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            不是努力的問題，是你選的路不一樣。看看兩種學法的結果差異。
          </p>
          <div className="w-24 h-1.5 bg-gradient-to-r from-primary to-accent mx-auto rounded-full mt-8" />
        </motion.div>

        <div className="max-w-6xl mx-auto space-y-8">
          {rows.map((row, ri) => (
            <motion.div
              key={ri}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-50px" }}
              transition={{ delay: ri * 0.1, duration: 0.5 }}
              className="bg-card border border-border rounded-2xl overflow-hidden"
            >
              <div className="px-6 py-4 bg-muted/50 border-b border-border">
                <h3 className="text-lg font-bold text-foreground">{row.dimension}</h3>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-border">
                <div className="p-6">
                  <div className="flex items-center gap-2 mb-5">
                    <div className="w-3 h-3 rounded-full bg-muted-foreground/30" />
                    <span className="text-sm font-bold text-muted-foreground">一般 AI 課程</span>
                  </div>
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                    {row.before.map((cell, ci) => (
                      <div key={ci} className="rounded-xl bg-muted/50 border border-border/50 p-3">
                        <div className="flex items-center gap-1.5 mb-2">
                          {(() => {
                            const Icon = dimensions[ci].icon;
                            return <Icon className="w-3.5 h-3.5 text-muted-foreground/50" />;
                          })()}
                          <span className="text-[11px] text-muted-foreground/60">{dimensions[ci].label}</span>
                        </div>
                        <p className="text-sm text-muted-foreground leading-snug">{cell}</p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="p-6 bg-primary/[0.02]">
                  <div className="flex items-center gap-2 mb-5">
                    <div className="w-3 h-3 rounded-full bg-primary" />
                    <span className="text-sm font-bold text-primary">Nocoding AI 大學</span>
                  </div>
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                    {row.after.map((cell, ci) => (
                      <div key={ci} className="rounded-xl bg-primary/5 border border-primary/15 p-3">
                        <div className="flex items-center gap-1.5 mb-2">
                          {(() => {
                            const Icon = dimensions[ci].icon;
                            return <Icon className="w-3.5 h-3.5 text-primary/60" />;
                          })()}
                          <span className="text-[11px] text-primary/70">{dimensions[ci].label}</span>
                        </div>
                        <p className="text-sm text-foreground font-medium leading-snug">{cell}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </motion.div>
          ))}
        </div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-center mt-14"
        >
          <div className="inline-flex items-center gap-3 px-6 py-3 rounded-2xl bg-card border border-primary/30">
            <ArrowRight className="w-5 h-5 text-primary" />
            <span className="text-foreground font-bold">差距不在天賦，在你選了哪條路。</span>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
