import { motion } from "framer-motion";
import { CreditCard, Mail, UserCheck, GraduationCap, ArrowRight } from "lucide-react";

const steps = [
  {
    icon: CreditCard,
    step: "1",
    title: "付款成為會員",
    desc: "選擇適合你的方案，完成付款後即刻成為 Nocoding AI 大學的正式會員。",
  },
  {
    icon: Mail,
    step: "2",
    title: "收到 Email 通知",
    desc: "系統會自動發送一封確認信到你的信箱，包含帳號資訊與登入方式。",
  },
  {
    icon: UserCheck,
    step: "3",
    title: "開通平台學習會員",
    desc: "點擊信件中的連結，完成會員啟動，即可登入學習平台。",
  },
  {
    icon: GraduationCap,
    step: "4",
    title: "到學習專區直接上課",
    desc: "進入學習專區，所有課程影片與資源隨時隨地任你觀看，無限次回放。",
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
            購買課程後<span className="text-accent">怎麼上課</span>？
          </h2>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            只要四個簡單步驟，馬上開始你的 AI 學習旅程。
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
