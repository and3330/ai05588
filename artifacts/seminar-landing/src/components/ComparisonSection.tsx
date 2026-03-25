import { motion } from "framer-motion";
import { Check, X, Crown } from "lucide-react";

const dimensions = [
  {
    label: "教你賺錢",
    desc: "不只教工具，教你怎麼把 AI 變成收入",
    us: true,
    others: false,
    othersNote: "只教工具操作",
  },
  {
    label: "有完整路徑",
    desc: "從定位→建站→收款→流量→成交，完整閉環",
    us: true,
    others: false,
    othersNote: "只有片段知識",
  },
  {
    label: "有自己的平台",
    desc: "學完直接在我們的平台上線你的產品和課程",
    us: true,
    others: false,
    othersNote: "學完自己想辦法",
  },
  {
    label: "能接案賺錢",
    desc: "學會後可以幫別人建站、做系統，直接接案",
    us: true,
    others: false,
    othersNote: "沒有變現出路",
  },
  {
    label: "有流量支援",
    desc: "上架後共享平台全球流量，不用從零開始找客戶",
    us: true,
    others: false,
    othersNote: "自己想辦法導流",
  },
];

export function ComparisonSection() {
  return (
    <section className="py-24 relative overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-b from-background via-muted/20 to-background pointer-events-none" />
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[600px] bg-primary/8 rounded-full blur-[150px] pointer-events-none" />

      <div className="container mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-100px" }}
          className="text-center mb-16"
        >
          <h2 className="text-3xl md:text-5xl font-bold text-foreground mb-6">
            五個維度，看出<span className="text-primary">真正的差異</span>
          </h2>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            市場上課程那麼多，為什麼我們不一樣？用五個關鍵維度一目了然。
          </p>
          <div className="w-24 h-1.5 bg-gradient-to-r from-primary to-accent mx-auto rounded-full mt-8" />
        </motion.div>

        <div className="max-w-4xl mx-auto">
          <div className="grid grid-cols-[1fr_auto_auto] md:grid-cols-[1fr_160px_160px] gap-0 rounded-2xl overflow-hidden border border-border bg-card">
            <div className="p-4 md:p-5 bg-muted/50 border-b border-r border-border">
              <span className="text-sm font-bold text-muted-foreground">比較維度</span>
            </div>
            <div className="p-4 md:p-5 bg-muted/50 border-b border-r border-border text-center">
              <span className="text-sm font-bold text-muted-foreground">其他 AI 課程</span>
            </div>
            <div className="p-4 md:p-5 bg-gradient-to-r from-primary/10 to-accent/10 border-b border-border text-center">
              <div className="flex items-center justify-center gap-1.5">
                <Crown className="w-4 h-4 text-primary" />
                <span className="text-sm font-bold text-primary">Nocoding AI</span>
              </div>
            </div>

            {dimensions.map((dim, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, x: -20 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true, margin: "-30px" }}
                transition={{ delay: i * 0.08, duration: 0.4 }}
                className="contents"
              >
                <div className={`p-4 md:p-5 border-r border-border ${i < dimensions.length - 1 ? "border-b" : ""}`}>
                  <h4 className="text-sm font-bold text-foreground mb-0.5">{dim.label}</h4>
                  <p className="text-xs text-muted-foreground leading-relaxed hidden md:block">{dim.desc}</p>
                </div>

                <div className={`p-4 md:p-5 border-r border-border flex flex-col items-center justify-center ${i < dimensions.length - 1 ? "border-b" : ""}`}>
                  {dim.others ? (
                    <div className="w-7 h-7 rounded-full bg-emerald-500/15 flex items-center justify-center">
                      <Check className="w-4 h-4 text-emerald-500" />
                    </div>
                  ) : (
                    <>
                      <div className="w-7 h-7 rounded-full bg-red-500/15 flex items-center justify-center">
                        <X className="w-4 h-4 text-red-400" />
                      </div>
                      <span className="text-[11px] text-muted-foreground mt-1 text-center hidden md:block">{dim.othersNote}</span>
                    </>
                  )}
                </div>

                <div className={`p-4 md:p-5 flex flex-col items-center justify-center bg-primary/[0.03] ${i < dimensions.length - 1 ? "border-b border-border" : ""}`}>
                  <div className="w-7 h-7 rounded-full bg-emerald-500/20 flex items-center justify-center">
                    <Check className="w-4 h-4 text-emerald-500" strokeWidth={3} />
                  </div>
                </div>
              </motion.div>
            ))}
          </div>

          <motion.div
            initial={{ opacity: 0, y: 15 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.5 }}
            className="text-center mt-10"
          >
            <div className="inline-flex items-center gap-3 px-6 py-3 rounded-2xl bg-gradient-to-r from-primary/10 to-accent/10 border border-primary/30">
              <span className="text-foreground font-bold">5 / 5 全拿 vs 1 / 5 只學工具——選哪個？</span>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
