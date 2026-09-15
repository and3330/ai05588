import { useEffect, useRef, lazy, Suspense } from "react";
import { motion } from "framer-motion";
import {
  Play,
  Sparkles,
  Zap,
  Layers,
  BookOpen,
  Globe,
  Flame,
  GraduationCap,
} from "lucide-react";
import { Navbar } from "../components/Navbar";
import { PriceIncreaseBanner } from "../components/PriceIncreaseBanner";
import { Footer } from "../components/Footer";
import { SocialProofToast } from "../components/SocialProofToast";
import { DeferredVimeo } from "../components/DeferredVimeo";
import { IntroVideo } from "../components/IntroVideo";
import { FreeSeminarCard } from "../components/FreeSeminarCard";
import { tracking } from "../lib/tracking";

const TargetAudienceSection = lazy(() => import("../components/TargetAudienceSection").then((m) => ({ default: m.TargetAudienceSection })));
const CareerPainPointsSection = lazy(() => import("../components/CareerPainPointsSection").then((m) => ({ default: m.CareerPainPointsSection })));
const MarketTruthSection = lazy(() => import("../components/MarketTruthSection").then((m) => ({ default: m.MarketTruthSection })));
const CoursePreviewSection = lazy(() => import("../components/CoursePreviewSection").then((m) => ({ default: m.CoursePreviewSection })));
const InstructorSection = lazy(() => import("../components/InstructorSection").then((m) => ({ default: m.InstructorSection })));
const MediaCoverageSection = lazy(() => import("../components/MediaCoverageSection").then((m) => ({ default: m.MediaCoverageSection })));
const PortfolioSection = lazy(() => import("../components/PortfolioSection").then((m) => ({ default: m.PortfolioSection })));
const TestimonialsSection = lazy(() => import("../components/TestimonialsSection").then((m) => ({ default: m.TestimonialsSection })));
const StudentOutcomesSection = lazy(() => import("../components/StudentOutcomesSection").then((m) => ({ default: m.StudentOutcomesSection })));
const CurriculumSection = lazy(() => import("../components/CurriculumSection").then((m) => ({ default: m.CurriculumSection })));
const ExclusiveResourcesSection = lazy(() => import("../components/ExclusiveResourcesSection").then((m) => ({ default: m.ExclusiveResourcesSection })));
const RegisterSection = lazy(() => import("../components/RegisterSection").then((m) => ({ default: m.RegisterSection })));
const FAQSection = lazy(() => import("../components/FAQSection").then((m) => ({ default: m.FAQSection })));
const LineCtaSection = lazy(() => import("../components/LineCtaSection").then((m) => ({ default: m.LineCtaSection })));

const HOME_VIDEO_CASES = [
  { id: "1193729748", label: "AI 創業家課程介紹" },
  { id: "1177322691", label: "完整說明會重播" },
  { id: "1193729748", label: "收入系統完整解析" },
  { id: "1177322691", label: "課程內容與學習方式" },
];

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

