import { motion } from "framer-motion";
import { Clock, ShieldCheck, ShoppingCart, ArrowDown } from "lucide-react";
import { useTrackView } from "../lib/useTrackView";
import { tracking } from "../lib/tracking";

export function RegisterSection() {
  const trackRef = useTrackView(() => tracking.viewContent("register"));

  return (
    <section id="register" ref={trackRef} className="py-24 relative overflow-hidden">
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
            <p className="text-muted-foreground text-lg mb-2">
              下一場說明會即將額滿，目前僅剩 <span className="text-accent font-bold text-2xl px-1">12</span> 個免費名額
            </p>
            <p className="text-muted-foreground leading-relaxed">
              免費參加說明會，50 分鐘帶你看懂 AI 創業家的完整賺錢系統。
            </p>
          </div>

          <div className="max-w-md mx-auto space-y-6">
            <div className="text-center">
              <div className="inline-flex items-center gap-2 text-primary font-semibold text-lg mb-2">
                <ArrowDown className="w-5 h-5 animate-bounce" />
                點擊下方按鈕，立即免費報名
                <ArrowDown className="w-5 h-5 animate-bounce" />
              </div>
              <p className="text-sm text-muted-foreground">
                頁面底部的紅色報名按鈕，一鍵完成報名！
              </p>
            </div>

            <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
              <ShieldCheck className="w-4 h-4 text-green-400" />
              <span>說明會完全免費，無任何隱藏費用</span>
            </div>

            <div className="text-center pt-4 border-t border-border/50">
              <p className="text-sm text-muted-foreground mb-3">不想等說明會？</p>
              <a 
                href="/checkout"
                className="group relative inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl font-medium text-sm text-muted-foreground bg-card border border-border hover:border-primary/50 hover:text-foreground transition-all duration-300"
              >
                <ShoppingCart className="w-4 h-4" />
                查看課程方案，直接購買
              </a>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
