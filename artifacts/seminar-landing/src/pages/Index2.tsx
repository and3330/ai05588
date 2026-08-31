import { useEffect, useState, lazy, Suspense } from "react";
import { Link } from "wouter";
import { Play, Flame, ArrowRight, Check, Gift, Crown, ShoppingCart } from "lucide-react";
import { tracking } from "../lib/tracking";
import { SocialProofToast } from "../components/SocialProofToast";
import { useCountdownTimer, CountdownTimerCompact, SEMINAR_PRICE_AFTER } from "../components/CountdownTimer";
import { Navbar } from "../components/Navbar";
import { Footer } from "../components/Footer";

const InstructorSection = lazy(() => import("../components/InstructorSection").then((m) => ({ default: m.InstructorSection })));
const PortfolioSection = lazy(() => import("../components/PortfolioSection").then((m) => ({ default: m.PortfolioSection })));
const TestimonialsSection = lazy(() => import("../components/TestimonialsSection").then((m) => ({ default: m.TestimonialsSection })));
const StudentOutcomesSection = lazy(() => import("../components/StudentOutcomesSection").then((m) => ({ default: m.StudentOutcomesSection })));
const CurriculumSection = lazy(() => import("../components/CurriculumSection").then((m) => ({ default: m.CurriculumSection })));

function VideoPlayer({ videoId, title, aspect = "16:9" }: { videoId: string, title?: string, aspect?: "16:9" | "9:16" | "fill" }) {
  const [active, setActive] = useState(false);
  const [thumbnail, setThumbnail] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    fetch(`https://vimeo.com/api/oembed.json?url=https://vimeo.com/${videoId}`)
      .then(r => r.json())
      .then(d => {
        if (mounted && d && d.thumbnail_url) {
          setThumbnail(d.thumbnail_url.replace(/_[a-zA-Z0-9x]+/, "_720x"));
        }
      })
      .catch(() => {});
    return () => { mounted = false; };
  }, [videoId]);

  const padding = aspect === "16:9" ? "56.25%" : aspect === "9:16" ? "177.78%" : "0";
  
  const content = active ? (
    <iframe
      src={`https://player.vimeo.com/video/${videoId}?badge=0&autopause=0&playsinline=1&dnt=1&autoplay=1`}
      allow="autoplay; fullscreen; picture-in-picture; encrypted-media; clipboard-write"
      allowFullScreen
      style={{ position: "absolute", top: 0, left: 0, width: "100%", height: "100%" }}
      title={title}
    />
  ) : (
    <button
      type="button"
      onClick={() => setActive(true)}
      className="absolute inset-0 w-full h-full bg-black group flex items-center justify-center overflow-hidden"
    >
      {thumbnail ? (
         <img src={thumbnail} alt={title || ""} className="absolute inset-0 w-full h-full object-cover opacity-90 group-hover:opacity-100 transition-opacity" />
      ) : (
         <div className="absolute inset-0 bg-gradient-to-br from-primary/30 via-black to-accent/30" />
      )}
      <span className="relative z-10 flex items-center justify-center w-14 h-14 rounded-full bg-white/95 shadow-2xl shadow-black/40 group-hover:scale-110 transition-transform">
        <Play className="w-6 h-6 text-primary translate-x-0.5" fill="currentColor" />
      </span>
    </button>
  );

  if (aspect === "fill") {
    return <div className="absolute inset-0 w-full h-full">{content}</div>;
  }

  return (
    <div style={{ padding: `${padding} 0 0 0`, position: "relative" }}>
      {content}
    </div>
  );
}

