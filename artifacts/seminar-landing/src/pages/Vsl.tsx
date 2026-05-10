import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { ShoppingCart, ArrowRight, Play, MessageCircle, Phone } from "lucide-react";
import { CareerPainPointsSection } from "../components/CareerPainPointsSection";
import { MarketTruthSection } from "../components/MarketTruthSection";
import { CoursePreviewSection } from "../components/CoursePreviewSection";
import { CurriculumSection } from "../components/CurriculumSection";
import { ExclusiveResourcesSection } from "../components/ExclusiveResourcesSection";
import { InstructorSection } from "../components/InstructorSection";
import { PortfolioSection } from "../components/PortfolioSection";
import { TestimonialsSection } from "../components/TestimonialsSection";
import { GuaranteeSection } from "../components/GuaranteeSection";
import { Footer } from "../components/Footer";
import { tracking } from "../lib/tracking";

const Checkout = lazy(() => import("./Checkout"));

function VslFloatingBar({ onClick, show }: { onClick: () => void; show: boolean }) {
  return (
    <div
      className={`fixed bottom-0 left-0 right-0 z-40 transition-transform duration-300 ${show ? "translate-y-0 pointer-events-auto" : "translate-y-full pointer-events-none"}`}
      role="region"
      aria-label="立即報名"
      aria-hidden={!show}
      inert={!show ? true : undefined}
    >
      <div className="bg-background/95 backdrop-blur-md border-t border-border shadow-2xl shadow-primary/10">
        <div className="container mx-auto px-3 sm:px-4 py-2.5 sm:py-3 flex items-center gap-2 sm:gap-3">
          <a
            href="https://lin.ee/xTi1XBz"
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => tracking.clickCheckout("vsl_floating_bar_line")}
            className="flex-1 inline-flex items-center justify-center gap-1.5 sm:gap-2 px-2 sm:px-4 py-2.5 sm:py-3 rounded-xl font-bold text-xs sm:text-sm bg-[#06C755] text-white shadow-md hover:bg-[#05b34d] hover:-translate-y-0.5 transition-all"
          >
            <MessageCircle className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
            <span>加入 LINE</span>
          </a>
          <a
            href="https://wa.me/85251648207"
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => tracking.clickCheckout("vsl_floating_bar_whatsapp")}
            className="flex-1 inline-flex items-center justify-center gap-1.5 sm:gap-2 px-2 sm:px-4 py-2.5 sm:py-3 rounded-xl font-bold text-xs sm:text-sm bg-[#25D366] text-white shadow-md hover:bg-[#1da851] hover:-translate-y-0.5 transition-all"
          >
            <Phone className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
            <span>加入 WhatsApp</span>
          </a>
          <button
            type="button"
            onClick={onClick}
            className="group flex-1 inline-flex items-center justify-center gap-1.5 sm:gap-2 px-2 sm:px-4 py-2.5 sm:py-3 rounded-xl font-black text-xs sm:text-sm bg-gradient-to-r from-primary to-accent text-white shadow-lg shadow-primary/25 hover:shadow-xl hover:shadow-primary/40 hover:-translate-y-0.5 transition-all"
          >
            <ShoppingCart className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
            <span>立即購買</span>
            <ArrowRight className="hidden sm:inline w-4 h-4 group-hover:translate-x-1 transition-transform" />
          </button>
        </div>
      </div>
    </div>
  );
}

