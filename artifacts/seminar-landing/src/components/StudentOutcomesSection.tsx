import { motion } from "framer-motion";
import {
  TrendingUp, ArrowRight, Check, X,
  GraduationCap, DollarSign, Heart, Crown,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

const stageLabels = ["上完當天", "30 天後", "90 天後"];

interface Row {
  dimension: string;
  icon: LucideIcon;
  before: string[];
  after: string[];
}

const rows: Row[] = [
  {
    dimension: "技能程度",
    icon: GraduationCap,
    before: ["聽完覺得好酷", "還在摸索工具怎麼用", "工具學了一堆，系統零", "AI 愛好者（不賺錢）"],
    after: ["帶走完整的賺錢藍圖", "第一套 AI 系統已上線", "系統開始自動帶來收入", "AI 創業家"],
  },
  {
    dimension: "收入變化",
    icon: DollarSign,
    before: ["$0", "$0", "$0", "花了學費，什麼都沒回來"],
    after: ["知道怎麼賺第一塊錢", "開始接到第一批客戶", "建立穩定的收入來源", "系統 24 小時自動賺錢"],
  },
  {
    dimension: "心理狀態",
    icon: Heart,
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
          className="text-center mb-14"
        >
          <h2 className="text-3xl md:text-5xl font-bold text-foreground mb-6">
            同樣學 AI，<span className="text-primary">結果差在哪？</span>
          </h2>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            不是努力的問題，是你選的路不一樣。看看兩種學法的結果差異。
          </p>
          <div className="w-24 h-1.5 bg-gradient-to-r from-primary to-accent mx-auto rounded-full mt-8" />
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-50px" }}
          transition={{ duration: 0.6 }}
          className="max-w-5xl mx-auto space-y-5"
        >
          {/* column headers */}
          <div className="grid grid-cols-2 gap-4 sm:gap-5">
            <div className="rounded-2xl border border-border bg-card px-4 py-3 text-center text-sm sm:text-base font-bold text-muted-foreground">
              一般 AI 課程
            </div>
            <div className="rounded-2xl border border-primary/40 bg-gradient-to-r from-primary to-accent px-4 py-3 text-center text-sm sm:text-base font-bold text-white shadow-lg shadow-primary/20">
              <span className="inline-flex items-center gap-1.5">
                <Crown className="h-4 w-4" />
                AI大學|AI University
              </span>
            </div>
          </div>

          {/* dimension rows */}
          {rows.map((row) => (
            <div
              key={row.dimension}
              className="rounded-3xl border border-border bg-card p-4 sm:p-6 shadow-lg shadow-primary/5"
            >
              <div className="mb-4 flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-accent shadow">
                  <row.icon className="h-5 w-5 text-white" />
                </span>
                <h3 className="text-lg font-bold text-foreground">{row.dimension}</h3>
              </div>

              <div className="grid grid-cols-2 gap-4 sm:gap-5">
                {/* before */}
                <div className="space-y-3 rounded-2xl border border-border bg-muted/40 p-3 sm:p-4">
                  {stageLabels.map((stage, i) => (
                    <div key={stage} className="flex items-start gap-2">
                      <X className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground/60" />
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-muted-foreground">{stage}</p>
                        <p className="text-sm text-muted-foreground leading-snug">{row.before[i]}</p>
                      </div>
                    </div>
                  ))}
                  <div className="rounded-xl bg-muted px-3 py-2 text-center text-xs font-bold text-muted-foreground">
                    你的新身份：{row.before[3]}
                  </div>
                </div>

                {/* after */}
                <div className="space-y-3 rounded-2xl border border-primary/30 bg-primary/5 p-3 sm:p-4">
                  {stageLabels.map((stage, i) => (
                    <div key={stage} className="flex items-start gap-2">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-primary">{stage}</p>
                        <p className="text-sm text-foreground leading-snug">{row.after[i]}</p>
                      </div>
                    </div>
                  ))}
                  <div className="rounded-xl bg-gradient-to-r from-primary to-accent px-3 py-2 text-center text-xs font-bold text-white">
                    你的新身份：{row.after[3]}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-center mt-14"
        >
          <div className="inline-flex items-center gap-3 px-6 py-3 rounded-2xl bg-card border border-primary/30">
            <TrendingUp className="w-5 h-5 text-primary" />
            <span className="text-foreground font-bold">差距不在天賦，在你選了哪條路。</span>
            <ArrowRight className="w-5 h-5 text-primary" />
          </div>
        </motion.div>
      </div>
    </section>
  );
}
