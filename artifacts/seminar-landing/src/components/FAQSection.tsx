import { motion } from "framer-motion";
import { useState } from "react";
import { ChevronDown } from "lucide-react";

const faqs = [
  {
    q: "課程是由哪個單位提供的？",
    a: "課程是由 ICTA 國際兒童才藝協會提供，所有課程內容皆經過專業審核，確保教學品質。",
  },
  {
    q: "課程是什麼形式？",
    a: "課程以線上數位化影音課程為主，購買後即可隨時隨地觀看，不限次數回放，讓你按照自己的步調學習。",
  },
  {
    q: "購買後可以退費嗎？",
    a: "由於數位課程的特性，購買後恕不退費。建議先參加免費說明會，充分了解課程內容後再決定是否購買。",
  },
  {
    q: "有問題可以問老師嗎？",
    a: "當然可以！購買課程後，我們會邀請您加入老師的專屬顧問群，享有 1V1 溝通及聊天的服務，讓你在學習過程中不孤單。",
  },
  {
    q: "我完全沒有程式基礎，可以學嗎？",
    a: "完全沒問題！這就是「無代碼」的核心精神。課程從零開始教起，只要你會打字、會上網，就能跟上所有課程內容。",
  },
  {
    q: "說明會是免費的嗎？",
    a: "是的，說明會完全免費，沒有任何隱藏費用。我們會在 90 分鐘內為你展示完整的 AI 建站流程和商業模式。",
  },
];

function FAQItem({ q, a, index }: { q: string; a: string; index: number }) {
  const [open, setOpen] = useState(false);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-50px" }}
      transition={{ delay: index * 0.05, duration: 0.4 }}
    >
      <button
        onClick={() => setOpen(!open)}
        className={`w-full text-left px-6 py-5 rounded-xl border transition-all duration-300 ${open ? "bg-card border-primary/30" : "bg-card/50 border-border hover:border-primary/20"}`}
      >
        <div className="flex items-center justify-between gap-4">
          <span className="font-bold text-foreground">{q}</span>
          <ChevronDown className={`w-5 h-5 text-muted-foreground shrink-0 transition-transform duration-300 ${open ? "rotate-180 text-primary" : ""}`} />
        </div>
        <div className={`overflow-hidden transition-all duration-300 ${open ? "max-h-40 mt-3" : "max-h-0"}`}>
          <p className="text-muted-foreground leading-relaxed text-sm">{a}</p>
        </div>
      </button>
    </motion.div>
  );
}

export function FAQSection() {
  return (
    <section className="py-24 bg-background relative overflow-hidden">
      <div className="absolute bottom-0 left-0 w-[400px] h-[400px] bg-primary/8 rounded-full blur-[120px] pointer-events-none" />

      <div className="container mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-100px" }}
          className="text-center mb-16"
        >
          <h2 className="text-3xl md:text-5xl font-bold text-foreground mb-6">
            常見<span className="text-primary">問答</span>
          </h2>
          <div className="w-24 h-1.5 bg-gradient-to-r from-primary to-accent mx-auto rounded-full" />
        </motion.div>

        <div className="max-w-3xl mx-auto space-y-3">
          {faqs.map((faq, i) => (
            <FAQItem key={i} q={faq.q} a={faq.a} index={i} />
          ))}
        </div>
      </div>
    </section>
  );
}
