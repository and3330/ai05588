import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Globe, ExternalLink, Star, ArrowRight, Loader2 } from "lucide-react";
import { Navbar } from "../components/Navbar";
import { Footer } from "../components/Footer";

interface ShowcaseWebsite {
  id: number;
  url: string;
  title: string;
  description: string | null;
  screenshotUrl: string | null;
  type: "official" | "student";
  userName: string | null;
  featured: boolean;
  createdAt: string;
}

function ShowcaseCard({ site }: { site: ShowcaseWebsite }) {
  return (
    <motion.a
      href={site.url}
      target="_blank"
      rel="noopener noreferrer"
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-50px" }}
      transition={{ duration: 0.4 }}
      className="group block bg-card rounded-2xl border border-border overflow-hidden hover:border-primary/40 hover:shadow-xl hover:shadow-primary/5 transition-all duration-300"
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
        <div className="aspect-[16/10] bg-gradient-to-br from-primary/10 via-violet-100/50 to-background flex items-center justify-center">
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
  );
}

export default function Showcase() {
  const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");
  const [websites, setWebsites] = useState<ShowcaseWebsite[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`/api/showcase-websites/public?type=student`)
      .then((r) => {
        if (!r.ok) throw new Error("載入失敗");
        return r.json();
      })
      .then((data) => {
        if (Array.isArray(data)) setWebsites(data);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="min-h-screen bg-background">
      <Navbar />

      <section className="relative pt-32 pb-16 overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-b from-primary/5 to-transparent pointer-events-none" />
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 relative">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="max-w-3xl mx-auto text-center"
          >
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-primary/10 text-primary text-sm font-medium mb-6">
              <Globe className="w-4 h-4" />
              學員作品集
            </div>
            <h1 className="text-4xl sm:text-5xl font-black tracking-tight text-foreground mb-5">
              學員的<span className="text-primary">真實作品</span>
            </h1>
            <p className="text-lg text-muted-foreground leading-relaxed">
              這些網站都是 AI大學|AI University 的學員，運用所學親手打造並上線的成果。
              不需要寫程式，你也能做到。
            </p>
          </motion.div>
        </div>
      </section>

      <section className="pb-24">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          {loading ? (
            <div className="flex items-center justify-center py-24">
              <Loader2 className="w-8 h-8 text-primary animate-spin" />
            </div>
          ) : websites.length === 0 ? (
            <div className="max-w-md mx-auto text-center py-20">
              <div className="w-16 h-16 rounded-2xl bg-muted flex items-center justify-center mx-auto mb-4">
                <Globe className="w-8 h-8 text-muted-foreground/40" />
              </div>
              <p className="text-muted-foreground">學員作品即將上線，敬請期待。</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 max-w-6xl mx-auto">
              {websites.map((site) => (
                <ShowcaseCard key={site.id} site={site} />
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="pb-24">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-4xl mx-auto rounded-3xl bg-gradient-to-br from-primary to-violet-600 p-10 sm:p-14 text-center text-white">
            <h2 className="text-2xl sm:text-3xl font-black mb-4">想讓你的作品也出現在這裡？</h2>
            <p className="text-white/85 mb-8 leading-relaxed max-w-2xl mx-auto">
              加入 AI大學|AI University，從零開始學會用 AI 打造專業網站，把你的點子變成真正上線的成果。
            </p>
            <a
              href={`${basePath}/buy`}
              className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-white text-primary font-bold hover:bg-white/90 transition-colors"
            >
              了解課程
              <ArrowRight className="w-4 h-4" />
            </a>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}
