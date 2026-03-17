import { motion } from "framer-motion";
import { MessageSquare, Layers, Globe, Briefcase, ArrowDown, ArrowRight } from "lucide-react";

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
            許多人用了 AI，卻還是<span className="text-primary">講不清楚</span>怎麼跟 AI 溝通
          </h2>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            差距不在工具，而在思維層次。學會高階整合思維，才能真正駕馭 AI。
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
              一般人的用法
            </div>
            <div className="flex items-center gap-4 mb-6 mt-2">
              <div className="w-14 h-14 rounded-xl bg-muted flex items-center justify-center shrink-0">
                <MessageSquare className="w-7 h-7 text-muted-foreground" />
              </div>
              <h3 className="text-2xl font-black text-foreground">低階模式</h3>
            </div>
            <div className="flex items-center gap-4 p-4 rounded-xl bg-muted/50 border border-border/50">
              <span className="text-muted-foreground text-lg">問一句</span>
              <ArrowRight className="w-5 h-5 text-muted-foreground shrink-0" />
              <span className="text-muted-foreground text-lg">AI 寫一段</span>
            </div>
            <p className="text-muted-foreground mt-5 leading-relaxed">
              一問一答，只能拼湊零散的片段。沒有全局觀，做出來的東西缺乏系統性，無法成為真正可用的產品。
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
              我們教的方法
            </div>
            <div className="flex items-center gap-4 mb-6 mt-2">
              <div className="w-14 h-14 rounded-xl bg-primary/20 flex items-center justify-center shrink-0">
                <Layers className="w-7 h-7 text-primary" />
              </div>
              <h3 className="text-2xl font-black text-foreground">高階整合思維</h3>
            </div>
            <div className="space-y-3">
              <div className="flex items-start gap-3 p-3 rounded-xl bg-card/50 border border-primary/10">
                <span className="text-primary font-bold mt-0.5">1</span>
                <span className="text-foreground">按照最終目的，回推系統架構</span>
              </div>
              <div className="flex items-center justify-center">
                <ArrowDown className="w-5 h-5 text-primary/50" />
              </div>
              <div className="flex items-start gap-3 p-3 rounded-xl bg-card/50 border border-primary/10">
                <span className="text-primary font-bold mt-0.5">2</span>
                <span className="text-foreground">設計屬於自己的 AI 平台系統</span>
              </div>
            </div>
            <p className="text-muted-foreground mt-5 leading-relaxed">
              從終點回推，用架構思維指揮 AI，打造完整、可運營的平台。
            </p>
          </motion.div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-5xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-50px" }}
            transition={{ duration: 0.5 }}
            className="bg-card border border-border rounded-2xl p-8 hover:border-primary/50 hover:shadow-[0_0_30px_-15px_rgba(139,92,246,0.3)] transition-all duration-300 group"
          >
            <div className="w-14 h-14 rounded-xl bg-accent/10 flex items-center justify-center mb-6 group-hover:scale-110 group-hover:bg-accent/20 transition-all duration-300">
              <Globe className="w-7 h-7 text-accent" />
            </div>
            <h3 className="text-xl font-bold text-foreground mb-3">人人創建 AI 大平台的時代</h3>
            <p className="text-muted-foreground leading-relaxed">
              未來不再是少數工程師的專利。每個人都能用 AI 打造屬於自己的平台、建立自己的數位資產，開啟全新的商業模式。
            </p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-50px" }}
            transition={{ duration: 0.5, delay: 0.1 }}
            className="bg-card border border-border rounded-2xl p-8 hover:border-primary/50 hover:shadow-[0_0_30px_-15px_rgba(139,92,246,0.3)] transition-all duration-300 group"
          >
            <div className="w-14 h-14 rounded-xl bg-accent/10 flex items-center justify-center mb-6 group-hover:scale-110 group-hover:bg-accent/20 transition-all duration-300">
              <Briefcase className="w-7 h-7 text-accent" />
            </div>
            <h3 className="text-xl font-bold text-foreground mb-3">掌握 AI，讓企業更想留住你</h3>
            <p className="text-muted-foreground leading-relaxed">
              會用 AI 建系統的人才，是每間企業爭相搶留的核心戰力。掌握這項技能，讓你的職場價值翻倍成長。
            </p>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
