import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Check, AlertCircle, Sparkles, Globe, ExternalLink, Star } from "lucide-react";
import { openSeminarRegistration } from "../lib/seminar";
import { PortfolioSection } from "../components/PortfolioSection";
import { tracking } from "../lib/tracking";

const PAIN_POINTS = [
  "想創業、想接案，卻卡在「不會寫程式」",
  "找外包做網站系統，動輒數十萬到上百萬",
  "工具學一堆，還是做不出能收錢的東西",
  "想用 AI，但不知道從哪裡開始",
];

const INCLUDES = [
  "不用寫程式，如何用 AI 做出「以前要花上百萬」的系統",
  "從零打造：形象網站、自動收款、LINE Bot、AI 客服",
  "拆解真實案例，看學員如何做出自己的賺錢系統",
  "免費線上直播說明會，聽完再決定要不要學",
];

function SignupCard({ compact = false }: { compact?: boolean }) {
  return (
    <div className="rounded-2xl border border-primary/30 bg-card/80 backdrop-blur-lg shadow-2xl shadow-primary/10 p-6 md:p-8">
      <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-primary/10 border border-primary/20 text-primary mb-4">
        <Sparkles className="w-4 h-4" />
        <span className="text-xs font-bold tracking-wide">免費線上說明會</span>
      </div>
      <div className="flex items-end gap-3 mb-2">
        <span className="text-4xl font-black text-foreground">NT$0</span>
        <span className="text-lg text-muted-foreground line-through mb-1">NT$500</span>
      </div>
      <p className="text-sm text-muted-foreground mb-6">
        30 分鐘線上直播・報名後透過 Email / LINE 提供上課連結
      </p>
      <button
        onClick={() => openSeminarRegistration("seminar-ad")}
        className="w-full py-4 rounded-xl bg-gradient-to-r from-primary to-accent text-primary-foreground font-black text-lg shadow-lg shadow-primary/30 hover:opacity-90 hover:scale-[1.02] transition-all"
      >
        立即免費報名
      </button>
      {!compact && (
        <p className="text-xs text-muted-foreground text-center mt-4">
          名額有限，額滿為止
        </p>
      )}
    </div>
  );
}

interface ShowcaseWebsite {
  id: number;
  url: string;
  title: string;
  description: string | null;
  screenshotUrl: string | null;
  userName: string | null;
  featured: boolean;
}

function StudentShowcaseSection() {
  const [websites, setWebsites] = useState<ShowcaseWebsite[]>([]);

  useEffect(() => {
    fetch(`/api/showcase-websites/public?type=student`)
      .then((r) => (r.ok ? r.json() : []))
      .then((data: ShowcaseWebsite[]) => setWebsites(Array.isArray(data) ? data.slice(0, 12) : []))
      .catch(() => setWebsites([]));
  }, []);

  if (websites.length === 0) return null;

  return (
    <section className="py-20 relative">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-10">
          <h2 className="text-2xl md:text-4xl font-black mb-3">學員作品集</h2>
          <p className="text-muted-foreground">零程式背景的學員，用 AI 做出來的真實網站</p>
        </div>
        <div className="relative -mx-4 sm:-mx-6 lg:-mx-8">
        <div className="overflow-x-auto snap-x snap-mandatory scroll-px-4 sm:scroll-px-6 lg:scroll-px-8 [scrollbar-width:thin] pb-4 cursor-grab active:cursor-grabbing">
        <div className="flex gap-5 px-4 sm:px-6 lg:px-8 w-max">
          {websites.map((site, i) => (
            <motion.a
              key={site.id}
              href={site.url}
              target="_blank"
              rel="noopener noreferrer"
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-50px" }}
              transition={{ delay: i * 0.05, duration: 0.4 }}
              className="group snap-start shrink-0 w-[260px] sm:w-[280px] md:w-[300px] block bg-card rounded-2xl border border-border overflow-hidden hover:border-primary/40 hover:shadow-xl hover:shadow-primary/5 transition-all duration-300 hover:-translate-y-1"
            >
              {site.screenshotUrl ? (
                <div className="aspect-[16/10] overflow-hidden bg-muted">
                  <img
                    src={site.screenshotUrl}
                    alt={site.title}
                    loading="lazy"
                    className="w-full h-full object-cover object-top group-hover:scale-[1.04] transition-transform duration-500"
                  />
                </div>
              ) : (
                <div className="aspect-[16/10] bg-gradient-to-br from-primary/10 to-background flex items-center justify-center">
                  <Globe className="w-12 h-12 text-primary/30" />
                </div>
              )}
              <div className="p-5">
                <div className="flex items-start justify-between gap-2 mb-2">
                  <h3 className="font-bold text-foreground leading-snug line-clamp-1 group-hover:text-primary transition-colors">
                    {site.title}
                  </h3>
                  {site.featured && (
                    <Star className="w-4 h-4 text-amber-500 fill-amber-500 flex-shrink-0 mt-0.5" />
                  )}
                </div>
                {site.description && (
                  <p className="text-sm text-muted-foreground line-clamp-2 mb-3">{site.description}</p>
                )}
                <div className="flex items-center justify-between">
                  {site.userName && (
                    <span className="text-xs text-muted-foreground">by {site.userName}</span>
                  )}
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-primary ml-auto">
                    造訪網站
                    <ExternalLink className="w-3 h-3" />
                  </span>
                </div>
              </div>
            </motion.a>
          ))}
        </div>
        </div>
        <p className="text-center text-xs text-muted-foreground mt-2">← 左右滑動查看更多作品 →</p>
        </div>
      </div>
    </section>
  );
}

