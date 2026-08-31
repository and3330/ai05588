import { useEffect, useState } from "react";
import { Link } from "wouter";
import { Play, CheckCircle2, Flame, ShieldCheck, Medal, Zap, Target, Users, ArrowRight } from "lucide-react";
import { tracking } from "../lib/tracking";
import { SocialProofToast } from "../components/SocialProofToast";
import { useCountdownTimer } from "../components/CountdownTimer";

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
      className="absolute inset-0 w-full h-full bg-[#050505] group flex items-center justify-center overflow-hidden"
    >
      {thumbnail ? (
         <img src={thumbnail} alt={title || ""} className="absolute inset-0 w-full h-full object-cover opacity-60 group-hover:opacity-80 transition-opacity" />
      ) : (
         <div className="absolute inset-0 bg-gradient-to-br from-[#D4AF37]/20 via-[#0a0a0a] to-black" />
      )}
      <span className="relative z-10 flex items-center justify-center w-14 h-14 rounded-full bg-[#D4AF37] shadow-[0_0_30px_rgba(212,175,55,0.4)] group-hover:scale-110 transition-transform">
        <Play className="w-6 h-6 text-black translate-x-0.5" fill="currentColor" />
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

function CourseSidebar() {
  const remaining = useCountdownTimer();
  const priceExpired = remaining !== null && remaining <= 0;
  const currentPrice = priceExpired ? 9800 : 6888;
  const originalPrice = 29600;

  function formatTime(ms: number | null) {
    if (ms === null || ms <= 0) return "00 : 00 : 00";
    const totalSeconds = Math.floor(ms / 1000);
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    return `${hours.toString().padStart(2, "0")} : ${minutes.toString().padStart(2, "0")} : ${seconds.toString().padStart(2, "0")}`;
  }

  return (
    <div className="glass-panel border-[#D4AF37]/30 p-1 rounded-2xl bg-[#0a0a0a] shadow-[0_0_40px_rgba(212,175,55,0.15)]">
      <div className="bg-black/90 p-6 md:p-8 rounded-xl border border-white/5 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-32 h-32 bg-[#D4AF37]/15 blur-[50px] -mr-10 -mt-10 pointer-events-none" />
        
        <div className="inline-flex items-center gap-2 px-3 py-1 bg-[#D4AF37]/10 border border-[#D4AF37]/30 text-[#D4AF37] rounded-full text-xs font-bold mb-6">
          <Flame className="w-3.5 h-3.5" />
          說明會限定優惠
        </div>
        
        <h2 className="text-2xl font-black text-white mb-2 relative z-10">AI 創業家完整藍圖</h2>
        <p className="text-white/60 text-sm mb-8 leading-relaxed relative z-10">
          包含 17 堂實戰課程、自動化系統建置 S.O.P，以及所有高轉換率模板。
        </p>

        <div className="space-y-4 mb-8 relative z-10">
           <div className="flex items-end gap-3 border-b border-white/10 pb-6">
             <span className="text-4xl font-black text-[#D4AF37]">NT${currentPrice.toLocaleString()}</span>
             <span className="text-sm text-white/40 line-through mb-1">NT${originalPrice.toLocaleString()}</span>
           </div>
           
           <div className="flex justify-between items-center py-2">
             <span className="text-white/60 text-sm">優惠倒數</span>
             <span className="text-[#D4AF37] font-mono font-bold tracking-wider">{formatTime(remaining)}</span>
           </div>
        </div>

        <Link
          href="/checkout?src=index2"
          onClick={() => tracking.clickCheckout("index2_sidebar")}
          className="relative z-10 w-full flex items-center justify-center gap-2 py-4 rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#F3E5AB] text-black font-black text-lg hover:scale-[1.02] transition-transform shadow-[0_10px_20px_rgba(212,175,55,0.2)]"
        >
          立即保留優惠名額 <ArrowRight className="w-5 h-5" />
        </Link>
        
        <div className="mt-4 flex flex-col gap-2 relative z-10">
          <p className="text-center text-white/40 text-xs flex items-center justify-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-[#D4AF37]" /> 7 天內符合條件可退費
          </p>
          <p className="text-center text-white/40 text-[10px]">
            已有 200+ 位學員加入
          </p>
        </div>
      </div>
    </div>
  );
}

