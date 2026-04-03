import { motion } from "framer-motion";
import { Code2, Users, Rocket, MessageCircle, ArrowRight } from "lucide-react";

const benefits = [
  {
    icon: Code2,
    title: "專業 Vicoding 團隊",
    desc: "擁有豐富 AI 無代碼開發經驗，快速交付高品質專案",
  },
  {
    icon: Users,
    title: "優秀畢業學員資源",
    desc: "經過實戰訓練的學員，具備 AI 建站與自動化系統能力",
  },
  {
    icon: Rocket,
    title: "從需求到上線一站式服務",
    desc: "網站建置、AI 系統整合、自動化流程，全部幫你搞定",
  },
];

export function OutsourcingSection() {
  return (
    <section className="py-20 bg-gradient-to-b from-background to-muted/30 relative overflow-hidden">
      <div className="absolute top-0 right-0 w-[400px] h-[400px] bg-accent/10 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-0 left-0 w-[300px] h-[300px] bg-primary/10 rounded-full blur-[100px] pointer-events-none" />

      <div className="container mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-50px" }}
          transition={{ duration: 0.6 }}
          className="text-center mb-12"
        >
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-accent/10 border border-accent/20 text-accent text-sm font-medium mb-6">
            <Code2 className="w-4 h-4" />
            開發外包服務
          </div>
          <h2 className="text-3xl md:text-5xl font-bold text-foreground mb-4">
            有開發需求？<span className="text-primary">交給我們！</span>
          </h2>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            不論你是企業主還是創業者，如果有任何網站開發、AI 系統建置、自動化流程的外包需求，我們都能幫你實現
          </p>
        </motion.div>

        <div className="grid md:grid-cols-3 gap-6 max-w-4xl mx-auto mb-12">
          {benefits.map((item, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-30px" }}
              transition={{ duration: 0.5, delay: i * 0.15 }}
              className="relative p-6 rounded-2xl bg-card border border-border hover:border-primary/30 hover:shadow-lg hover:shadow-primary/5 transition-all group"
            >
              <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-primary/15 to-accent/15 flex items-center justify-center mb-4 group-hover:from-primary/25 group-hover:to-accent/25 transition-colors">
                <item.icon className="w-6 h-6 text-primary" />
              </div>
              <h3 className="text-lg font-bold text-foreground mb-2">{item.title}</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">{item.desc}</p>
            </motion.div>
          ))}
        </div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-30px" }}
          transition={{ duration: 0.5, delay: 0.3 }}
          className="max-w-2xl mx-auto text-center"
        >
          <div className="p-6 rounded-2xl bg-gradient-to-r from-primary/5 to-accent/5 border border-primary/20">
            <p className="text-muted-foreground mb-4">
              歡迎直接聯繫我們，討論你的開發需求，我們會為你量身打造最適合的解決方案。
            </p>
            <a
              href="https://lin.ee/xTi1XBz"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-[#06C755] to-[#05b34d] text-white font-semibold hover:opacity-90 transition-opacity shadow-lg shadow-[#06C755]/20"
            >
              <MessageCircle className="w-5 h-5" />
              LINE 聯繫我們
              <ArrowRight className="w-4 h-4" />
            </a>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
