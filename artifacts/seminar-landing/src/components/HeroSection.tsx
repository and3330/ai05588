import { motion } from "framer-motion";
import { Globe, Mail, Bot, BarChart3, CreditCard, MessageSquare, Sparkles } from "lucide-react";


export function HeroSection() {
  return (
    <section className="relative min-h-[95vh] flex flex-col items-center justify-center overflow-hidden pt-20">
      <div className="absolute inset-0 z-0">
        <img 
          src={`${import.meta.env.BASE_URL}images/hero-bg.png`} 
          alt="Abstract Background" 
          className="w-full h-full object-cover opacity-15"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-background/60 via-background/90 to-background" />
      </div>

      <div className="container relative z-10 mx-auto px-4 sm:px-6 lg:px-8 text-center mt-6">
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: "easeOut" }}
          className="max-w-5xl mx-auto mb-10"
        >
          <div className="relative rounded-2xl overflow-hidden shadow-2xl shadow-primary/20 border border-border/50">
            <img
              src={`${import.meta.env.BASE_URL}images/hero-banner.png`}
              alt="AI 創業家 — 用 AI 打造你的第一個賺錢系統"
              className="w-full h-auto object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-background via-transparent to-transparent opacity-40" />
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease: "easeOut", delay: 0.2 }}
          className="max-w-4xl mx-auto"
        >
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 border border-primary/20 text-primary mb-8 backdrop-blur-sm">
            <Sparkles className="w-4 h-4" />
            <span className="text-sm font-medium tracking-wide">AI 創業家實戰系統</span>
          </div>
          
          <h1 className="text-4xl md:text-6xl lg:text-7xl font-black text-foreground mb-4 leading-[1.1] tracking-tight">
            AI 創業家<span className="mx-2 text-muted-foreground/50">｜</span><br className="hidden md:block" />
            <span className="bg-gradient-to-r from-primary via-accent to-primary bg-clip-text text-transparent animate-gradient inline-block mt-2">用 AI 打造你的第一個賺錢系統</span>
          </h1>
          
          <p className="text-lg md:text-xl text-muted-foreground mb-12 max-w-2xl mx-auto leading-relaxed">
            不只教你用工具，從商業模式到產品落地，<br className="hidden sm:block" />
            結合 AI × Vibe Coding（零代碼），打造能持續收錢的創業系統
          </p>
          
          <div className="mb-4" />
          
          <div className="mt-20 max-w-4xl mx-auto border-t border-border/50 pt-10">
            <p className="text-center text-muted-foreground mb-6 text-sm font-medium tracking-wide">學完你將擁有的 AI 自動化系統</p>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-4">
              {[
                { icon: Globe, text: "形象網站" },
                { icon: Mail, text: "自動 Email" },
                { icon: Bot, text: "LINE Bot" },
                { icon: CreditCard, text: "自動收款" },
                { icon: MessageSquare, text: "AI 客服" },
                { icon: BarChart3, text: "數據分析" },
              ].map((feature, i) => (
                <motion.div 
                  key={i} 
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.5 + (i * 0.08) }}
                  className="flex flex-col items-center gap-2 text-muted-foreground"
                >
                  <div className="p-3 rounded-xl bg-card/80 border border-border shadow-sm">
                    <feature.icon className="w-5 h-5 text-accent" />
                  </div>
                  <span className="text-sm font-medium">{feature.text}</span>
                </motion.div>
              ))}
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
