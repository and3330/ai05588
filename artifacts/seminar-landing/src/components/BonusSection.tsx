import { motion } from "framer-motion";
import { Wand2, Type, FileText, Palette, Layout, BookOpen } from "lucide-react";

const bonuses = [
  {
    icon: Wand2,
    title: "50+ AI 自動化模板",
    desc: "客服、銷售、行銷自動化流程模板，複製貼上直接用。",
  },
  {
    icon: FileText,
    title: "Prompt 提示詞模板庫",
    desc: "經過驗證的 AI 指令模板，涵蓋建站、寫文案、做設計等場景。",
  },
  {
    icon: Palette,
    title: "設計風格素材庫",
    desc: "多種專業設計風格參考，一鍵套用讓作品質感大提升。",
  },
  {
    icon: Layout,
    title: "專業網站模板包",
    desc: "各行業專屬網站模板，修改文字和圖片就能快速上線。",
  },
  {
    icon: Type,
    title: "精選商用字型包",
    desc: "中英文商用授權字型，讓你的網站文字更有品牌識別度。",
  },
  {
    icon: BookOpen,
    title: "超詳細課程講義",
    desc: "圖文並茂的電子書講義，課後隨時複習，不怕忘記任何步驟。",
  },
];

export function BonusSection() {
  return (
    <section className="py-24 bg-background relative overflow-hidden">
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-accent/8 rounded-full blur-[150px] pointer-events-none" />

      <div className="container mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-100px" }}
          className="text-center mb-16"
        >
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-accent/10 border border-accent/20 text-accent mb-6">
            <Wand2 className="w-4 h-4" />
            <span className="text-sm font-bold tracking-wide">報名加碼再送</span>
          </div>
          <h2 className="text-3xl md:text-5xl font-bold text-foreground mb-6">
            <span className="text-primary">6 大素材包</span>，價值超過課程本身
          </h2>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            報名即送！讓你的作品更上一層樓的實用素材
          </p>
          <div className="w-24 h-1.5 bg-gradient-to-r from-accent to-primary mx-auto rounded-full mt-8" />
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 max-w-5xl mx-auto">
          {bonuses.map((bonus, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, scale: 0.95 }}
              whileInView={{ opacity: 1, scale: 1 }}
              viewport={{ once: true, margin: "-50px" }}
              transition={{ delay: i * 0.08, duration: 0.4 }}
              className="group relative p-6 rounded-2xl bg-gradient-to-br from-card to-card/80 border border-border hover:border-accent/40 transition-all duration-300 hover:shadow-lg hover:shadow-accent/5"
            >
              <div className="absolute top-0 right-0 px-3 py-1 rounded-bl-xl rounded-tr-2xl bg-accent/10 text-accent text-[11px] font-bold">
                FREE
              </div>
              <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-accent/15 to-primary/15 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform duration-300">
                <bonus.icon className="w-6 h-6 text-accent" />
              </div>
              <h3 className="text-lg font-bold text-foreground mb-2">{bonus.title}</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">{bonus.desc}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
