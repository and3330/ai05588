import { motion } from "framer-motion";
import { Check, ArrowRight, Crown, Zap, Gift } from "lucide-react";
import { useTrackView } from "../lib/useTrackView";
import { tracking } from "../lib/tracking";
import { useRegion } from "../lib/region";
import { openSeminarRegistration } from "../lib/seminar";

export type PricingMode = "seminar" | "buy";

export function PricingSection({ mode = "seminar" }: { mode?: PricingMode } = {}) {
  const trackRef = useTrackView(() => tracking.viewPricing());

  const isBuy = mode === "buy";

  return (
    <section id="pricing" ref={trackRef} className="py-24 bg-background relative overflow-hidden">
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[800px] bg-primary/8 rounded-full blur-[150px] pointer-events-none" />

      <div className="container mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-100px" }}
          className="text-center mb-16"
        >
          <h2 className="text-3xl md:text-5xl font-bold text-foreground mb-6">
            {isBuy ? (
              <>立即加入，<span className="text-primary">今天就開始</span></>
            ) : (
              <>選擇你的<span className="text-primary">起步方式</span></>
            )}
          </h2>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            {isBuy
              ? "17 堂完整影音課程 + 全套素材包 + 終身社群存取，一次到位"
              : "先聽說明會拿最低價，或直接購買馬上開始"}
          </p>
          <div className="w-24 h-1.5 bg-gradient-to-r from-primary to-accent mx-auto rounded-full mt-8" />
        </motion.div>

        {isBuy ? (
          <div className="max-w-xl mx-auto">
            <DirectPurchaseCard featured />
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-4xl mx-auto">
            <SeminarCard />
            <DirectPurchaseCard />
          </div>
        )}
      </div>
    </section>
  );
}

