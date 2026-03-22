import { motion } from "framer-motion";
import { MessageSquare, Layers, ArrowDown, ArrowRight } from "lucide-react";

export function AILevelsSection() {
  return (
    <section className="py-24 bg-background relative overflow-hidden">
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[600px] bg-accent/10 rounded-full blur-[150px] pointer-events-none" />

      <div className="container mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-100px" }}
          className="text-center mb-16"
        >
          <h2 className="text-3xl md:text-5xl font-bold text-foreground mb-6">
            90% 的人用 AI 聊天，只有 1% 的人<span className="text-primary">用 AI 賺錢</span>
          </h2>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            差距不在工具，而在你有沒有「系統化思維」。學會用 AI 建系統，才能讓錢自動流進來。
          </p>
          <div className="w-24 h-1.5 bg-gradient-to-r from-primary to-accent mx-auto rounded-full mt-8" />
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-5xl mx-auto mb-20">
          <motion.div
            initial={{ opacity: 0, x: -30 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, margin: "-50px" }}
            transition={{ duration: 0.5 }}
            className="relative bg-card border border-border rounded-3xl p-8 md:p-10"
          >
            <div className="absolute -top-4 left-8 px-4 py-1.5 rounded-full bg-muted border border-border text-sm font-bold text-muted-foreground">
              大多數人的現狀
            </div>
            <div className="flex items-center gap-4 mb-6 mt-2">
              <div className="w-14 h-14 rounded-xl bg-muted flex items-center justify-center shrink-0">
                <MessageSquare className="w-7 h-7 text-muted-foreground" />
              </div>
              <h3 className="text-2xl font-black text-foreground">用 AI 聊天</h3>
            </div>
            <div className="flex items-center gap-4 p-4 rounded-xl bg-muted/50 border border-border/50">
              <span className="text-muted-foreground text-lg">問一句</span>
              <ArrowRight className="w-5 h-5 text-muted-foreground shrink-0" />
              <span className="text-muted-foreground text-lg">得到一個答案</span>
            </div>
            <p className="text-muted-foreground mt-5 leading-relaxed">
              把 AI 當成高級搜尋引擎，問完就走。沒有系統、沒有累積、沒有收入——時間花了，錢沒進來。
            </p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, x: 30 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, margin: "-50px" }}
            transition={{ duration: 0.5 }}
            className="relative bg-gradient-to-br from-primary/10 to-accent/10 border-2 border-primary/30 rounded-3xl p-8 md:p-10 shadow-[0_0_40px_-15px_rgba(139,92,246,0.3)]"
          >
            <div className="absolute -top-4 left-8 px-4 py-1.5 rounded-full bg-primary text-primary-foreground text-sm font-bold">
              我們教你的方法
            </div>
            <div className="flex items-center gap-4 mb-6 mt-2">
              <div className="w-14 h-14 rounded-xl bg-primary/20 flex items-center justify-center shrink-0">
                <Layers className="w-7 h-7 text-primary" />
              </div>
              <h3 className="text-2xl font-black text-foreground">用 AI 建系統</h3>
            </div>
            <div className="space-y-3">
              <div className="flex items-start gap-3 p-3 rounded-xl bg-card/50 border border-primary/10">
                <span className="text-primary font-bold mt-0.5">1</span>
                <span className="text-foreground">設計你的自動賺錢商業模式</span>
              </div>
              <div className="flex items-center justify-center">
                <ArrowDown className="w-5 h-5 text-primary/50" />
              </div>
              <div className="flex items-start gap-3 p-3 rounded-xl bg-card/50 border border-primary/10">
                <span className="text-primary font-bold mt-0.5">2</span>
                <span className="text-foreground">用 AI 打造完整的收入系統</span>
              </div>
              <div className="flex items-center justify-center">
                <ArrowDown className="w-5 h-5 text-primary/50" />
              </div>
              <div className="flex items-start gap-3 p-3 rounded-xl bg-gradient-to-r from-primary/20 to-accent/20 border border-primary/20">
                <span className="text-primary font-bold mt-0.5">3</span>
                <span className="text-foreground font-bold">讓系統 24 小時自動運轉賺錢</span>
              </div>
            </div>
            <p className="text-muted-foreground mt-5 leading-relaxed">
              從終點回推，用系統化思維指揮 AI，打造一套會自動賺錢的商業機器。
            </p>
          </motion.div>
        </div>

      </div>
    </section>
  );
}
