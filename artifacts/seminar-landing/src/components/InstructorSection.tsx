import { motion } from "framer-motion";
import {
  Award, Star, Terminal, DollarSign, Rocket, Users, Instagram,
  Briefcase, GraduationCap, Megaphone, Building2, Sparkles,
} from "lucide-react";
import { useTrackView } from "../lib/useTrackView";
import { tracking } from "../lib/tracking";

const proofPoints = [
  {
    icon: DollarSign,
    text: "親手打造 10+ 套自動賺錢系統，累計 8 位數收入",
    highlight: true,
  },
  {
    icon: Terminal,
    text: "15 年連續創業者，持有 10+ 家企業股東身份",
  },
  {
    icon: Users,
    text: "成功整合千名會員完整平台系統",
  },
  {
    icon: Star,
    text: "輔導數十位學員從零到上線賺錢",
  },
  {
    icon: Rocket,
    text: "橫跨教育、行銷、餐飲、清潔、電商、新創顧問等多元產業",
  },
  {
    icon: Award,
    text: "前作品集的每一套系統，都是自己用 AI 做的",
    highlight: true,
  },
];

const businesses = [
  { icon: GraduationCap, name: "CM 學院", desc: "多元才藝教育" },
  { icon: Megaphone, name: "酷 Magic", desc: "公關整合行銷" },
  { icon: Star, name: "國際兒童才藝協會", desc: "培養未來之星" },
  { icon: Building2, name: "AFFAIR BISTRO", desc: "精緻雞尾酒吧" },
  { icon: Briefcase, name: "清潔事業", desc: "冷氣·洗衣機·水管" },
  { icon: Sparkles, name: "新創事業顧問", desc: "企業孵化 & 會員經營" },
];

export function InstructorSection() {
  const trackRef = useTrackView(() => tracking.viewInstructor());

  return (
    <section id="instructor" ref={trackRef} className="py-24 bg-muted/20 border-y border-border/50 overflow-hidden">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-6xl mx-auto bg-card rounded-3xl border border-border p-8 md:p-12 shadow-2xl relative overflow-hidden">
          <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-primary/10 rounded-full blur-[100px] -translate-y-1/2 translate-x-1/3 pointer-events-none" />

          <div className="grid grid-cols-1 md:grid-cols-12 gap-12 items-center relative z-10">
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              whileInView={{ opacity: 1, scale: 1 }}
              viewport={{ once: true }}
              className="md:col-span-5"
            >
              <div className="relative flex items-end justify-center">
                <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-[85%] h-[85%] rounded-full bg-gradient-to-br from-violet-500/20 via-purple-400/15 to-blue-500/10 blur-2xl" />
                <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-[70%] h-[30%] rounded-full bg-violet-500/10 blur-xl" />
                <img
                  src={`${import.meta.env.BASE_URL}images/instructor.png?v=2`}
                  alt="ANDY 小安老師"
                  className="relative z-10 w-full max-w-[340px] h-auto object-contain drop-shadow-2xl"
                  onError={(e) => { console.error('Instructor image failed to load'); }}
                />
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, x: 30 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              className="md:col-span-7"
            >
              <div className="inline-block px-3 py-1 rounded-full bg-accent/10 border border-accent/20 text-accent text-sm font-semibold mb-4">你的 AI 創業教練</div>
              <h2 className="text-3xl md:text-5xl font-black text-foreground mb-1">ANDY 小安老師</h2>
              <div className="flex items-center gap-3 mb-4">
                <p className="text-lg text-muted-foreground">Andy Cheng</p>
                <a
                  href="https://www.instagram.com/andy.talking"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gradient-to-r from-purple-500 to-pink-500 text-white text-sm font-medium hover:opacity-90 transition-opacity"
                >
                  <Instagram className="w-4 h-4" />
                  <span>Instagram</span>
                </a>
              </div>

              <p className="text-muted-foreground text-sm leading-relaxed mb-5">
                15 年創業歷程，從教育、餐飲、清潔、行銷到電商，涉足多元產業，持有 10+ 家企業股東身份，持續拓展商業版圖。不只是教你工具，更以真實的多產業創業經驗，帶你看懂商業本質、避開創業陷阱，用 AI 打造屬於你自己的賺錢系統。
              </p>

              <div className="relative p-5 rounded-2xl bg-gradient-to-r from-primary/5 to-accent/5 border border-primary/20 mb-8">
                <p className="text-lg text-foreground font-bold leading-relaxed">
                  「我不是只會教 AI 的老師——我自己就是用 AI 在賺錢。前面那些作品集，每一套系統都是我親手用 AI 打造、正在自動運轉的事業。」
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {proofPoints.map((point, i) => (
                  <div
                    key={i}
                    className={`flex items-start gap-3 p-3 rounded-xl transition-colors ${
                      point.highlight
                        ? "bg-primary/5 border border-primary/20"
                        : "bg-muted/30"
                    }`}
                  >
                    <div className={`p-1.5 rounded-lg shrink-0 ${point.highlight ? "bg-primary/15" : "bg-muted"}`}>
                      <point.icon className={`w-4 h-4 ${point.highlight ? "text-primary" : "text-muted-foreground"}`} />
                    </div>
                    <span className={`text-sm leading-snug ${point.highlight ? "text-foreground font-medium" : "text-muted-foreground"}`}>
                      {point.text}
                    </span>
                  </div>
                ))}
              </div>
            </motion.div>
          </div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.2 }}
            className="relative z-10 mt-12 pt-10 border-t border-border/50"
          >
            <h3 className="text-center text-lg font-bold text-foreground mb-2">事業版圖</h3>
            <p className="text-center text-sm text-muted-foreground mb-6">橫跨多元產業的實戰創業經驗</p>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
              {businesses.map((biz, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, y: 12 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: 0.05 * i }}
                  className="flex flex-col items-center gap-2 p-4 rounded-xl bg-muted/30 hover:bg-primary/5 border border-transparent hover:border-primary/20 transition-colors text-center"
                >
                  <div className="p-2 rounded-lg bg-primary/10">
                    <biz.icon className="w-5 h-5 text-primary" />
                  </div>
                  <span className="text-sm font-semibold text-foreground leading-tight">{biz.name}</span>
                  <span className="text-xs text-muted-foreground leading-tight">{biz.desc}</span>
                </motion.div>
              ))}
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