export function SeminarCard({ onRegister, id }: { onRegister?: () => void; id?: string } = {}) {
  const region = useRegion();
  return (
    <motion.div
      id={id}
      initial={{ opacity: 0, y: 30 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-50px" }}
      transition={{ delay: 0, duration: 0.5 }}
      className="relative rounded-2xl border-2 border-blue-500/30 hover:border-blue-500/60 bg-card p-8 transition-all duration-300 hover:shadow-xl scroll-mt-28"
    >
      <div className="flex items-center gap-3 mb-6">
        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-cyan-500 flex items-center justify-center">
          <Zap className="w-5 h-5 text-white" />
        </div>
        <h3 className="text-xl font-bold text-foreground">免費說明會 + 限定優惠</h3>
      </div>

      <div className="mb-2">
        <span className="text-sm text-muted-foreground line-through mr-2">{region.originalPrice}</span>
      </div>
      <div className="mb-1">
        <span className="text-4xl font-black text-foreground">{region.zeroPrice}</span>
        <span className="text-sm text-muted-foreground ml-2">說明會免費</span>
      </div>
      <div className="mb-6">
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-green-500/10 text-green-600 text-sm font-bold">
          <Gift className="w-3.5 h-3.5" />
          說明會專屬隱藏優惠
        </span>
      </div>

      <ul className="space-y-3 mb-8">
        {[
          "30 分鐘線上直播說明會",
          "AI 創業家完整藍圖",
          "現場示範系統搭建",
          "說明會後獨享最低隱藏優惠價",
          "所有素材包全部贈送",
        ].map((feature, fi) => (
          <li key={fi} className="flex items-start gap-3">
            <div className="w-5 h-5 rounded-full bg-gradient-to-br from-blue-500 to-cyan-500 flex items-center justify-center shrink-0 mt-0.5">
              <Check className="w-3 h-3 text-white" />
            </div>
            <span className="text-sm text-foreground">{feature}</span>
          </li>
        ))}
      </ul>

      {onRegister ? (
        <button
          type="button"
          onClick={onRegister}
          className="group w-full inline-flex items-center justify-center gap-2 px-6 py-4 rounded-xl font-bold transition-all duration-300 hover:-translate-y-1 cursor-pointer bg-card border-2 border-blue-500/50 text-foreground hover:bg-blue-500/10"
        >
          免費報名課前說明會
          <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
        </button>
      ) : (
        <a
          href="#register"
          onClick={() => tracking.ctaClick("先免費聽說明會", "pricing")}
          className="group w-full inline-flex items-center justify-center gap-2 px-6 py-4 rounded-xl font-bold transition-all duration-300 hover:-translate-y-1 cursor-pointer bg-card border-2 border-blue-500/50 text-foreground hover:bg-blue-500/10"
        >
          先免費聽說明會
          <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
        </a>
      )}
    </motion.div>
  );
}

export function DirectPurchaseCard({ featured = false, id }: { featured?: boolean; id?: string } = {}) {
  const region = useRegion();
  return (
    <motion.div
      id={id}
      initial={{ opacity: 0, y: 30 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-50px" }}
      transition={{ delay: featured ? 0 : 0.15, duration: 0.5 }}
      className={`relative rounded-2xl border-2 border-primary/40 hover:border-primary bg-card p-8 transition-all duration-300 hover:shadow-xl ring-2 ring-primary/20 scroll-mt-28 ${featured ? "shadow-2xl shadow-primary/20" : ""}`}
    >
      <div className="absolute -top-4 left-1/2 -translate-x-1/2 px-4 py-1.5 rounded-full bg-gradient-to-r from-primary to-accent text-white text-sm font-bold shadow-lg">
        不想等，直接開始
      </div>
      <div className="flex items-center gap-3 mb-6">
        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary to-accent flex items-center justify-center">
          <Crown className="w-5 h-5 text-white" />
        </div>
        <h3 className="text-xl font-bold text-foreground">直接購買完整課程</h3>
      </div>
      <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-orange-500/10 text-orange-600 text-xs font-bold mb-2">
        4/3 - 4/25 第二波早鳥優惠價
      </div>
      <div className="mb-2">
        <span className="text-sm text-muted-foreground line-through mr-2">{region.originalPrice}</span>
        <span className="inline-flex items-center px-2 py-0.5 rounded bg-red-500/10 text-red-500 text-xs font-bold">{region.saving}</span>
      </div>
      <div className="mb-1">
        <span className="text-4xl font-black text-foreground">{region.fullPrice}</span>
      </div>
      <p className="text-xs text-muted-foreground mb-6">
        {region.convertNote}
      </p>
      <ul className="space-y-3 mb-8">
        {[
          "17 堂完整影音課程",
          "AI 自動賺錢系統全套建置",
          "所有素材包免費贈送",
          "專屬學員社群終身存取",
          "ANDY 老師親自技術支援",
          "課程持續更新",
          "1V1 專屬顧問服務",
        ].map((feature, fi) => (
          <li key={fi} className="flex items-start gap-3">
            <div className="w-5 h-5 rounded-full bg-gradient-to-br from-primary to-accent flex items-center justify-center shrink-0 mt-0.5">
              <Check className="w-3 h-3 text-white" />
            </div>
            <span className="text-sm text-foreground">{feature}</span>
          </li>
        ))}
      </ul>
      {region.seminarOnly ? (
        <button
          type="button"
          onClick={() => openSeminarRegistration(featured ? "pricing_buy" : "pricing_direct")}
          className="group w-full inline-flex items-center justify-center gap-2 px-6 py-4 rounded-xl font-bold transition-all duration-300 hover:-translate-y-1 cursor-pointer bg-gradient-to-r from-primary to-accent text-white shadow-lg shadow-primary/25 hover:shadow-xl hover:shadow-primary/40 text-center leading-snug"
        >
          立即報名免費說明會
          <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform shrink-0" />
        </button>
      ) : (
        <a
          href={region.checkoutHref}
          onClick={() => tracking.clickCheckout(featured ? "pricing_buy" : "pricing_direct")}
          className="group w-full inline-flex items-center justify-center gap-2 px-6 py-4 rounded-xl font-bold transition-all duration-300 hover:-translate-y-1 bg-gradient-to-r from-primary to-accent text-white shadow-lg shadow-primary/25 hover:shadow-xl hover:shadow-primary/40 text-center leading-snug"
        >
          {featured ? "立即購買，馬上開始" : "不聽說明會！我想直接買！"}
          <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform shrink-0" />
        </a>
      )}
    </motion.div>
  );
}
