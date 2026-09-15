import { motion, useReducedMotion } from "framer-motion";
import { Instagram, Briefcase, Wrench, RefreshCw } from "lucide-react";
import { useTrackView } from "../lib/useTrackView";
import { tracking } from "../lib/tracking";

const takeaways = [
  {
    icon: Briefcase,
    title: "探索客群與產品定位",
    text: "從真實市場需求出發，釐清服務對象、產品價值與收費方式，先驗證想法，再投入資源。",
  },
  {
    icon: Wrench,
    title: "實作會員網站與自動化",
    text: "親手建置能收款、能報名、能自動發信的系統，解決執行卡點。",
  },
  {
    icon: RefreshCw,
    title: "透過實戰案例迭代",
    text: "拋開複雜理論，在實際案例中反覆測試與優化，讓 AI 成為你的得力助手。",
  }
];

export function InstructorSection() {
  const trackRef = useTrackView(() => tracking.viewInstructor());
  const shouldReduceMotion = useReducedMotion();

  const yOffset = shouldReduceMotion ? 0 : 20;

  return (
    <section id="instructor" ref={trackRef} className="py-24 bg-muted/20 border-y border-border/50 overflow-hidden">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-[900px] mx-auto bg-card rounded-3xl border border-border p-5 sm:p-8 shadow-2xl relative overflow-hidden">
          <div className="absolute top-0 right-0 w-[400px] h-[400px] bg-primary/10 rounded-full blur-[100px] -translate-y-1/2 translate-x-1/3 pointer-events-none" />

          <div className="flex flex-wrap gap-6 sm:gap-8 items-start relative z-10">
            {/* Photo Column */}
            <motion.div
              initial={shouldReduceMotion ? false : { opacity: 0, y: yOffset }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className="w-full max-w-[300px] mx-auto sm:basis-[240px] sm:grow"
            >
              <div className="relative flex items-end justify-center rounded-2xl overflow-hidden bg-gradient-to-b from-violet-500/10 to-blue-500/5 p-4 pb-0 border border-primary/10">
                <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-full h-1/2 bg-violet-500/10 blur-xl" />
                <img
                  src={`${import.meta.env.BASE_URL}images/instructor.jpg?v=2`}
                  alt="ANDY 小安老師"
                  className="relative z-10 w-full max-w-[280px] h-auto object-contain drop-shadow-xl"
                  onError={(e) => { console.error('Instructor image failed to load'); }}
                />
              </div>
            </motion.div>

            {/* Text Column */}
            <motion.div
              initial={shouldReduceMotion ? false : { opacity: 0, y: yOffset }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className="min-w-0 flex-1 basis-[320px]"
            >
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 border border-primary/20 text-primary text-sm font-semibold mb-4">
                真正走過創業現場，才懂你卡在哪裡
              </div>
              <h2 className="text-3xl md:text-4xl font-black text-foreground mb-2 tracking-tight">ANDY 小安老師</h2>
              <div className="flex flex-wrap items-center gap-3 mb-6">
                <p className="text-lg text-muted-foreground font-medium">Andy Cheng</p>
                <a
                  href="https://www.instagram.com/andy.talking"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gradient-to-r from-violet-500 to-purple-500 text-white text-sm font-medium hover:opacity-90 transition-opacity"
                >
                  <Instagram className="w-4 h-4" />
                  <span>Instagram</span>
                </a>
              </div>

              <div className="text-foreground/80 text-base leading-relaxed mb-6 space-y-4">
                <p>從教育、餐飲、清潔，到行銷與電商，小安老師走過不同產業的創業現場。不只是研究工具，而是親自面對找客戶、做產品、經營團隊與建立流程的每一步。</p>
                <p>創業需要的，往往不是再多學一個工具，而是有人懂你的生意、看得懂你卡住的地方。他把走過的經驗與實際經營的事業系統，整理成能一步步實作的課程，陪你從想法走向落地。</p>
                <p className="border-l-2 border-primary pl-4 font-semibold text-foreground">先理解生意，再讓 AI 成為你的助力。</p>
              </div>

              <div className="flex flex-col gap-4">
                {takeaways.map((point, i) => (
                  <div
                    key={i}
                    className="flex items-start gap-4 p-4 rounded-2xl bg-muted/30 border border-border/50 hover:bg-muted/50 transition-colors"
                  >
                    <div className="p-2 rounded-xl bg-background shrink-0 shadow-sm border border-border/50">
                      <point.icon className="w-5 h-5 text-primary" />
                    </div>
                    <div>
                      <h4 className="text-base font-bold text-foreground mb-1">{point.title}</h4>
                      <p className="text-sm text-muted-foreground leading-relaxed">
                        {point.text}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>
          </div>

        </div>
      </div>
    </section>
  );
}
