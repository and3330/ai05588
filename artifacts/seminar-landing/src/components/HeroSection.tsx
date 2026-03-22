import { motion } from "framer-motion";
import { ArrowRight, DollarSign, Sparkles, UserCheck } from "lucide-react";
import { EwebinarButton } from "./EwebinarButton";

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
              src={`${import.meta.env.BASE_URL}images/hero-banner.jpg`}
              alt="AI 一人公司 — 打造你的自動賺錢系統"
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
            <span className="text-sm font-medium tracking-wide">AI 一人公司實戰系統</span>
          </div>
          
          <h1 className="text-4xl md:text-6xl lg:text-7xl font-black text-foreground mb-6 leading-[1.1] tracking-tight">
            AI 一人公司<span className="mx-2 text-muted-foreground/50">｜</span><br className="hidden md:block" />
            <span className="bg-gradient-to-r from-primary via-accent to-primary bg-clip-text text-transparent animate-gradient inline-block mt-2">打造你的自動賺錢系統</span>
          </h1>
          
          <p className="text-lg md:text-xl text-muted-foreground mb-12 max-w-2xl mx-auto leading-relaxed">
            不寫程式，用 AI 建立你的收入機器。
          </p>
          
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <EwebinarButton className="w-full sm:w-auto">
              <span className="group relative px-8 py-4 w-full sm:w-auto rounded-xl font-bold text-white bg-gradient-to-r from-primary to-accent shadow-[0_0_40px_-10px_rgba(139,92,246,0.6)] hover:shadow-[0_0_60px_-15px_rgba(139,92,246,0.8)] transition-all duration-300 hover:-translate-y-1 overflow-hidden inline-flex items-center justify-center gap-2 cursor-pointer">
                免費領取你的賺錢藍圖
                <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
              </span>
            </EwebinarButton>
            <a 
              href="#preview"
              className="px-8 py-4 w-full sm:w-auto rounded-xl font-medium text-foreground bg-card border border-border hover:bg-muted transition-colors duration-200 inline-flex items-center justify-center"
            >
              看看系統怎麼幫你賺錢
            </a>
          </div>
          
          <div className="mt-20 grid grid-cols-1 sm:grid-cols-3 gap-6 max-w-3xl mx-auto border-t border-border/50 pt-10">
            {[
              { icon: UserCheck, text: "一個人就是一間公司" },
              { icon: DollarSign, text: "睡覺時系統幫你賺錢" },
              { icon: Sparkles, text: "AI 自動化整套流程" }
            ].map((feature, i) => (
              <motion.div 
                key={i} 
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.5 + (i * 0.1) }}
                className="flex items-center justify-center gap-3 text-muted-foreground"
              >
                <div className="p-2 rounded-lg bg-card/50 border border-border">
                  <feature.icon className="w-5 h-5 text-accent" />
                </div>
                <span className="font-medium">{feature.text}</span>
              </motion.div>
            ))}
          </div>
        </motion.div>
      </div>
    </section>
  );
}