export default function Vsl() {
  const checkoutRef = useRef<HTMLDivElement>(null);
  const [showBar, setShowBar] = useState(false);

  useEffect(() => {
    tracking.viewContent("vsl_landing");
    function onScroll() {
      setShowBar(window.scrollY > 400);
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  function scrollToCheckout() {
    tracking.clickCheckout("vsl_floating_bar");
    checkoutRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <div className="min-h-screen bg-background text-foreground selection:bg-primary/30 selection:text-primary-foreground">
      <section className="relative pt-12 pb-8 sm:pt-16 sm:pb-12 bg-gradient-to-b from-primary/5 via-background to-background">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 max-w-[1600px]">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="text-center mb-8"
          >
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-primary/10 border border-primary/20 text-primary text-xs font-bold mb-4">
              <Play className="w-3.5 h-3.5" />
              說明會完整影片
            </div>
            <h1 className="text-3xl md:text-5xl font-black text-foreground mb-3 leading-tight">
              AI 創業家｜
              <span className="bg-gradient-to-r from-primary via-accent to-primary bg-clip-text text-transparent">
                用 AI 打造你的第一個賺錢系統
              </span>
            </h1>
            <p className="text-base sm:text-lg text-muted-foreground max-w-2xl mx-auto">
              先看完這支說明會影片，再下方填寫報名表單立即開始
            </p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.2 }}
            className="rounded-2xl overflow-hidden shadow-2xl shadow-blue-500/30 border-4 border-blue-500 ring-4 ring-blue-500/20 bg-black mx-auto max-w-5xl"
          >
            <div style={{ padding: "56.25% 0 0 0", position: "relative" }}>
              <iframe
                src="https://player.vimeo.com/video/1177322691?badge=0&autopause=0&player_id=0&app_id=58479&playsinline=1&dnt=1"
                allow="autoplay; fullscreen; picture-in-picture; encrypted-media; clipboard-write"
                allowFullScreen
                style={{ position: "absolute", top: 0, left: 0, width: "100%", height: "100%" }}
                title="AI 創業家說明會"
              />
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.3 }}
            className="mt-6 mx-auto max-w-3xl"
          >
            <div className="relative overflow-hidden rounded-2xl border-2 border-pink-400/60 bg-gradient-to-r from-pink-50 via-rose-50 to-pink-50 p-5 sm:p-6 shadow-lg shadow-pink-500/10">
              <div className="absolute -top-8 -right-8 w-32 h-32 bg-pink-300/30 rounded-full blur-2xl pointer-events-none" />
              <div className="absolute -bottom-8 -left-8 w-32 h-32 bg-rose-300/30 rounded-full blur-2xl pointer-events-none" />
              <div className="relative flex flex-col sm:flex-row items-center gap-4 text-center sm:text-left">
                <div className="text-4xl sm:text-5xl shrink-0">🌸</div>
                <div className="flex-1">
                  <div className="inline-block px-2.5 py-0.5 rounded-full bg-pink-500 text-white text-[11px] font-bold mb-1.5 tracking-wide">
                    限時 2 週
                  </div>
                  <p className="text-base sm:text-lg font-black text-pink-700 leading-tight">
                    5 月母親節活動限定
                  </p>
                  <p className="text-sm sm:text-base text-pink-900/80 mt-1">
                    輸入優惠碼 <span className="inline-block px-2 py-0.5 mx-0.5 rounded-md bg-white border border-pink-300 font-mono font-bold text-pink-700">AI520</span> 折 <span className="font-bold">NT$ 889</span>
                  </p>
                  <p className="text-lg sm:text-xl font-black text-pink-600 mt-1.5">
                    實付僅 <span className="text-2xl sm:text-3xl">NT$ 5,999</span>
                    <span className="text-xs sm:text-sm font-normal text-pink-900/60 ml-2 line-through">原 6,888</span>
                  </p>
                </div>
              </div>
            </div>
          </motion.div>

          <div className="text-center mt-6">
            <button
              type="button"
              onClick={scrollToCheckout}
              className="group inline-flex items-center justify-center gap-2 px-8 py-4 rounded-xl font-black text-base sm:text-lg bg-gradient-to-r from-primary to-accent text-white shadow-lg shadow-primary/25 hover:shadow-xl hover:shadow-primary/40 transition-all hover:-translate-y-0.5"
            >
              <ShoppingCart className="w-5 h-5" />
              立即報名（套用 AI520 折 889）
              <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
            </button>
            <p className="text-xs text-muted-foreground mt-3">原價 NT$ 29,600 · 說明會限定 27 折 · 母親節再折 889</p>
          </div>
        </div>
      </section>

      <main>
        <CareerPainPointsSection />
        <MarketTruthSection />
        <CoursePreviewSection />
        <CurriculumSection />
        <ExclusiveResourcesSection />
        <InstructorSection />
        <PortfolioSection />
        <TestimonialsSection />
        <GuaranteeSection />
      </main>

      <div ref={checkoutRef} className="scroll-mt-4 border-t border-border bg-gradient-to-b from-muted/30 to-background">
        <Suspense
          fallback={
            <div className="min-h-[40vh] flex items-center justify-center">
              <div className="w-8 h-8 border-3 border-primary/30 border-t-primary rounded-full animate-spin" />
            </div>
          }
        >
          <Checkout />
        </Suspense>
      </div>

      <Footer />
      <VslFloatingBar onClick={scrollToCheckout} show={showBar} />
    </div>
  );
}
