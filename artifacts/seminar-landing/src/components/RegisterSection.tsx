import { motion } from "framer-motion";
import { ArrowRight, Clock, ShieldCheck, ShoppingCart } from "lucide-react";
import { EwebinarButton } from "./EwebinarButton";

export function RegisterSection() {
  return (
    <section id="register" className="py-24 relative overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-b from-background to-primary/10 z-0" />
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-primary/20 rounded-full blur-[120px] pointer-events-none z-0" />

      <div className="container mx-auto px-4 relative z-10">
        <motion.div 
          initial={{ opacity: 0, scale: 0.95 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true }}
          className="max-w-4xl mx-auto glass-panel rounded-3xl p-8 md:p-12"
        >
          <div className="text-center mb-10">
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-destructive/10 border border-destructive/20 text-destructive mb-6">
              <Clock className="w-4 h-4" />
              <span className="text-sm font-bold tracking-wide animate-pulse">名額倒數中</span>
            </div>
            <h2 className="text-3xl md:text-5xl font-black text-foreground mb-4">你的翻身機會，就在這一步</h2>
            <p className="text-muted-foreground text-lg">
              下一場說明會即將額滿，目前僅剩 <span className="text-accent font-bold text-2xl px-1">12</span> 個免費名額
            </p>
          </div>

          <div className="max-w-md mx-auto text-center space-y-6">
            <p className="text-muted-foreground leading-relaxed">
              免費參加說明會，90 分鐘帶你看懂 AI 一人公司的完整賺錢系統。不來，你可能再等一年才敢行動。
            </p>
            
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <EwebinarButton className="inline-flex">
                <span className="group relative inline-flex items-center justify-center gap-2 px-8 py-4 rounded-xl font-bold text-white bg-gradient-to-r from-primary to-accent shadow-lg shadow-primary/25 hover:shadow-xl hover:shadow-primary/40 transition-all duration-300 overflow-hidden hover:-translate-y-1 cursor-pointer">
                  立即搶佔免費名額
                  <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
                </span>
              </EwebinarButton>

              <a 
                href="https://www.example.com/buy"
                target="_blank"
                rel="noopener noreferrer"
                className="group relative inline-flex items-center justify-center gap-2 px-8 py-4 rounded-xl font-bold text-foreground bg-card border-2 border-primary/50 hover:border-primary hover:bg-primary/10 shadow-md hover:shadow-lg transition-all duration-300 overflow-hidden hover:-translate-y-1"
              >
                <ShoppingCart className="w-5 h-5 text-primary" />
                我想直接購買課程
              </a>
            </div>

            <div className="flex items-center justify-center gap-2 mt-6 text-sm text-muted-foreground">
              <ShieldCheck className="w-4 h-4 text-green-400" />
              <span>說明會完全免費，無任何隱藏費用</span>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