export default function Home() {
  const mainRef = useRef<HTMLElement>(null);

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
      <PriceIncreaseBanner
        source="home"
        onCtaClick={() =>
          document.getElementById("register")?.scrollIntoView({ behavior: "smooth", block: "start" })
        }
      />
      <Navbar />
      <main ref={mainRef} style={{ paddingTop: "calc(84px + var(--price-banner-h, 0px))" }}>
        {/* ===== Full-width banner, then content + registration ===== */}
        {/* 裝飾光暈的 overflow-hidden 只能包在這層獨立背景容器，不可放在右側
            sticky 方案欄的祖先元素上，否則 sticky 會失效（無法浮動跟隨）。 */}
        <div className="relative">
          <div className="absolute inset-0 overflow-hidden pointer-events-none">
            <div className="absolute inset-x-0 top-0 h-[900px] bg-gradient-to-b from-primary/5 via-background to-background" />
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[700px] h-[700px] bg-primary/10 rounded-full blur-[150px]" />
          </div>
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 0.6 }}
                    className="w-full min-w-0 relative overflow-hidden"
                    style={{ containerType: "inline-size" }}
                    data-testid="home-full-width-banner"
                  >
                    <img
                      src="https://ictapro.b-cdn.net/ChatGPT%20Image%202026%E5%B9%B46%E6%9C%8829%E6%97%A5%20%E4%B8%8B%E5%8D%8809_39_14.png"
                      alt="AI 創業家｜AI大學|AI University 課程橫幅"
                      width={1200}
                      height={630}
                      decoding="async"
                      fetchPriority="high"
                      className="w-full h-auto block"
                    />
                    <span aria-hidden="true" className="absolute left-[21%] top-[5.8%] flex h-[6.5%] w-[25%] items-center bg-[#020719] text-[1.65cqw] font-bold text-[#f4e6bd] whitespace-nowrap">
                      AI大學|AI University
                    </span>
                    <span aria-hidden="true" className="absolute left-[3.2%] top-[14%] flex h-[10%] w-[47%] items-center bg-[#020719] text-[3.8cqw] font-black text-[#fff4d7] whitespace-nowrap">
                      AI大學|AI University
                    </span>
                  </motion.div>

          <div className="container mx-auto px-3 sm:px-6 lg:px-8 max-w-[1400px] relative">
            <div className="grid lg:grid-cols-[1fr_380px] gap-6 lg:gap-10 lg:items-stretch pt-6 lg:pt-10 pb-14">
              {/* Below the banner: introduction on the left, registration on the right. */}
              <div className="min-w-0" data-testid="home-course-introduction">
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
                      用 Vibe Coding AI 打造你的
                      <br className="md:hidden" />
                      <span className="bg-gradient-to-r from-primary via-accent to-primary bg-clip-text text-transparent">
                        {" "}第一個自動賺錢系統
                      </span>
                    </h1>
                    <p className="text-sm sm:text-lg text-muted-foreground leading-relaxed">
                      用 Vibe Coding 無代碼寫程式，不用懂技術。從商業模式、無代碼建站、金流串接到 AI 自動成交，
                      一個人就能蓋出可以實際營運、24 小時自動收錢的事業。
                    </p>
                  </motion.div>

                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.6, delay: 0.15 }}
                    className="min-w-0"
                  >
                    <IntroVideo />
                    <div className="flex gap-4 overflow-x-auto pb-5 snap-x snap-mandatory [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                      {HOME_VIDEO_CASES.map((video) => (
                        <div key={`${video.id}-${video.label}`} className="w-48 sm:w-52 md:w-56 shrink-0 snap-start">
                          <div className="rounded-2xl overflow-hidden shadow-xl shadow-primary/10 border-2 border-border hover:border-primary/50 hover:-translate-y-1 transition-all duration-300 bg-black">
                            <DeferredVimeo videoId={video.id} title={video.label} />
                          </div>
                          <h3 className="mt-3 text-sm font-bold text-center text-foreground line-clamp-1">
                            {video.label}
                          </h3>
                        </div>
                      ))}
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
                  <Suspense fallback={<div className="min-h-[40vh]" />}>
                    <TargetAudienceSection />
                    <CareerPainPointsSection />
                    <MarketTruthSection />
                    <CoursePreviewSection />
                    <InstructorSection />
                    <MediaCoverageSection />
                    <PortfolioSection />
                    <StudentOutcomesSection />
                    <CurriculumSection />
                    <ExclusiveResourcesSection />
                    <TestimonialsSection />
                    <RegisterSection freeExperience />
                    <FAQSection />
                    <LineCtaSection />
                  </Suspense>
                </div>
              </div>

              {/* Desktop sidebar only; mobile uses the registration card below the content. */}
              <aside className="hidden lg:block lg:h-full" data-testid="home-registration-sidebar">
                <div className="lg:sticky lg:top-24 lg:max-h-[calc(100vh-8rem)] lg:overflow-y-auto lg:pb-6">
                  <FreeSeminarCard />
                </div>
              </aside>
            </div>
          </div>
        </div>
      </main>
      <Footer />
      <SocialProofToast action="報名說明會" />

    </div>
  );
}
