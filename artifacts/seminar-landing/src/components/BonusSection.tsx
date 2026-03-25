import { motion } from "framer-motion";
import { Wand2, Layout, Palette, Settings, Package, BookOpen, Users } from "lucide-react";

const bonuses = [
  {
    icon: Layout,
    title: "所有專業網站模板包",
    desc: "各行業的精美網站模板，只要修改文字和圖片就可以直接上線，省下大量開發時間。",
  },
  {
    icon: Palette,
    title: "風格素材庫",
    desc: "告訴你去哪裡找到最好的素材，不用再花時間大海撈針，直接用就對了。",
  },
  {
    icon: Settings,
    title: "AI 自動化模板設定教學",
    desc: "手把手教你如何設定自動化模板，讓你的系統真正跑起來、幫你賺錢。",
  },
  {
    icon: Package,
    title: "各種底層 API 商用套件",
    desc: "直接提供給你，幫你省下大筆購買費用，不用再去買貴的套件。",
  },
  {
    icon: BookOpen,
    title: "完整課程講義",
    desc: "圖文並茂的電子書講義，課後隨時複習，不怕忘記任何步驟。",
  },
  {
    icon: Users,
    title: "最完整的交流群",
    desc: "加入學員專屬社群，與同學交流心得、分享作品，持續互相學習成長。",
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
            賺錢落地<span className="text-primary">所有需要的東西</span>，一次給你
          </h2>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            這就是我們跟別人不一樣的地方——不只教你，還把工具全部打包給你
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