function Index2Sidebar() {
  const [selectedCode, setSelectedCode] = useState<"full" | "seminar">("full");
  const remaining = useCountdownTimer();
  const priceExpired = remaining !== null && remaining <= 0;
  const currentPrice = priceExpired ? SEMINAR_PRICE_AFTER : 6888;
  const originalPrice = 29600;
  const plans = [
    {
      code: "full" as const,
      title: "AI 創業家完整課程",
      price: `$${currentPrice.toLocaleString()}`,
      originalPrice: `$${originalPrice.toLocaleString()}`,
      badge: `省 NT$${(originalPrice - currentPrice).toLocaleString()}`,
      description: "17 堂完整課程＋自動賺錢系統建置＋1V1 顧問＋終身社群",
      cta: "立即購買，馬上開始",
      href: "/checkout?src=index2",
      features: [
        "17 堂完整影音課程",
        "AI 自動賺錢系統全套建置",
        "所有素材包免費贈送",
        "專屬學員社群終身存取",
        "ANDY 老師親自技術支援",
      ],
    },
    {
      code: "seminar" as const,
      title: "先聽免費說明會",
      price: "免費",
      badge: "說明會限定隱藏優惠",
      description: "30 分鐘線上直播，現場示範系統搭建，會後拿最低價",
      cta: "先免費聽說明會",
      href: "/#register",
      features: [
        "30 分鐘線上直播",
        "AI 創業家完整藍圖",
        "現場示範系統搭建",
        "說明會獨享隱藏優惠價",
        "所有素材包全部贈送",
      ],
    },
  ];
  const selected = plans.find((plan) => plan.code === selectedCode) ?? plans[0];

  return (
    <div className="rounded-2xl border-2 border-primary/30 bg-card overflow-hidden shadow-xl shadow-primary/10">
      <div className="p-5 sm:p-6 bg-gradient-to-br from-primary/10 to-accent/5 border-b border-border relative overflow-hidden">
        <div className="absolute top-0 right-0 w-32 h-32 bg-primary/15 blur-[50px] -mr-10 -mt-10 pointer-events-none" />

        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-primary/15 text-primary text-[11px] font-bold mb-3 relative z-10">
          <Crown className="w-3.5 h-3.5" />
          AI 創業家｜完整藍圖
        </div>

        <h2 className="text-xl sm:text-2xl font-black text-foreground mb-2 relative z-10">
          包含 17 堂實戰課程、自動化系統建置 S.O.P
        </h2>
        <p className="text-xs text-muted-foreground leading-relaxed mb-4 relative z-10">
          以及所有高轉換率模板與 1V1 專屬顧問指導。
        </p>
      </div>

      <div className="p-5 sm:p-6 space-y-3 border-b border-border">
        <CountdownTimerCompact remaining={remaining} />
        <p className="text-xs font-bold text-muted-foreground">選擇方案</p>
        {plans.map((plan) => {
          const selectedPlan = plan.code === selectedCode;
          return (
            <button
              key={plan.code}
              type="button"
              onClick={() => setSelectedCode(plan.code)}
              className={`w-full text-left rounded-xl border-2 p-3 transition-all ${
                selectedPlan
                  ? "border-primary bg-primary/5 shadow-sm shadow-primary/10"
                  : "border-border hover:border-primary/40"
              }`}
              aria-pressed={selectedPlan}
            >
              <div className="flex items-start justify-between gap-2 mb-1.5">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-bold text-sm leading-tight">{plan.title}</span>
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-red-500/10 text-red-500">
                      {plan.badge}
                    </span>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-base font-black text-primary">{plan.price}</div>
                  {plan.originalPrice && (
                    <div className="text-[10px] text-muted-foreground line-through">
                      {plan.originalPrice}
                    </div>
                  )}
                </div>
              </div>
              <p className="text-[11px] text-muted-foreground leading-snug">
                {plan.description}
              </p>
            </button>
          );
        })}
      </div>

      <div className="p-5 sm:p-6 space-y-4">
        <a
          href={selected.href}
          onClick={() => tracking.clickCheckout(`index2_sidebar_${selected.code}`)}
          className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-3 sm:py-4 rounded-xl font-black text-sm sm:text-base bg-gradient-to-r from-primary to-accent text-white shadow-lg shadow-primary/25 hover:shadow-xl hover:shadow-primary/40 hover:-translate-y-0.5 transition-all"
        >
          {selected.code === "full" ? (
            <ShoppingCart className="w-5 h-5" />
          ) : (
            <Flame className="w-5 h-5" />
          )}
          {selected.cta}
          <ArrowRight className="w-5 h-5" />
        </a>
        
        <ul className="space-y-2 pt-3 border-t border-border">
          {selected.features.map((f) => (
            <li key={f} className="flex gap-1.5 text-xs text-muted-foreground">
              <Check className="w-3.5 h-3.5 text-primary shrink-0 mt-0.5" />
              <span>{f}</span>
            </li>
          ))}
        </ul>

        <div className="pt-3 border-t border-border text-[11px] text-muted-foreground flex flex-col gap-1.5">
          <p className="flex items-center justify-center gap-1.5">
            <Gift className="w-3.5 h-3.5 text-primary" /> 7 天內符合條件可退費
          </p>
          <p className="text-center">已有 200+ 位學員加入</p>
        </div>
      </div>
    </div>
  );
}