function FloatingCta() {
  const remaining = useCountdownTimer();
  const priceExpired = remaining !== null && remaining <= 0;
  const currentPrice = priceExpired ? 9800 : 6888;

  function formatTime(ms: number | null) {
    if (ms === null || ms <= 0) return "00:00:00";
    const totalSeconds = Math.floor(ms / 1000);
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    return `${hours.toString().padStart(2, "0")} : ${minutes.toString().padStart(2, "0")} : ${seconds.toString().padStart(2, "0")}`;
  }

  return (
    <div className="fixed bottom-0 left-0 right-0 z-40 lg:hidden pb-[env(safe-area-inset-bottom)]">
      <div className="bg-[#050505]/95 backdrop-blur-xl border-t border-[#D4AF37]/30 shadow-[0_-10px_40px_rgba(0,0,0,0.8)]">
        <div className="container mx-auto px-4 py-3">
          <div className="flex items-center justify-between gap-4">
            <div className="flex flex-col">
              <span className="text-[#D4AF37]/80 text-[10px] font-bold uppercase tracking-wider mb-0.5">優惠倒數</span>
              <div className="text-white font-mono font-black text-sm tracking-widest bg-white/5 px-2 py-0.5 rounded text-center border border-white/10">
                {formatTime(remaining)}
              </div>
            </div>
            <Link 
              href="/checkout?src=index2" 
              onClick={() => tracking.clickCheckout("index2_floating")} 
              className="flex-1 bg-gradient-to-r from-[#D4AF37] to-[#F3E5AB] text-black font-black text-center py-3 rounded-xl text-sm shadow-[0_0_20px_rgba(212,175,55,0.3)] active:scale-95 transition-transform"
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
  const [scrolled, setScrolled] = useState(false);
  const remaining = useCountdownTimer();
  
  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 50);
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    tracking.viewContent("index2_landing");
  }, []);

  const currentPrice = remaining !== null && remaining <= 0 ? 9800 : 6888;

  return (
    <div className="min-h-screen bg-[#050505] text-white font-sans selection:bg-[#D4AF37]/30 selection:text-[#D4AF37] overflow-x-hidden">
      
      {/* 0 Navbar */}
      <header className={`fixed top-0 left-0 right-0 z-50 transition-colors duration-300 ${scrolled ? "bg-[#050505]/90 backdrop-blur-md border-b border-white/5 py-3" : "bg-transparent py-5"}`}>
        <div className="container mx-auto px-4 lg:px-8 flex items-center justify-between">
          <a href="/" className="flex items-center gap-2">
             <img src="/logo-nobg.png" alt="Logo" className="w-8 h-8 object-contain" />
             <span className="text-xl font-black tracking-tight text-white">Nocoding <span className="text-[#D4AF37]">AI</span> 大學</span>
          </a>
        </div>
      </header>

      <main>
        {/* 1 Hero Banner: image already contains all copy; do not crop or overlay text */}
        <section className="w-full bg-black pt-16 md:pt-20">
          <img
            src="/images/hero-banner.jpg"
            alt="2026 Nocoding AI 大課：用 AI 打造第一個賺錢的收入系統"
            className="block w-full h-auto"
          />
        </section>

        {/* 2 Main Content */}
        <section className="py-16 md:py-24 bg-[#050505] relative z-10" id="main-content">
          <div className="container mx-auto px-4 lg:px-8">
            <div className="max-w-6xl mx-auto grid lg:grid-cols-12 gap-8 lg:gap-12 items-start">
              
              {/* Left 7 cols */}
              <div className="lg:col-span-7 space-y-16 lg:order-1 min-w-0">
                
                {/* 2a Video Card */}
                <div className="rounded-2xl border border-white/10 overflow-hidden bg-white/[0.02] shadow-2xl">
                  <div className="p-4 flex items-center gap-3 border-b border-white/10">
                    <div className="w-10 h-10 rounded-full bg-[#D4AF37]/20 flex items-center justify-center border border-[#D4AF37]/30 shrink-0">
                      <img src="/logo-nobg.png" alt="Andy" className="w-6 h-6 object-contain" />
                    </div>
                    <div>
                      <h3 className="text-white font-bold text-sm">ANDY 老師</h3>
                      <p className="text-white/50 text-xs">Nocoding AI 大學</p>
                    </div>
                  </div>
                  <VideoPlayer videoId="1193729748" title="AI 創業家課程介紹" aspect="16:9" />
                </div>

                {/* 2b Selling points */}
                <div className="grid sm:grid-cols-3 gap-4">
                  {[
                    { icon: Zap, title: "極速上線", desc: "免寫程式，30分鐘內完成商業網站建置與金流串接。" },
                    { icon: Target, title: "精準變現", desc: "從流量到銷售，打造全自動 24 小時收單機器。" },
                    { icon: Users, title: "1V1 顧問", desc: "專屬教練指導，確保你的商業模式成功落地。" }
                  ].map((p, i) => (
                    <div key={i} className="bg-white/[0.02] border border-white/10 p-6 rounded-xl hover:-translate-y-2 transition-transform duration-300 shadow-xl">
                      <div className="w-12 h-12 bg-[#D4AF37]/10 rounded-lg flex items-center justify-center mb-5 border border-[#D4AF37]/20">
                        <p.icon className="w-6 h-6 text-[#D4AF37]" />
                      </div>
                      <h3 className="text-lg font-bold text-white mb-3">{p.title}</h3>
                      <p className="text-white/50 text-sm leading-relaxed">{p.desc}</p>
                    </div>
                  ))}
                </div>

                {/* 2c Video wall */}
                <div>
                  <h2 className="text-2xl md:text-3xl font-black text-white mb-8 text-center sm:text-left">AI 創業家影片精選</h2>
                  <div className="flex gap-4 overflow-x-auto pb-6 snap-x snap-mandatory [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                    {[
                      { id: "1177322691", label: "完整說明會重播" },
                      { id: "1193729748", label: "AI 創業家課程介紹" },
                      { id: "1177322691", label: "收入系統完整解析" },
                      { id: "1193729748", label: "課程內容與學習方式" },
                    ].map((v, i) => (
                      <div key={i} className="w-40 md:w-48 shrink-0 snap-start">
                        <div className="aspect-[9/16] rounded-xl overflow-hidden relative border border-white/10 hover:border-[#D4AF37]/50 transition-colors shadow-lg">
                          <VideoPlayer videoId={v.id} title={v.label} aspect="fill" />
                        </div>
                        <h4 className="mt-3 text-white/80 font-bold text-xs md:text-sm text-center">{v.label}</h4>
                      </div>
                    ))}
                  </div>
                </div>

                {/* 2d Pain points */}
                <div className="py-4">
                  <div className="text-center mb-10">
                    <h2 className="text-3xl md:text-4xl font-black tracking-wider text-white mb-4">為什麼你還在原地踏步？</h2>
                    <p className="text-white/50 max-w-2xl mx-auto leading-relaxed">
                      多數人學了一堆工具，卻不知道如何把它們變成現金。<br className="hidden md:block" />這堂課不教空泛理論，只教能立刻收錢的實戰架構。
                    </p>
                  </div>
                  <div className="grid md:grid-cols-3 gap-6">
                    {[
                      { icon: Flame, title: "空有流量無法變現", desc: "粉絲再多，沒有自動化收單系統，終究只是幫平台打工。" },
                      { icon: ShieldCheck, title: "外包費用高昂", desc: "找工程師做網站動輒十萬起跳，修改還要額外收費。" },
                      { icon: Medal, title: "技術門檻太高", desc: "想學寫程式卻總是卡關，浪費大把時間在 debug 上。" }
                    ].map((c, i) => (
                      <div key={i} className="bg-white/[0.03] border border-white/10 p-6 rounded-xl hover:-translate-y-2 transition-transform duration-300 relative overflow-hidden group shadow-lg">
                        <div className="absolute top-0 right-0 w-24 h-24 bg-[#D4AF37]/10 rounded-full blur-2xl -mr-10 -mt-10 group-hover:bg-[#D4AF37]/20 transition-colors pointer-events-none" />
                        <c.icon className="w-8 h-8 text-[#D4AF37] mb-4 relative z-10" />
                        <h3 className="text-xl font-bold text-white mb-3 relative z-10">{c.title}</h3>
                        <p className="text-white/50 text-sm leading-relaxed relative z-10">{c.desc}</p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* 2e Price CTA Card */}
                <div className="glass-panel border-[#D4AF37]/30 p-1 rounded-2xl bg-[#0a0a0a] shadow-[0_0_40px_rgba(212,175,55,0.1)]">
                  <div className="bg-black p-8 md:p-10 rounded-xl flex flex-col md:flex-row items-center justify-between gap-8 border border-white/5 relative overflow-hidden">
                    <div className="absolute bottom-0 left-0 w-40 h-40 bg-[#D4AF37]/10 blur-[60px] pointer-events-none" />
                    
                    <div className="flex-1 space-y-4 w-full relative z-10">
                      <h3 className="text-2xl md:text-3xl font-black text-white mb-6">你將獲得的完整資源</h3>
                      {[
                        "17 堂從 0 到 1 實戰影音課程",
                        "AI 自動賺錢系統全套建置 S.O.P",
                        "專屬學員社群，終身學習不孤單",
                        "ANDY 老師 1V1 親自技術支援"
                      ].map((item, i) => (
                        <div key={i} className="flex items-center gap-3">
                          <CheckCircle2 className="w-5 h-5 text-[#D4AF37] shrink-0" />
                          <span className="text-white/80 font-medium text-sm md:text-base">{item}</span>
                        </div>
                      ))}
                    </div>
                    
                    <div className="shrink-0 text-center md:text-right w-full md:w-auto relative z-10">
                      <p className="text-white/40 line-through text-lg mb-1">原價 NT$29,600</p>
                      <p className="text-4xl md:text-5xl font-black text-[#D4AF37] mb-6 drop-shadow-md">NT${currentPrice.toLocaleString()}</p>
                      <Link 
                        href="/checkout?src=index2" 
                        onClick={() => tracking.clickCheckout("index2_inline")} 
                        className="inline-block w-full px-8 py-4 bg-gradient-to-r from-[#D4AF37] to-[#F3E5AB] text-black font-black text-lg rounded-xl hover:scale-105 transition-transform shadow-[0_10px_20px_rgba(212,175,55,0.2)]"
                      >
                        名額有限，立即報名
                      </Link>
                    </div>
                  </div>
                </div>

              </div>

              {/* Right 5 cols Sticky Form */}
              <div className="lg:col-span-5 lg:order-2 lg:sticky lg:top-28">
                <CourseSidebar />
              </div>
            </div>
          </div>
        </section>

        {/* 3 Marquee */}
        <div className="py-10 overflow-hidden bg-[#D4AF37]/5 border-y border-[#D4AF37]/20 flex flex-col gap-4 my-12 md:my-20">
          <div className="flex w-max animate-scroll">
            <div className="flex gap-8 whitespace-nowrap pr-8">
              {Array.from({ length: 6 }).map((_, i) => (
                <span key={i} className="text-2xl md:text-3xl font-black text-[#D4AF37] tracking-widest uppercase opacity-90">
                  NOCODING AI UNIVERSITY ✦ VIBE CODING ✦ 
                </span>
              ))}
            </div>
            <div className="flex gap-8 whitespace-nowrap pr-8">
              {Array.from({ length: 6 }).map((_, i) => (
                <span key={i} className="text-2xl md:text-3xl font-black text-[#D4AF37] tracking-widest uppercase opacity-90">
                  NOCODING AI UNIVERSITY ✦ VIBE CODING ✦ 
                </span>
              ))}
            </div>
          </div>
          <div className="flex w-max animate-scroll-reverse">
            <div className="flex gap-8 whitespace-nowrap pr-8">
              {Array.from({ length: 6 }).map((_, i) => (
                <span key={i} className="text-2xl md:text-3xl font-black text-[#D4AF37]/50 tracking-widest uppercase">
                  BUILD YOUR INCOME SYSTEM ✦ NO CODE REQUIRED ✦ 
                </span>
              ))}
            </div>
            <div className="flex gap-8 whitespace-nowrap pr-8">
              {Array.from({ length: 6 }).map((_, i) => (
                <span key={i} className="text-2xl md:text-3xl font-black text-[#D4AF37]/50 tracking-widest uppercase">
                  BUILD YOUR INCOME SYSTEM ✦ NO CODE REQUIRED ✦ 
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* 4 FAQ */}
        <section className="py-16 md:py-24 bg-[#050505]">
          <div className="container mx-auto px-4 lg:px-8 max-w-3xl">
            <h2 className="text-3xl md:text-4xl font-black tracking-wider text-white text-center mb-12">常見問題</h2>
            <div className="space-y-4">
              {[
                { q: "我完全不會寫程式，可以上這堂課嗎？", a: "絕對可以。我們教的是「Vibe Coding」，完全透過自然語言與 AI 溝通來建置系統。你只需要會說中文，就能跟著步驟完成。" },
                { q: "上完課後真的能賺到錢嗎？", a: "課程會教你從商業模式設計到系統落地。我們提供完整的行銷與變現框架，只要你確實執行，就能建立起自己的自動化收入系統。" },
                { q: "遇到問題可以問誰？", a: "我們提供專屬學員社群，ANDY 老師也會親自在群組內解答。遇到嚴重卡關，甚至可以預約 1V1 顧問時間，保證學到會。" }
              ].map((faq, i) => (
                <details key={i} className="group rounded-xl border border-white/10 bg-white/[0.03] overflow-hidden">
                  <summary className="flex items-center justify-between gap-4 px-5 py-5 cursor-pointer list-none [&::-webkit-details-marker]:hidden">
                    <span className="font-bold text-white/90 text-lg">{faq.q}</span>
                    <span className="shrink-0 w-7 h-7 rounded-full border border-[#D4AF37]/50 text-[#D4AF37] flex items-center justify-center transition-transform group-open:rotate-45">＋</span>
                  </summary>
                  <p className="px-5 pb-5 text-base leading-relaxed text-white/50">{faq.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* 5 Footer */}
      <footer className="py-12 border-t border-white/10 bg-black text-center relative z-10">
         <div className="container mx-auto px-4">
           <div className="mb-6">
             <span className="text-2xl font-black tracking-tight text-white font-serif">Nocoding <span className="text-[#D4AF37]">AI</span> 大學</span>
           </div>
           <div className="flex items-center justify-center gap-6 mb-8 text-sm font-medium text-white/50">
             <Link href="/terms" className="hover:text-white transition-colors">服務條款</Link>
             <Link href="/privacy" className="hover:text-white transition-colors">隱私權政策</Link>
             <a href="https://lin.ee/xTi1XBz" target="_blank" rel="noreferrer" className="hover:text-white transition-colors">聯絡客服</a>
           </div>
           <p className="text-white/30 text-xs">© {new Date().getFullYear()} Nocoding AI University. All rights reserved.</p>
         </div>
      </footer>

      {/* 6 Floating CTA */}
      <FloatingCta />

      {/* 7 Toast */}
      <SocialProofToast action="剛報名了 AI 創業家" />
    </div>
  );
}
