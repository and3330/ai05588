import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { ExternalLink, Globe } from "lucide-react";
import { useTrackView } from "../lib/useTrackView";
import { tracking } from "../lib/tracking";

type ShowcaseWork = {
  id: number;
  url: string;
  title: string;
  description: string | null;
  screenshotUrl: string | null;
  userName: string | null;
  featured: boolean;
};

export function TestimonialsSection() {
  const trackRef = useTrackView(() => tracking.viewTestimonials());
  const [works, setWorks] = useState<ShowcaseWork[]>([]);

  useEffect(() => {
    fetch(`/api/showcase-websites/public?type=student`)
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => {
        if (Array.isArray(data)) {
          const sorted = [...data].sort(
            (a, b) => Number(b.featured) - Number(a.featured),
          );
          setWorks(sorted);
        }
      })
      .catch(() => setWorks([]));
  }, []);

  if (works.length === 0) return null;

  return (
    <section id="testimonials" ref={trackRef} className="py-24 bg-background relative">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-100px" }}
          className="text-center mb-16"
        >
          <h2 className="text-3xl md:text-5xl font-bold text-foreground mb-6">學員做了什麼？</h2>
          <p className="text-base md:text-lg text-muted-foreground max-w-2xl mx-auto">
            學員親手用 AI 打造並上線的網站作品。
          </p>
          <div className="w-24 h-1.5 bg-primary mx-auto rounded-full mt-6" />
        </motion.div>

        <div className="relative overflow-hidden group">
          {/* Fade edges */}
          <div className="pointer-events-none absolute inset-y-0 left-0 w-16 sm:w-24 bg-gradient-to-r from-background to-transparent z-10" />
          <div className="pointer-events-none absolute inset-y-0 right-0 w-16 sm:w-24 bg-gradient-to-l from-background to-transparent z-10" />

          <div className="flex gap-6 w-max animate-testimonials-marquee group-hover:[animation-play-state:paused] group-focus-within:[animation-play-state:paused] items-stretch">
            {works.map((work) => (
              <ShowcaseWorkCard key={work.id} work={work} />
            ))}
            {/* Duplicated half drives the seamless loop; hidden from AT + tab order. */}
            {works.map((work) => (
              <ShowcaseWorkCard key={`clone-${work.id}`} work={work} clone />
            ))}
          </div>
        </div>
      </div>

      <style>{`
        @keyframes testimonials-marquee {
          from { transform: translateX(0); }
          to { transform: translateX(-50%); }
        }
        .animate-testimonials-marquee {
          animation: testimonials-marquee 60s linear infinite;
        }
        @media (prefers-reduced-motion: reduce) {
          .animate-testimonials-marquee { animation: none; }
        }
      `}</style>
    </section>
  );
}

function ShowcaseWorkCard({ work, clone = false }: { work: ShowcaseWork; clone?: boolean }) {
  return (
    <a
      href={work.url}
      target="_blank"
      rel="noopener noreferrer"
      aria-hidden={clone || undefined}
      tabIndex={clone ? -1 : undefined}
      className="group/work block bg-card border border-border rounded-3xl overflow-hidden shrink-0 w-[300px] sm:w-[360px] hover:-translate-y-1 hover:border-primary/40 hover:shadow-xl hover:shadow-primary/5 transition-all duration-300"
    >
      <div className="relative aspect-[16/10] overflow-hidden bg-muted">
        {work.screenshotUrl ? (
          <img
            src={work.screenshotUrl}
            alt={work.title}
            loading="lazy"
            className="w-full h-full object-cover object-top group-hover/work:scale-[1.04] transition-transform duration-500"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-primary/10 via-violet-100/50 to-background flex items-center justify-center">
            <Globe className="w-10 h-10 text-primary/30" />
          </div>
        )}
        <span className="absolute top-3 left-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-primary text-primary-foreground text-xs font-semibold shadow-sm">
          <Globe className="w-3 h-3" />
          學員作品
        </span>
      </div>
      <div className="p-5">
        <h4 className="text-base font-bold text-foreground leading-snug line-clamp-1 group-hover/work:text-primary transition-colors">
          {work.title}
        </h4>
        {work.description && (
          <p className="text-sm text-muted-foreground leading-relaxed line-clamp-2 mt-2">
            {work.description}
          </p>
        )}
        <div className="flex items-center justify-between mt-4">
          {work.userName && (
            <span className="text-xs text-muted-foreground">by {work.userName}</span>
          )}
          <span className="inline-flex items-center gap-1 text-xs font-medium text-primary ml-auto">
            造訪網站
            <ExternalLink className="w-3 h-3" />
          </span>
        </div>
      </div>
    </a>
  );
}