export default function SeminarAd() {
  useEffect(() => {
    document.title = "免費說明會｜AI 創業家 — 不用寫程式，用 AI 做出賺錢系統";
    // 30 分鐘線上直播，與首頁報名同一場 eWebinar
    tracking.viewContent("seminar-ad");
    window.scrollTo(0, 0);
  }, []);

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Banner */}
      <div className="relative">
        <img
          src={`${import.meta.env.BASE_URL}images/hero-banner.jpg`}
          alt="AI 創業家 — 用 AI 打造你的第一個賺錢系統"
          className="w-full h-auto object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-background via-transparent to-transparent" />
      </div>

      <div className="container mx-auto px-4 sm:px-6 lg:px-8 pb-24">
        {/* Headline */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="max-w-3xl mx-auto text-center pt-10 md:pt-14 mb-12"
        >
          <h1 className="text-3xl md:text-5xl font-black leading-tight mb-4">
            不用寫程式，
            <br className="md:hidden" />
            也可以做出
            <span className="bg-gradient-to-r from-primary via-accent to-primary bg-clip-text text-transparent animate-gradient inline-block">
              以前要花上百萬
            </span>
            <br />
            才能產出的賺錢系統
          </h1>
          <p className="text-base md:text-lg font-bold text-foreground/90 mb-2 tracking-wide">
            電商網站 × 課程網站 × CRM 系統 × LINE BOT 串接 × 課程報名頁 × AI 夥伴
          </p>
          <p className="text-sm md:text-base text-muted-foreground">
            AI 創業家｜免費線上說明會，30 分鐘帶你看懂怎麼做
          </p>
        </motion.div>

        {/* Two-column on desktop, stacked on mobile */}
        <div className="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
          <div className="space-y-8">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5 }}
              className="rounded-2xl border border-border bg-card/60 p-6 md:p-8"
            >
              <h2 className="text-xl md:text-2xl font-black mb-6 text-center">
                如果你也有以下煩惱…
              </h2>
              <ul className="space-y-4">
                {PAIN_POINTS.map((p, i) => (
                  <li key={i} className="flex items-start gap-3">
                    <AlertCircle className="w-5 h-5 text-primary shrink-0 mt-0.5" />
                    <span className="text-sm md:text-base text-foreground/90">{p}</span>
                  </li>
                ))}
              </ul>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5, delay: 0.1 }}
              className="rounded-2xl border border-border bg-card/60 p-6 md:p-8"
            >
              <h2 className="text-xl md:text-2xl font-black mb-6 text-center">
                說明會包含
              </h2>
              <ul className="space-y-4">
                {INCLUDES.map((p, i) => (
                  <li key={i} className="flex items-start gap-3">
                    <Check className="w-5 h-5 text-accent shrink-0 mt-0.5" />
                    <span className="text-sm md:text-base text-foreground/90">{p}</span>
                  </li>
                ))}
              </ul>
            </motion.div>
          </div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5, delay: 0.15 }}
            className="lg:sticky lg:top-8"
          >
            <SignupCard />
          </motion.div>
        </div>

        {/* Bottom CTA (mobile emphasis) */}
        <div className="max-w-xl mx-auto mt-16 text-center">
          <p className="text-muted-foreground mb-4 text-sm">
            聽完 30 分鐘，你會知道 AI 能幫你做到什麼程度
          </p>
          <button
            onClick={() => openSeminarRegistration("seminar-ad-bottom")}
            className="w-full sm:w-auto px-12 py-4 rounded-xl bg-gradient-to-r from-primary to-accent text-primary-foreground font-black text-lg shadow-lg shadow-primary/30 hover:opacity-90 transition-all"
          >
            立即免費報名說明會
          </button>
        </div>
      </div>

      {/* 講師作品集 */}
      <PortfolioSection />

      {/* 學員作品集 */}
      <StudentShowcaseSection />
    </div>
  );
}
