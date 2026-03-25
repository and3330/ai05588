import { motion } from "framer-motion";
import { Flame, AlertTriangle, Swords, Crown, ArrowDown } from "lucide-react";
import { EwebinarButton } from "./EwebinarButton";

const layers = [
  {
    level: "第 1 層",
    title: "工具教學",
    tag: "紅海",
    tagColor: "bg-red-500/10 text-red-500 border-red-500/20",
    desc: "教你怎麼用 ChatGPT、怎麼下 Prompt。學完覺得「好厲害」，但不知道怎麼賺錢。",
    icon: AlertTriangle,
    borderColor: "border-border",
    bg: "bg-card",
    crowd: "90% 的 AI 課程都在這裡",
  },
  {
    level: "第 2 層",
    title: "AI 應用",
    tag: "競爭中",
    tagColor: "bg-yellow-500/10 text-yellow-500 border-yellow-500/20",
    desc: "教你用 AI 寫文案、做圖片、搞自動化流程。有用，但離「賺到錢」還差一大步。",
    icon: Swords,
    borderColor: "border-yellow-500/30",
    bg: "bg-card",
    crowd: "少數課程做到這裡",
  },
  {
    level: "第 3 層",
    title: "AI 變現系統",
    tag: "藍海",
    tagColor: "bg-emerald-500/10 text-emerald-500 border-emerald-500/20",
    desc: "從商業模式設計、系統搭建、流量獲取到自動成交——一整套可以直接賺錢的閉環。",
    icon: Crown,
    borderColor: "border-primary/50",
    bg: "bg-gradient-to-br from-primary/5 to-accent/5",
    crowd: "我們在這裡，而且帶你上來",
    highlight: true,
  },
];

export function MarketTruthSection() {
  return (
    <section className="py-24 bg-background relative overflow-hidden">
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[600px] bg-primary/8 rounded-full blur-[150px] pointer-events-none" />

      <div className="container mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-100px" }}
          className="text-center mb-16"
        >
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-red-500/10 border border-red-500/20 text-red-500 mb-6">
            <Flame className="w-4 h-4" />
            <span className="text-sm font-bold tracking-wide">市場真相</span>
          </div>
          <h2 className="text-3xl md:text-5xl font-bold text-foreground mb-6">
            教 AI 的人一大堆，<br className="hidden md:block" />
            但<span className="text-primary">能帶你賺到錢的有幾個？</span>
          </h2>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            市場上的 AI 課程分三層。大部分只教你用工具，真正能帶你走到變現的，屈指可數。
          </p>
          <div className="w-24 h-1.5 bg-gradient-to-r from-red-500 via-yellow-500 to-emerald-500 mx-auto rounded-full mt-8" />
        </motion.div>

        <div className="max-w-3xl mx-auto space-y-4">
          {layers.map((layer, i) => (
            <div key={i}>
              <motion.div
                initial={{ opacity: 0, x: i === 2 ? 0 : (i === 0 ? -30 : 30) }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true, margin: "-50px" }}
                transition={{ delay: i * 0.15, duration: 0.5 }}
                className={`relative rounded-2xl border-2 ${layer.borderColor} ${layer.bg} p-6 md:p-8 transition-all duration-300 ${layer.highlight ? "shadow-xl shadow-primary/10 ring-1 ring-primary/20" : ""}`}
              >
                {layer.highlight && (
                  <div className="absolute -top-3.5 left-1/2 -translate-x-1/2">
                    <span className="bg-gradient-to-r from-primary to-accent text-white text-xs font-bold px-5 py-1.5 rounded-full shadow-lg">
                      你的課程在這裡 ↓
                    </span>
                  </div>
                )}

                <div className="flex flex-col md:flex-row md:items-center gap-4 md:gap-6">
                  <div className="flex items-center gap-4 shrink-0">
                    <div className={`w-14 h-14 rounded-2xl flex items-center justify-center shrink-0 ${layer.highlight ? "bg-gradient-to-br from-primary to-accent" : "bg-muted"}`}>
                      <layer.icon className={`w-7 h-7 ${layer.highlight ? "text-white" : "text-muted-foreground"}`} />
                    </div>
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-xs font-bold text-muted-foreground">{layer.level}</span>
                        <span className={`text-xs font-bold px-2 py-0.5 rounded-full border ${layer.tagColor}`}>
                          {layer.tag}
                        </span>
                      </div>
                      <h3 className={`text-xl font-black ${layer.highlight ? "text-foreground" : "text-foreground"}`}>
                        {layer.title}
                      </h3>
                    </div>
                  </div>

                  <div className="flex-1">
                    <p className="text-muted-foreground leading-relaxed mb-2">{layer.desc}</p>
                    <p className={`text-sm font-bold ${layer.highlight ? "text-primary" : "text-muted-foreground/60"}`}>
                      {layer.crowd}
                    </p>
                  </div>
                </div>
              </motion.div>

              {i < layers.length - 1 && (
                <div className="flex justify-center py-1">
                  <ArrowDown className="w-5 h-5 text-muted-foreground/30" />
                </div>
              )}
            </div>
          ))}
        </div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-center mt-14"
        >
          <p className="text-xl md:text-2xl font-black text-foreground mb-2">
            你要繼續待在第一層，還是直接跳到第三層？
          </p>
          <p className="text-muted-foreground mb-8">選擇權在你手上。</p>
          <EwebinarButton>
            <span className="group relative px-8 py-4 rounded-xl font-bold text-white bg-gradient-to-r from-primary to-accent shadow-lg shadow-primary/25 hover:shadow-xl hover:shadow-primary/40 transition-all duration-300 hover:-translate-y-1 overflow-hidden inline-flex items-center justify-center gap-2 cursor-pointer">
              <Crown className="w-5 h-5" />
              我要進入第三層
            </span>
          </EwebinarButton>
        </motion.div>
      </div>
    </section>
  );
}
