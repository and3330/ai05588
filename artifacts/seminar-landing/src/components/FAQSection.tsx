import { motion } from "framer-motion";
import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { useTrackView } from "../lib/useTrackView";
import { tracking } from "../lib/tracking";

type FaqMode = "seminar" | "buy";

const seminarOnlyFaqs = [
  {
    q: "說明會是免費的嗎？",
    a: "是的，說明會完全免費，沒有任何隱藏費用。我們會在 75 分鐘線上說明會中，為你拆解 AI 創業家的完整賺錢系統和商業模式。",
  },
];

const buyOnlyFaqs = [
  {
    q: "購買後多久可以開始上課？",
    a: "完成付款後立即開通，你會收到 Email 通知，馬上就能登入學員後台觀看 17 堂完整影音課程。",
  },
  {
    q: "付款方式有哪些？",
    a: "支援信用卡（Visa／Master／JCB／American Express）、Apple Pay、Google Pay、PAY4U、ATM 轉帳等多種方式，海外學員也可以順利付款。",
  },
];

const faqs = [
  {
    q: "我完全沒有技術背景，可以做到嗎？",
    a: "完全沒問題！這套系統就是為零基礎的人設計的。你不需要會寫程式，只要會打字、會上網，就能跟著打造你的 AI 創業系統。",
  },
  {
    q: "加入後可以得到什麼支援？",
    a: "加入後，我們會邀請你進入老師的專屬顧問群，享有 1V1 溝通服務。在你打造 AI 創業系統的過程中，有任何問題都能即時獲得解答。",
  },
  {
    q: "系統學習內容是什麼形式？",
    a: "以線上影音教學為主，加入後即可隨時觀看，不限次數回放。你可以按照自己的步調，一步步搭建你的自動賺錢系統。",
  },
  {
    q: "這套系統由誰提供？",
    a: "系統與教學由 KIDVEST ACADEMY LIMITED 越富教育科技事業有限公司（香港）旗下的 AI大學|AI University 提供（台灣地區由育邦文化教育科技股份有限公司代理營運），所有內容皆經過專業審核，確保教學品質。",
  },
  {
    q: "我沒有電腦的話，手機可不可以操作？",
    a: "這套系統是平板、手機、電腦都可以使用，只是用起來的方便程度不同。如果想要做更大量的操作，建議還是使用電腦喔。",
  },
  {
    q: "加入後可以退費嗎？",
    a: "依購課合約，契約訂立後 7 天內，且僅觀看第一堂教材、尚未開通第二堂、亦未使用任何諮詢服務者，可申請退還全部款項；超過 7 天，或已開通後續教材、使用過諮詢服務，則因數位內容特性恕不退費。詳細條件以購課合約書為準。",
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

export function FAQSection({ mode = "seminar" }: { mode?: FaqMode } = {}) {
  const trackRef = useTrackView(() => tracking.viewFaq());
  const list = mode === "buy" ? [...buyOnlyFaqs, ...faqs] : [...seminarOnlyFaqs, ...faqs];

  return (
    <section ref={trackRef} className="py-24 bg-background relative overflow-hidden">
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
          {list.map((faq, i) => (
            <FAQItem key={i} q={faq.q} a={faq.a} index={i} />
          ))}
        </div>
      </div>
    </section>
  );
}
