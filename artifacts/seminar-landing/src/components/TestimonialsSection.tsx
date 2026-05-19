import { motion } from "framer-motion";
import { Quote } from "lucide-react";
import { useTrackView } from "../lib/useTrackView";
import { tracking } from "../lib/tracking";

type Testimonial = {
  name: string;
  role: string;
  image: string;
  quote: string;
};

const testimonials = [
  {
    name: "陳先生",
    role: "行政公司創辦人",
    image: `images/avatar-1.png`,
    quote: "以前花了好幾十萬請人做網站，溝通成本極高。現在用 Nocoding AI 的方法，我自己一個週末就搞定了完整的預約系統！"
  },
  {
    name: "林小姐",
    role: "自由工作者",
    image: `images/avatar-2.png`,
    quote: "完全沒有工程背景的我，透過 AI Agent 的協助，居然能做出這麼專業的網站，連客戶都不敢相信這是我自己做的。"
  },
  {
    name: "張總監",
    role: "行銷代理商",
    image: `images/avatar-3.png`,
    quote: "開發效率真的提升太多了！現在我們可以幫客戶更快速地上線活動網頁，成本大幅降低，利潤空間也變大了。"
  },
  {
    name: "王小姐",
    role: "公司行政人員",
    image: `images/avatar-4.png`,
    quote: "以前光是處理公司內部流程就忙不完，學了 AI 自動化之後，表單、通知、報表全部自動跑，一個人抵三個人用。"
  },
  {
    name: "劉先生",
    role: "會計",
    image: `images/avatar-5.png`,
    quote: "沒想到會計也能用 AI 做副業！我用課程教的方法，幫客戶做了自動對帳系統，現在每月多了一筆穩定的被動收入。"
  },
  {
    name: "許先生",
    role: "網頁接案工作者",
    image: `images/avatar-6.png`,
    quote: "以前一個案子做兩個月，現在用 AI 建站，三天就能交件。接案效率翻了好幾倍，收入也跟著大幅成長。"
  },
  {
    name: "黃小姐",
    role: "短影音媒體創作者",
    image: `images/avatar-7.png`,
    quote: "我把課程學到的 AI 自動化串到我的短影音流量裡，粉絲進來就自動導流到我的商城，真的是睡覺也在賺錢！"
  },
  {
    name: "吳先生",
    role: "設計師",
    image: `images/avatar-8.png`,
    quote: "本來只會設計，完全不懂程式。上完課後我自己做了作品集網站還有線上接案系統，客戶都說超專業！"
  },
  {
    name: "蔡小姐",
    role: "經紀公司負責人",
    image: `images/avatar-9.png`,
    quote: "藝人資料管理、檔期排程、線上合約，全部用 AI 一個人搞定。省下的人事成本，比課程費用多了幾十倍。"
  }
];

export function TestimonialsSection() {
  const trackRef = useTrackView(() => tracking.viewTestimonials());

  return (
    <section id="testimonials" ref={trackRef} className="py-24 bg-background relative">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-100px" }}
          className="text-center mb-16"
        >
          <h2 className="text-3xl md:text-5xl font-bold text-foreground mb-6">學員怎麼說？</h2>
          <div className="w-24 h-1.5 bg-primary mx-auto rounded-full" />
        </motion.div>

        <div className="relative overflow-hidden group">
          {/* Fade edges */}
          <div className="pointer-events-none absolute inset-y-0 left-0 w-16 sm:w-24 bg-gradient-to-r from-background to-transparent z-10" />
          <div className="pointer-events-none absolute inset-y-0 right-0 w-16 sm:w-24 bg-gradient-to-l from-background to-transparent z-10" />

          <div className="flex gap-6 w-max animate-testimonials-marquee group-hover:[animation-play-state:paused]">
            {[...testimonials, ...testimonials].map((testi, i) => (
              <TestimonialCard key={i} testi={testi} />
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

function TestimonialCard({ testi }: { testi: Testimonial }) {
  return (
    <div className="bg-card border border-border rounded-3xl p-6 sm:p-7 relative shrink-0 w-[300px] sm:w-[360px] hover:-translate-y-1 transition-transform duration-300">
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
