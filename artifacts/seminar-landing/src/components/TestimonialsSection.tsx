import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Quote, ExternalLink, Globe } from "lucide-react";
import { useTrackView } from "../lib/useTrackView";
import { tracking } from "../lib/tracking";

type Testimonial = {
  name: string;
  role: string;
  image: string;
  quote: string;
};

type ShowcaseWork = {
  id: number;
  url: string;
  title: string;
  description: string | null;
  screenshotUrl: string | null;
  userName: string | null;
  featured: boolean;
};

type MarqueeItem =
  | { kind: "testimonial"; key: string; testi: Testimonial }
  | { kind: "work"; key: string; work: ShowcaseWork };

const testimonials = [
  {
    name: "陳先生",
    role: "行政公司創辦人",
    image: `images/avatar-1.jpg`,
    quote: "以前花了好幾十萬請人做網站，溝通成本極高。現在用 Nocoding AI 的方法，我自己一個週末就搞定了完整的預約系統！"
  },
  {
    name: "林小姐",
    role: "自由工作者",
    image: `images/avatar-2.jpg`,
    quote: "完全沒有工程背景的我，透過 AI Agent 的協助，居然能做出這麼專業的網站，連客戶都不敢相信這是我自己做的。"
  },
  {
    name: "張總監",
    role: "行銷代理商",
    image: `images/avatar-3.jpg`,
    quote: "開發效率真的提升太多了！現在我們可以幫客戶更快速地上線活動網頁，成本大幅降低，利潤空間也變大了。"
  },
  {
    name: "王小姐",
    role: "公司行政人員",
    image: `images/avatar-4.jpg`,
    quote: "以前光是處理公司內部流程就忙不完，學了 AI 自動化之後，表單、通知、報表全部自動跑，一個人抵三個人用。"
  },
  {
    name: "劉先生",
    role: "會計",
    image: `images/avatar-5.jpg`,
    quote: "沒想到會計也能用 AI 做副業！我用課程教的方法，幫客戶做了自動對帳系統，現在每月多了一筆穩定的被動收入。"
  },
  {
    name: "許先生",
    role: "網頁接案工作者",
    image: `images/avatar-6.jpg`,
    quote: "以前一個案子做兩個月，現在用 AI 建站，三天就能交件。接案效率翻了好幾倍，收入也跟著大幅成長。"
  },
  {
    name: "黃小姐",
    role: "短影音媒體創作者",
    image: `images/avatar-7.jpg`,
    quote: "我把課程學到的 AI 自動化串到我的短影音流量裡，粉絲進來就自動導流到我的商城，真的是睡覺也在賺錢！"
  },
  {
    name: "吳先生",
    role: "設計師",
    image: `images/avatar-8.jpg`,
    quote: "本來只會設計，完全不懂程式。上完課後我自己做了作品集網站還有線上接案系統，客戶都說超專業！"
  },
  {
    name: "蔡小姐",
    role: "經紀公司負責人",
    image: `images/avatar-9.jpg`,
    quote: "藝人資料管理、檔期排程、線上合約，全部用 AI 一個人搞定。省下的人事成本，比課程費用多了幾十倍。"
  }
];

// Interleave real student works into the testimonial stream so the marquee
// alternates between what students say and what they actually built.
function buildMarqueeItems(works: ShowcaseWork[]): MarqueeItem[] {
  const items: MarqueeItem[] = [];
  let w = 0;
  testimonials.forEach((testi, idx) => {
    items.push({ kind: "testimonial", key: `t-${idx}`, testi });
    // After every 2 testimonials, slot in the next student work (cycling).
    if (works.length > 0 && idx % 2 === 1) {
      const work = works[w % works.length];
      items.push({ kind: "work", key: `w-${idx}-${work.id}`, work });
      w++;
    }
  });
  // Append any leftover works that weren't reached by the cadence above.
  while (works.length > 0 && w < works.length) {
    const work = works[w];
    items.push({ kind: "work", key: `w-tail-${work.id}`, work });
    w++;
  }
  return items;
}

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

  const items = buildMarqueeItems(works);

  return (
    <section id="testimonials" ref={trackRef} className="py-24 bg-background relative">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-100px" }}
          className="text-center mb-16"
        >
          <h2 className="text-3xl md:text-5xl font-bold text-foreground mb-6">學員怎麼說、做了什麼？</h2>
          <p className="text-base md:text-lg text-muted-foreground max-w-2xl mx-auto">
            真實的學員回饋，以及他們親手用 AI 打造並上線的網站作品。
          </p>
          <div className="w-24 h-1.5 bg-primary mx-auto rounded-full mt-6" />
        </motion.div>

        <div className="relative overflow-hidden group">
          {/* Fade edges */}
          <div className="pointer-events-none absolute inset-y-0 left-0 w-16 sm:w-24 bg-gradient-to-r from-background to-transparent z-10" />
          <div className="pointer-events-none absolute inset-y-0 right-0 w-16 sm:w-24 bg-gradient-to-l from-background to-transparent z-10" />

          <div className="flex gap-6 w-max animate-testimonials-marquee group-hover:[animation-play-state:paused] group-focus-within:[animation-play-state:paused] items-stretch">
            {items.map((item) =>
              item.kind === "testimonial" ? (
                <TestimonialCard key={item.key} testi={item.testi} />
              ) : (
                <ShowcaseWorkCard key={item.key} work={item.work} />
              ),
            )}
            {/* Duplicated half drives the seamless loop; hidden from AT + tab order. */}
            {items.map((item) =>
              item.kind === "testimonial" ? (
                <TestimonialCard key={`clone-${item.key}`} testi={item.testi} clone />
              ) : (
                <ShowcaseWorkCard key={`clone-${item.key}`} work={item.work} clone />
              ),
            )}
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

function TestimonialCard({ testi, clone = false }: { testi: Testimonial; clone?: boolean }) {
  return (
    <div
      aria-hidden={clone || undefined}
      className="bg-card border border-border rounded-3xl p-6 sm:p-7 relative shrink-0 w-[300px] sm:w-[360px] hover:-translate-y-1 transition-transform duration-300"
    >
      <Quote className="absolute top-5 right-5 w-8 h-8 text-primary/10" />
      <div className="flex items-center gap-3 mb-4">
        <img
          src={`${import.meta.env.BASE_URL}${testi.image}`}
          alt={testi.name}
          className="w-12 h-12 rounded-full border-2 border-primary/20 object-cover"
        />
        <div>
          <h4 className="text-base font-bold text-foreground">{testi.name}</h4>
          <p className="text-xs text-muted-foreground">{testi.role}</p>
        </div>
      </div>
      <p className="text-sm text-muted-foreground leading-relaxed">
        "{testi.quote}"
      </p>
    </div>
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
