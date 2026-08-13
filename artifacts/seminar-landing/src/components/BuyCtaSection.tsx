import { motion } from "framer-motion";
import { Clock, ShieldCheck, ShoppingCart, ArrowRight } from "lucide-react";
import { useTrackView } from "../lib/useTrackView";
import { tracking } from "../lib/tracking";
import { useSeminarPricing } from "./CountdownTimer";

export function BuyCtaSection() {
  const trackRef = useTrackView(() => tracking.viewContent("buy_cta"));
  const { priceLabel } = useSeminarPricing();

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
              <span className="text-sm font-bold tracking-wide animate-pulse">第二波早鳥優惠倒數中</span>
            </div>
            <h2 className="text-3xl md:text-5xl font-black text-foreground mb-4">你的翻身機會，就在這一步</h2>
            <p className="text-muted-foreground text-lg mb-2">
              現在加入只要 <span className="text-accent font-black text-3xl px-1">{priceLabel}</span>
            </p>
            <p className="text-muted-foreground leading-relaxed">
              17 堂完整影音課程 + 全套素材包 + 終身學員社群 + ANDY 老師親自技術支援
            </p>
          </div>

          <div className="max-w-md mx-auto space-y-6">
            <a
              href="/checkout"
              onClick={() => tracking.clickCheckout("buy_cta_section")}
              className="group w-full inline-flex items-center justify-center gap-2 px-8 py-5 rounded-2xl font-black text-lg bg-gradient-to-r from-primary to-accent text-white shadow-xl shadow-primary/30 hover:shadow-2xl hover:shadow-primary/50 hover:-translate-y-1 transition-all duration-300"
            >
              <ShoppingCart className="w-5 h-5" />
              立即購買，馬上開始學習
              <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
            </a>

            <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
              <ShieldCheck className="w-4 h-4 text-green-400" />
              <span>SSL 加密付款 ／ 7 天內符合合約條件可退費</span>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
