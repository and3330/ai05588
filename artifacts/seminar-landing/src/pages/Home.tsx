import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  Play,
  Sparkles,
  Zap,
  Layers,
  ShoppingCart,
  ArrowRight,
  BookOpen,
  Globe,
  Flame,
  Check,
  Crown,
  Gift,
  GraduationCap,
} from "lucide-react";
import { Navbar } from "../components/Navbar";
import { TargetAudienceSection } from "../components/TargetAudienceSection";
import { CareerPainPointsSection } from "../components/CareerPainPointsSection";
import { NoPersonaSection } from "../components/NoPersonaSection";
import { MarketTruthSection } from "../components/MarketTruthSection";
import { CoursePreviewSection } from "../components/CoursePreviewSection";
import { InstructorSection } from "../components/InstructorSection";
import { MediaCoverageSection } from "../components/MediaCoverageSection";
import { PortfolioSection } from "../components/PortfolioSection";
import { TestimonialsSection } from "../components/TestimonialsSection";
import { StudentOutcomesSection } from "../components/StudentOutcomesSection";
import { CurriculumSection } from "../components/CurriculumSection";
import { ExclusiveResourcesSection } from "../components/ExclusiveResourcesSection";
import { ComparisonSection } from "../components/ComparisonSection";
import { GuaranteeSection } from "../components/GuaranteeSection";
import { RegisterSection } from "../components/RegisterSection";
import { FAQSection } from "../components/FAQSection";
import { LineCtaSection } from "../components/LineCtaSection";
import { Footer } from "../components/Footer";
import { PhilosophySection } from "../components/PhilosophySection";
import { SocialProofToast } from "../components/SocialProofToast";
import { tracking } from "../lib/tracking";

const VIMEO_ID = "1177363888";

const HIGHLIGHTS: {
  icon: typeof Sparkles;
  metric: string;
  metricLabel: string;
  title: string;
  desc: string;
  tag: string;
  gradient: string;
}[] = [
  {
    icon: Zap,
    metric: "17",
    metricLabel: "堂課",
    tag: "從 0 到上線的完整路徑",
    title: "從商業模式到自動賺錢系統，全部教完",
    desc: "不只是教 AI 工具，而是把「商業模式設計 → 無代碼建站 → 金流 → 自動客服 → 行銷」一條龍打包成你能直接執行的 SOP。",
    gradient: "from-orange-500/20 to-yellow-500/10",
  },
  {
    icon: Layers,
    metric: "$0",
    metricLabel: "工程師費用",
    tag: "完全不用寫程式",
    title: "Vibecoding 工作流，靠對話就能蓋出網站",
    desc: "用 Replit + AI 把「想法 → 上線網站」壓縮到 30 分鐘。會員、金流、後台、自動化全部點對點打通，省下動輒 6 位數的外包費。",
    gradient: "from-primary/20 to-accent/10",
  },
  {
    icon: Sparkles,
    metric: "24/7",
    metricLabel: "自動成交",
    tag: "AI 替你輪班的銷售員",
    title: "把客服、行銷、結帳全部交給 AI",
    desc: "ManyChat + LINE OA + GPT 自動回覆，半夜也能成交收款。學員實測一週多賺出一台 iPhone 的被動收入。",
    gradient: "from-purple-500/20 to-pink-500/10",
  },
  {
    icon: GraduationCap,
    metric: "1V1",
    metricLabel: "顧問支援",
    tag: "不是看完就丟給你",
    title: "ANDY 老師親自看你的系統，給你下一步",
    desc: "課程持續更新、社群終身存取，遇到卡關直接問老師。從業界導師到創業教練，你不會一個人摸索。",
    gradient: "from-emerald-500/20 to-teal-500/10",
  },
];

interface PlanCard {
  code: string;
  title: string;
  price: number;
  originalPrice?: number;
  badge?: string;
  desc: string;
  cta: string;
  href: string;
  features: string[];
  primary?: boolean;
}

