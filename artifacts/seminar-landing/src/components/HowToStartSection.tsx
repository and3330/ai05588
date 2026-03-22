import { motion } from "framer-motion";
import { CreditCard, Mail, UserCheck, Rocket, ArrowRight } from "lucide-react";

const steps = [
  {
    icon: CreditCard,
    step: "1",
    title: "加入一人公司計畫",
    desc: "選擇適合你的方案，完成付款後即刻成為 Nocoding AI 大學的正式成員，開始你的翻身之旅。",
  },
  {
    icon: Mail,
    step: "2",
    title: "收到啟動通知",
    desc: "系統自動發送啟動信到你的信箱，包含登入資訊與你的專屬學習路線圖。",
  },
  {
    icon: UserCheck,
    step: "3",
    title: "開通你的賺錢系統",
    desc: "點擊連結完成啟動，立即獲得完整的 AI 商業系統模板，開始搭建你的一人公司。",
  },
  {
    icon: Rocket,
    step: "4",
    title: "啟動你的第一筆收入",
    desc: "跟著課程步驟，從建站到收款，一步步打造你的自動賺錢系統，開始迎接你的第一筆訂單。",
  },
];

export function HowToStartSection() {
  return (
    <section className="py-24 bg-muted/30 relative overflow-hidden border-y border-border/50">
      <div className="absolute top-0 right-0 w-[400px] h-[400px] bg-accent/10 rounded-full blur-[120px] pointer-events-none" />

      <div className="container mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-100px" }}
          className="text-center mb-16"
        >
          <h2 className="text-3xl md:text-5xl font-bold text-foreground mb-6">
            四步驟，<span className="text-accent">啟動你的一人公司</span>
          </h2>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            不用準備什麼，只要跟著做，你的自動賺錢系統就會開始運轉。
          </p>
          <div className="w-24 h-1.5 bg-gradient-to-r from-accent to-primary mx-auto rounded-full mt-8" />
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 max-w-5xl mx-auto relative">
          <div className="hidden md:block absolute top-10 left-[12%] right-[12%] h-px bg-gradient-to-r from-accent/50 via-primary/50 to-accent/50" />

          {steps.map((item, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-50px" }}
              transition={{ delay: i * 0.1, duration: 0.5 }}
              className="relative text-center group"
            >
              <div className="relative z-10 w-20 h-20 rounded-full bg-gradient-to-br from-primary to-accent mx-auto mb-6 flex items-center justify-center shadow-lg shadow-primary/20 group-hover:shadow-primary/40 group-hover:scale-110 transition-all duration-300">
                <item.icon className="w-9 h-9 text-white" />
                <div className="absolute -top-2 -right-2 w-7 h-7 rounded-full bg-card border-2 border-primary flex items-center justify-center">
                  <span className="text-xs font-black text-primary">{item.step}</span>
                </div>
              </div>

              <h3 className="text-lg font-bold text-foreground mb-2">{item.title}</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">{item.desc}</p>

              {i < steps.length - 1 && (
                <ArrowRight className="hidden md:block absolute -right-3 top-10 w-6 h-6 text-primary/40 z-20" />
              )}
            </motion.div>
          ))}
        </div>
        <motion.div
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          className="text-center mt-14"
        >
          <div className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-card border border-border text-sm text-muted-foreground">
            <span>課程由</span>
            <span className="font-bold text-foreground">ICTA 線上課程平台系統</span>
            <span>提供</span>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
