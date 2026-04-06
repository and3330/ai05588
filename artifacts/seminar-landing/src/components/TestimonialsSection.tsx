import { motion } from "framer-motion";
import { Quote } from "lucide-react";
import { useTrackView } from "../lib/useTrackView";
import { tracking } from "../lib/tracking";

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

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-6xl mx-auto">
          {testimonials.map((testi, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-50px" }}
              transition={{ delay: (i % 3) * 0.1 }}
              className="bg-card border border-border rounded-3xl p-8 relative hover:-translate-y-2 transition-transform duration-300"
            >
              <Quote className="absolute top-6 right-6 w-10 h-10 text-primary/10" />
              <div className="flex items-center gap-4 mb-6">
                <img 
                  src={`${import.meta.env.BASE_URL}${testi.image}`} 
                  alt={testi.name} 
                  className="w-16 h-16 rounded-full border-2 border-primary/20 object-cover"
                />
                <div>
                  <h4 className="text-lg font-bold text-foreground">{testi.name}</h4>
                  <p className="text-sm text-muted-foreground">{testi.role}</p>
                </div>
              </div>
              <p className="text-muted-foreground leading-relaxed">
                "{testi.quote}"
              </p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