const PLANS: PlanCard[] = [
  {
    code: "full",
    title: "AI 創業家完整課程",
    price: 6888,
    originalPrice: 29600,
    badge: "省 NT$22,712",
    desc: "17 堂完整課程 + 自動賺錢系統建置 + 1V1 顧問 + 終身社群",
    cta: "立即購買，馬上開始",
    href: "/checkout",
    primary: true,
    features: [
      "17 堂完整影音課程",
      "AI 自動賺錢系統全套建置",
      "所有素材包免費贈送",
      "專屬學員社群終身存取",
      "ANDY 老師親自技術支援",
      "課程持續更新",
      "1V1 專屬顧問服務",
    ],
  },
  {
    code: "seminar",
    title: "先聽免費說明會",
    price: 0,
    badge: "說明會限定隱藏優惠",
    desc: "50 分鐘線上直播，現場示範系統搭建，會後拿最低價",
    cta: "先免費聽說明會",
    href: "#register",
    features: [
      "50 分鐘線上直播",
      "AI 創業家完整藍圖",
      "現場示範系統搭建",
      "說明會獨享隱藏優惠價",
      "所有素材包全部贈送",
    ],
  },
];

function CourseSidebar({ selectedCode, onSelect }: { selectedCode: string; onSelect: (code: string) => void }) {
  const selected = PLANS.find((p) => p.code === selectedCode) || PLANS[0];

  return (
    <div className="rounded-2xl border-2 border-primary/30 bg-card overflow-hidden shadow-xl shadow-primary/10">
      <div className="p-5 sm:p-6 bg-gradient-to-br from-primary/10 to-accent/5 border-b border-border">
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-primary/15 text-primary text-[11px] font-bold mb-2">
          <Crown className="w-3.5 h-3.5" />
          AI 創業家｜主課程方案
        </div>
        <p className="text-xs text-muted-foreground leading-relaxed">
          用 AI 把一個想法變成可以實際營運、產生收入的事業。
        </p>
      </div>

      <div className="p-5 sm:p-6 space-y-2.5 border-b border-border">
        <p className="text-xs font-bold text-muted-foreground mb-1">選擇方案</p>
        {PLANS.map((p) => {
          const isSel = p.code === selectedCode;
          return (
            <button
              key={p.code}
              type="button"
              onClick={() => onSelect(p.code)}
              className={`w-full text-left rounded-xl border-2 p-3 transition-all ${
                isSel ? "border-primary bg-primary/5" : "border-border hover:border-primary/40"
              }`}
            >
              <div className="flex items-start justify-between gap-2 mb-1.5">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-bold text-sm leading-tight">{p.title}</span>
                    {p.badge && (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-red-500/10 text-red-500">
                        {p.badge}
                      </span>
                    )}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-base font-black text-primary">
                    {p.price > 0 ? `$${p.price.toLocaleString()}` : "免費"}
                  </div>
                  {p.originalPrice && (
                    <div className="text-[10px] text-muted-foreground line-through">
                      ${p.originalPrice.toLocaleString()}
                    </div>
                  )}
                </div>
              </div>
              <p className="text-[11px] text-muted-foreground leading-snug">{p.desc}</p>
            </button>
          );
        })}
      </div>

      <div className="p-5 sm:p-6 space-y-4">
        <a
          href={selected.href}
          onClick={() => tracking.clickCheckout(`home_sidebar_${selected.code}`)}
          className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-3 rounded-xl font-black text-sm bg-gradient-to-r from-primary to-accent text-white shadow-lg shadow-primary/25 hover:shadow-xl hover:shadow-primary/40 hover:-translate-y-0.5 transition-all"
        >
          <ShoppingCart className="w-4 h-4" />
          {selected.cta}
          <ArrowRight className="w-4 h-4" />
        </a>

        {selected.features.length > 0 && (
          <ul className="space-y-1.5 pt-3 border-t border-border">
            {selected.features.map((f) => (
              <li key={f} className="flex gap-1.5 text-xs text-muted-foreground">
                <Check className="w-3.5 h-3.5 text-primary shrink-0 mt-0.5" />
                <span>{f}</span>
              </li>
            ))}
          </ul>
        )}

        <div className="pt-3 border-t border-border text-[11px] text-muted-foreground space-y-1">
          <p className="flex items-center gap-1.5">
            <Gift className="w-3.5 h-3.5 text-primary" />
            7 天內不滿意全額退費
          </p>
          <p className="flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-primary" />
            約 HK$1,950 / MYR 1,110 / SGD 335
          </p>
        </div>
      </div>
    </div>
  );
}