function FloatingCta() {
  const remaining = useCountdownTimer();
  const priceExpired = remaining !== null && remaining <= 0;
  const currentPrice = priceExpired ? SEMINAR_PRICE_AFTER : 6888;

  function formatTime(ms: number | null) {
    if (ms === null || ms <= 0) return "00:00:00";
    const totalSeconds = Math.floor(ms / 1000);
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    return `${hours.toString().padStart(2, "0")}:${minutes.toString().padStart(2, "0")}:${seconds.toString().padStart(2, "0")}`;
  }

  return (
    <div className="fixed bottom-0 left-0 right-0 z-50 lg:hidden pb-[env(safe-area-inset-bottom)]">
      <div className="bg-background/95 backdrop-blur-xl border-t border-border shadow-[0_-10px_40px_rgba(0,0,0,0.1)]">
        <div className="container mx-auto px-4 py-3">
          <div className="flex items-center justify-between gap-4">
            <div className="flex flex-col min-w-[70px]">
              <span className="text-primary text-[10px] font-bold uppercase tracking-wider mb-0.5">優惠倒數</span>
              <div className="text-foreground font-mono font-black text-sm tracking-widest bg-muted px-2 py-0.5 rounded text-center border border-border">
                {formatTime(remaining)}
              </div>
            </div>
            <Link 
              href="/checkout?src=index2" 
              onClick={() => tracking.clickCheckout("index2_floating")} 
              className="flex-1 bg-gradient-to-r from-primary to-accent text-white font-black text-center py-3 rounded-xl text-sm shadow-lg shadow-primary/25 active:scale-95 transition-transform flex items-center justify-center gap-2"
            >
              報名 NT${currentPrice.toLocaleString()}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function Index2() {
  useEffect(() => {
    tracking.viewContent("index2_landing");
  }, []);

  return (
    <div className="min-h-screen bg-background text-foreground selection:bg-primary/30 selection:text-primary-foreground overflow-x-hidden">
      <Navbar />

      <main className="pb-24">
        {/* 1 Hero Banner */}
        <section className="w-full bg-background pt-16 md:pt-20">
          <img
            src="/images/hero-banner.jpg"
            alt="2026 Nocoding AI 大課：用 AI 打造第一個賺錢的收入系統"
            className="block w-full h-auto max-w-full"
          />
        </section>

        {/* 2 Main Content */}
        <div className="relative">
          {/* Background effects matching Home */}
          <div className="absolute inset-0 overflow-hidden pointer-events-none">
            <div className="absolute inset-x-0 top-0 h-[900px] bg-gradient-to-b from-primary/5 via-background to-background" />
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[700px] h-[700px] bg-primary/10 rounded-full blur-[150px]" />
          </div>

          <div className="container mx-auto px-4 sm:px-6 lg:px-8 max-w-[1400px] relative mt-12 md:mt-16">
            <div className="grid lg:grid-cols-[1fr_380px] gap-8 lg:gap-12 lg:items-start">
              
              {/* Left Column */}
              <div className="min-w-0 space-y-12 md:space-y-16 lg:order-1">

                <div>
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
                </div>

                {/* 2a Video Card */}
                <div className="rounded-2xl border border-border overflow-hidden bg-card shadow-xl shadow-primary/5">
                  <div className="p-4 flex items-center gap-3 border-b border-border bg-gradient-to-br from-primary/5 to-accent/5">
                    <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center border border-primary/20 shrink-0">
                      <img src="/logo-nobg.png" alt="Andy" className="w-6 h-6 object-contain" />
                    </div>
                    <div>
                      <h3 className="text-foreground font-bold text-sm">ANDY 老師</h3>
                      <p className="text-muted-foreground text-xs">Nocoding AI 大學</p>
                    </div>
                  </div>
                  <VideoPlayer videoId="1193729748" title="AI 創業家課程介紹" aspect="16:9" />
                </div>

                {/* 2b Video wall (AI 影片精選) */}
                <div>
                  <div className="flex items-center gap-2 mb-6">
                    <Flame className="w-6 h-6 text-orange-500" />
                    <h2 className="text-2xl md:text-3xl font-black text-foreground">AI 創業家影片精選</h2>
                  </div>
                  <div className="flex gap-4 overflow-x-auto pb-6 snap-x snap-mandatory [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                    {[
                      { id: "1177322691", label: "完整說明會重播" },
                      { id: "1193729748", label: "AI 創業家課程介紹" },
                      { id: "1177322691", label: "收入系統完整解析" },
                      { id: "1193729748", label: "課程內容與學習方式" },
                    ].map((v, i) => (
                      <div key={i} className="w-48 md:w-56 shrink-0 snap-start">
                        <div className="aspect-[9/16] rounded-xl overflow-hidden relative border-2 border-border hover:border-primary/50 hover:-translate-y-1 transition-all duration-300 shadow-lg shadow-primary/5 bg-black">
                          <VideoPlayer videoId={v.id} title={v.label} aspect="fill" />
                        </div>
                        <h4 className="mt-3 text-foreground font-bold text-sm text-center line-clamp-1">{v.label}</h4>
                      </div>
                    ))}
                  </div>
                </div>

                {/* 2c Reused Sections from Home */}
                <div className="-mx-4 sm:-mx-6 lg:mx-0 [&_section]:!py-12 sm:[&_section]:!py-16 [&_section]:!min-h-0">
                  <Suspense fallback={<div className="min-h-[40vh] flex items-center justify-center"><div className="w-8 h-8 rounded-full border-4 border-primary/20 border-t-primary animate-spin" /></div>}>
                    <InstructorSection />
                    <PortfolioSection />
                    <TestimonialsSection />
                    <StudentOutcomesSection />
                    <CurriculumSection />
                  </Suspense>
                </div>

              </div>

              {/* Right Column (Sticky Sidebar) */}
              <aside className="lg:order-2">
                <div className="pb-6 lg:fixed lg:top-24 lg:right-8 xl:right-[max(2rem,calc((100vw-1400px)/2+2rem))] lg:z-30 lg:w-[380px] lg:max-h-[calc(100vh-8rem)] lg:overflow-y-auto">
                  <Index2Sidebar />
                </div>
              </aside>

            </div>
          </div>
        </div>
      </main>

      <Footer />
      <FloatingCta />
      <SocialProofToast action="剛報名了 AI 創業家" />
    </div>
  );
}
