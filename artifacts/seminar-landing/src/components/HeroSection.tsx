import { motion } from "framer-motion";
import { ArrowRight, Code, Sparkles, Zap } from "lucide-react";

export function HeroSection() {
  const scrollToRegister = () => {
    document.getElementById("register")?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <section className="relative min-h-[95vh] flex items-center justify-center overflow-hidden pt-20">
      {/* Background Image & Overlay */}
      <div className="absolute inset-0 z-0">
        <img 
          src={`${import.meta.env.BASE_URL}images/hero-bg.png`} 
          alt="Abstract Background" 
          className="w-full h-full object-cover opacity-40 mix-blend-screen"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-background/40 via-background/80 to-background" />
      </div>

      <div className="container relative z-10 mx-auto px-4 sm:px-6 lg:px-8 text-center mt-10">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease: "easeOut" }}
          className="max-w-4xl mx-auto"
        >
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 border border-primary/20 text-primary mb-8 backdrop-blur-sm">
            <Sparkles className="w-4 h-4" />
            <span className="text-sm font-medium tracking-wide">全新 AI 驅動開發模式</span>
          </div>
          
          <h1 className="text-4xl md:text-6xl lg:text-7xl font-black text-foreground mb-6 leading-[1.1] tracking-tight">
            零代碼，用 AI 打造你的 <br className="hidden md:block" />
            <span className="bg-gradient-to-r from-primary via-accent to-primary bg-clip-text text-transparent animate-gradient inline-block mt-2">
              專屬網站系統
            </span>
          </h1>
          
          <p className="text-lg md:text-xl text-muted-foreground mb-12 max-w-2xl mx-auto leading-relaxed">
            不需要任何程式基礎。只要學會與 AI 溝通，讓 AI Agent 為你寫扣、除錯、部署，30 分鐘即可上線你的創意產品。
          </p>
          
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <button 
              onClick={scrollToRegister}
              className="group relative px-8 py-4 w-full sm:w-auto rounded-xl font-bold text-white bg-gradient-to-r from-primary to-accent shadow-[0_0_40px_-10px_rgba(139,92,246,0.6)] hover:shadow-[0_0_60px_-15px_rgba(139,92,246,0.8)] transition-all duration-300 hover:-translate-y-1 overflow-hidden"
            >
              <div className="absolute inset-0 bg-white/20 translate-y-full group-hover:translate-y-0 transition-transform duration-300 ease-out" />
              <span className="relative flex items-center justify-center gap-2">
                立即報名免費說明會
                <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
              </span>
            </button>
            <a 
              href="#preview"
              className="px-8 py-4 w-full sm:w-auto rounded-xl font-medium text-foreground bg-card border border-border hover:bg-muted transition-colors duration-200 inline-flex items-center justify-center"
            >
              了解課程內容
            </a>
          </div>
          
          <div className="mt-20 grid grid-cols-1 sm:grid-cols-3 gap-6 max-w-3xl mx-auto border-t border-border/50 pt-10">
            {[
              { icon: Code, text: "免寫任何一行程式碼" },
              { icon: Zap, text: "開發速度提升 10 倍" },
              { icon: Sparkles, text: "AI 自動修復與優化" }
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