export default function Home() {
  const mainRef = useRef<HTMLElement>(null);
  const [selectedCode, setSelectedCode] = useState<string>("full");
  const selected = PLANS.find((p) => p.code === selectedCode) || PLANS[0];

  useEffect(() => {
    const thresholds = [25, 50, 75, 100];
    const fired = new Set<number>();

    function onScroll() {
      const docH = document.documentElement.scrollHeight - window.innerHeight;
      if (docH <= 0) return;
      const pct = Math.round((window.scrollY / docH) * 100);
      for (const t of thresholds) {
        if (pct >= t && !fired.has(t)) {
          fired.add(t);
          tracking.scrollDepth(t);
        }
      }
    }

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <div className="min-h-screen bg-background text-foreground selection:bg-primary/30 selection:text-primary-foreground">
      <Navbar />
      <main ref={mainRef}>
        {/* ===== Hero + Sidebar (ai-video template) ===== */}
        <div className="relative">
          <div className="absolute inset-x-0 top-0 h-[900px] bg-gradient-to-b from-primary/5 via-background to-background pointer-events-none" />
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[700px] h-[700px] bg-primary/10 rounded-full blur-[150px] pointer-events-none" />
          <div className="container mx-auto px-3 sm:px-6 lg:px-8 max-w-[1400px] relative">
            <div className="grid lg:grid-cols-[1fr_380px] gap-6 lg:gap-10 items-start pt-20 sm:pt-24 lg:pt-28 pb-14">
              {/* Left column: hero + highlights */}
              <div className="min-w-0">
                {/* Hero */}
                <section className="pb-6 sm:pb-8">
                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.6 }}
                    className="mb-6"
                  >
                    <div className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-1 sm:py-1.5 rounded-full bg-primary/10 border border-primary/20 text-primary text-[11px] sm:text-xs font-bold mb-3 sm:mb-4">
                      <Play className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                      AI 創業家｜17 堂完整課程 · 無代碼建站
                    </div>
                    <h1 className="text-[26px] leading-[1.15] sm:text-3xl md:text-5xl font-black mb-3 sm:leading-tight">
                      用 AI 打造你的
                      <br className="md:hidden" />
                      <span className="bg-gradient-to-r from-primary via-accent to-primary bg-clip-text text-transparent">
                        {" "}第一個自動賺錢系統
                      </span>
                    </h1>
                    <p className="text-sm sm:text-lg text-muted-foreground leading-relaxed">
                      不用寫程式、不用懂技術。從商業模式、無代碼建站、金流串接到 AI 自動成交，
                      一個人就能蓋出可以實際營運、24 小時自動收錢的事業。
                    </p>
                  </motion.div>

                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.6, delay: 0.15 }}
                    className="rounded-2xl overflow-hidden shadow-2xl shadow-primary/20 border-4 border-primary/40 ring-4 ring-primary/10 bg-black"
                  >
                    <div style={{ padding: "56.25% 0 0 0", position: "relative" }}>
                      <iframe
                        src={`https://player.vimeo.com/video/${VIMEO_ID}?badge=0&autopause=0&playsinline=1&dnt=1`}
                        allow="autoplay; fullscreen; picture-in-picture; encrypted-media; clipboard-write"
                        allowFullScreen
                        style={{ position: "absolute", top: 0, left: 0, width: "100%", height: "100%" }}
                        title="AI 創業家課程介紹"
                      />
                    </div>
                  </motion.div>

                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.5, delay: 0.25 }}
                    className="mt-4 sm:mt-5 grid grid-cols-2 gap-2 sm:gap-3"
                  >
                    <div className="flex items-center gap-2 sm:gap-3 px-3 sm:px-4 py-2.5 sm:py-3 rounded-xl bg-card border-2 border-primary/30">
                      <BookOpen className="w-4 h-4 sm:w-5 sm:h-5 text-primary shrink-0" />
                      <div className="min-w-0">
                        <p className="text-[10px] sm:text-xs text-muted-foreground">課程形式</p>
                        <p className="text-xs sm:text-sm font-bold truncate">17 堂完整影音 + 直播</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 sm:gap-3 px-3 sm:px-4 py-2.5 sm:py-3 rounded-xl bg-card border-2 border-accent/30">
                      <Globe className="w-4 h-4 sm:w-5 sm:h-5 text-accent shrink-0" />
                      <div className="min-w-0">
                        <p className="text-[10px] sm:text-xs text-muted-foreground">學員社群</p>
                        <p className="text-xs sm:text-sm font-bold truncate">終身存取 + 1V1 顧問</p>
                      </div>
                    </div>
                  </motion.div>

                  {/* Mobile-only mini pricing card */}
                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.5, delay: 0.3 }}
                    className="lg:hidden mt-4 rounded-2xl border-2 border-primary/40 bg-gradient-to-br from-primary/10 via-card to-accent/10 p-4 shadow-xl shadow-primary/10"
                  >
                    <div className="flex items-end justify-between gap-3 mb-3">
                      <div>
                        <p className="text-[10px] font-bold text-muted-foreground">主課程優惠價</p>
                        <div className="flex items-baseline gap-1.5 mt-0.5">
                          <span className="text-2xl font-black text-primary leading-none">
                            NT$ {PLANS[0].price.toLocaleString()}
                          </span>
                          {PLANS[0].originalPrice && (
                            <span className="text-xs line-through text-muted-foreground">
                              {PLANS[0].originalPrice.toLocaleString()}
                            </span>
                          )}
                        </div>
                      </div>
                      {PLANS[0].badge && (
                        <span className="px-2 py-1 rounded-md bg-red-500/15 text-red-500 text-[11px] font-black whitespace-nowrap">
                          {PLANS[0].badge}
                        </span>
                      )}
                    </div>
                    <a
                      href={PLANS[0].href}
                      onClick={() => tracking.clickCheckout("home_mobile_mini")}
                      className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-3 rounded-xl font-black text-sm bg-gradient-to-r from-primary to-accent text-white shadow-lg shadow-primary/25"
                    >
                      <ShoppingCart className="w-4 h-4" />
                      立即查看方案 / 結帳
                      <ArrowRight className="w-4 h-4" />
                    </a>
                  </motion.div>
                </section>

                {/* Highlights */}
                <section className="py-7 sm:py-10">
                  <div className="mb-5 sm:mb-7 text-center sm:text-left">
                    <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gradient-to-r from-orange-500/15 via-red-500/15 to-orange-500/15 border border-orange-500/40 text-orange-700 dark:text-orange-300 text-[11px] sm:text-xs font-black mb-3">
                      <Flame className="w-3.5 h-3.5" />
                      別人不會教你的 4 大殺手級內容
                    </div>
                    <h2 className="text-2xl sm:text-3xl lg:text-4xl font-black leading-tight">
                      上完這套課程，你能做到
                      <br className="sm:hidden" />
                      <span className="bg-gradient-to-r from-primary via-accent to-primary bg-clip-text text-transparent">
                        {" "}市面 90% 的人做不到的事
                      </span>
                    </h2>
                    <p className="text-sm sm:text-base text-muted-foreground mt-2 leading-relaxed">
                      不是教你「會用 AI」，而是教你「靠 AI 賺錢」—— 每個技術都對應一個能立即變現的真實商業場景。
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
                    {HIGHLIGHTS.map((h, i) => (
                      <motion.div
                        key={h.title}
                        initial={{ opacity: 0, y: 24 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true, margin: "-50px" }}
                        transition={{ duration: 0.5, delay: i * 0.08 }}
                        className={`group relative p-5 sm:p-6 rounded-2xl bg-gradient-to-br ${h.gradient} via-card border-2 border-border hover:border-primary/50 hover:shadow-2xl hover:shadow-primary/10 hover:-translate-y-1 transition-all overflow-hidden`}
                      >
                        <div className="absolute top-3 right-3 w-8 h-8 rounded-full bg-card border-2 border-primary/30 flex items-center justify-center text-xs font-black text-primary opacity-60 group-hover:opacity-100 transition-opacity">
                          0{i + 1}
                        </div>
                        <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-primary to-accent flex items-center justify-center mb-3 shadow-lg shadow-primary/30">
                          <h.icon className="w-5 h-5 text-white" />
                        </div>
                        <div className="flex items-baseline gap-1 mb-2">
                          <span className="text-3xl font-black bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
                            {h.metric}
                          </span>
                          <span className="text-xs text-muted-foreground font-bold">{h.metricLabel}</span>
                        </div>
                        <p className="text-[10px] sm:text-xs font-bold text-primary mb-1.5 uppercase tracking-wider">
                          {h.tag}
                        </p>
                        <h3 className="text-base sm:text-lg font-black mb-1.5 leading-snug">{h.title}</h3>
                        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">{h.desc}</p>
                      </motion.div>
                    ))}
                  </div>
                </section>

                {/* ===== Remaining sections, kept inside the left column so the sidebar stays beside them ===== */}
                <div className="-mx-3 sm:-mx-6 lg:mx-0 [&_section]:!py-10 sm:[&_section]:!py-14 [&_section]:!min-h-0">
                  <TargetAudienceSection />
                  <CareerPainPointsSection />
                  <NoPersonaSection />
                  <PhilosophySection />
                  <MarketTruthSection />
                  <CoursePreviewSection />
                  <InstructorSection />
                  <MediaCoverageSection />
                  <PortfolioSection />
                  <StudentOutcomesSection />
                  <CurriculumSection />
                  <ExclusiveResourcesSection />
                  <TestimonialsSection />
                  <ComparisonSection />
                  <GuaranteeSection />
                  <RegisterSection />
                  <FAQSection />
                  <LineCtaSection />
                </div>
              </div>

              {/* Right column: sticky sidebar with its own internal scroll so all info stays reachable */}
              <aside className="hidden lg:block">
                <div className="sticky top-6 max-h-[calc(100vh-3rem)] overflow-y-auto pr-1 [scrollbar-width:thin]">
                  <CourseSidebar selectedCode={selectedCode} onSelect={setSelectedCode} />
                </div>
              </aside>
            </div>
          </div>
        </div>
      </main>
      <Footer />
      <SocialProofToast action="報名說明會" />

      {/* Mobile floating CTA */}
      <div className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-background/95 backdrop-blur-md border-t border-border shadow-2xl shadow-primary/10">
        <div className="container mx-auto px-3 py-2.5 flex items-center gap-2">
          <div className="flex-1 min-w-0">
            <p className="text-[10px] text-muted-foreground leading-none">主課程優惠價</p>
            <p className="text-base font-black text-primary leading-tight tabular-nums">
              NT$ {selected.price > 0 ? selected.price.toLocaleString() : "免費"}
              {selected.originalPrice && (
                <span className="ml-1.5 text-[10px] text-muted-foreground line-through font-normal">
                  {selected.originalPrice.toLocaleString()}
                </span>
              )}
            </p>
          </div>
          <a
            href={selected.href}
            onClick={() => tracking.clickCheckout("home_mobile_floating")}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl font-black text-xs bg-gradient-to-r from-primary to-accent text-white shadow-lg shadow-primary/25"
          >
            <ShoppingCart className="w-4 h-4" />
            立即查看
            <ArrowRight className="w-4 h-4" />
          </a>
        </div>
      </div>
    </div>
  );
}
