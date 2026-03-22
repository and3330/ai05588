import { motion } from "framer-motion";
import { Lightbulb, MousePointerClick, Globe, Blocks, CheckCircle2 } from "lucide-react";
import { EwebinarButton } from "./EwebinarButton";

const takeaways = [
  {
    icon: Lightbulb,
    step: "01",
    title: "看懂 AI 賺錢的底層邏輯",
    desc: "打破你對 AI 的舊認知——AI 不只是工具，而是你的「自動化印鈔機」。掌握系統化思維，讓 AI 真正幫你賺錢。",
  },
  {
    icon: MousePointerClick,
    step: "02",
    title: "拿到一套可直接啟動的賺錢系統",
    desc: "不用從零摸索，我們為你準備好成熟的商業系統模板。選擇適合你的模式，馬上就能啟動你的一人公司。",
  },
  {
    icon: Globe,
    step: "03",
    title: "帶走你的第一個自動收入平台",
    desc: "說明會結束後，你就能帶走一個會自動運轉的商業平台——包含網站、會員系統、收款功能，開始接單賺錢。",
  },
  {
    icon: Blocks,
    step: "04",
    title: "獲得完整的創業升級路線圖",
    desc: "從第一筆收入開始，一步步擴展成完整的 AI 自動化商業帝國。流量、成交、回購——全部自動化。",
  },
];

export function TakeawaysSection() {
  return (
    <section className="py-24 bg-background relative overflow-hidden">
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-primary/8 rounded-full blur-[150px] pointer-events-none" />

      <div className="container mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-100px" }}
          className="text-center mb-16"
        >
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 border border-primary/20 text-primary mb-6">
            <CheckCircle2 className="w-4 h-4" />
            <span className="text-sm font-bold tracking-wide">你的翻身起點</span>
          </div>
          <h2 className="text-3xl md:text-5xl font-bold text-foreground mb-6">
            90 分鐘後，你將<span className="text-primary">帶走什麼</span>？
          </h2>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            這不只是一場說明會，而是你人生升級的起點。帶走的不是筆記，是一整套可以開始賺錢的系統。
          </p>
          <div className="w-24 h-1.5 bg-gradient-to-r from-primary to-accent mx-auto rounded-full mt-8" />
        </motion.div>

        <div className="max-w-4xl mx-auto relative">
          <div className="absolute left-[27px] top-8 bottom-8 w-px bg-gradient-to-b from-primary/50 via-accent/50 to-transparent hidden md:block" />

          <div className="space-y-6">
            {takeaways.map((item, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, x: -30 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true, margin: "-50px" }}
                transition={{ delay: i * 0.1, duration: 0.5 }}
                className="flex gap-6 items-start group"
              >
                <div className="shrink-0 relative z-10">
                  <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-primary to-accent flex items-center justify-center shadow-lg shadow-primary/20 group-hover:shadow-primary/40 group-hover:scale-110 transition-all duration-300">
                    <item.icon className="w-7 h-7 text-white" />
                  </div>
                </div>

                <div className="flex-1 bg-card border border-border rounded-2xl p-6 group-hover:border-primary/30 group-hover:shadow-[0_0_30px_-15px_rgba(139,92,246,0.2)] transition-all duration-300">
                  <div className="flex items-center gap-3 mb-2">
                    <span className="text-xs font-bold text-primary bg-primary/10 px-2 py-0.5 rounded-full">STEP {item.step}</span>
                  </div>
                  <h3 className="text-xl font-bold text-foreground mb-2">{item.title}</h3>
                  <p className="text-muted-foreground leading-relaxed">{item.desc}</p>
                </div>
              </motion.div>
            ))}
          </div>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-center mt-14"
        >
          <EwebinarButton>
            <span className="group relative px-8 py-4 rounded-xl font-bold text-white bg-gradient-to-r from-primary to-accent shadow-lg shadow-primary/25 hover:shadow-xl hover:shadow-primary/40 transition-all duration-300 hover:-translate-y-1 overflow-hidden inline-flex items-center justify-center gap-2 cursor-pointer">
              我要開始翻身之旅
              <CheckCircle2 className="w-5 h-5 group-hover:scale-110 transition-transform" />
            </span>
          </EwebinarButton>
        </motion.div>
      </div>
    </section>
  );
}
