import { motion } from "framer-motion";
import { Briefcase, AlertCircle, Lightbulb, BookOpen, EyeOff, Quote } from "lucide-react";

const methods = [
  {
    label: "方法一",
    title: "用職業當定位",
    icon: Briefcase,
    examples: [
      "你是會計師 →「我幫中小企業主用 AI 整理財務報表」",
      "你是行銷人員 →「我幫品牌用 AI 做廣告文案」",
      "你是工程師 →「我幫非技術背景的人解決系統問題」",
    ],
    tip: "你的職業本身就是你的定位，不需要額外包裝。",
  },
  {
    label: "方法二",
    title: "用痛點當定位",
    icon: AlertCircle,
    examples: [
      "「你是不是每天花兩小時在做重複的 Excel 報表？我教你用 AI 五分鐘做完。」",
    ],
    tip: "你不需要說你是誰，你只需要說你解決什麼問題。有人有這個痛點，他就會找你。",
  },
  {
    label: "方法三",
    title: "用學習歷程當定位",
    icon: BookOpen,
    examples: [
      "「我三個月前也是完全不懂 AI 的上班族，後來我做了這些事，現在每個月多了一筆副業收入。」",
    ],
    tip: "你不需要是專家，你只需要比你的客戶多走一步。你的學習歷程就是你的故事。",
  },
  {
    label: "方法四",
    title: "先不露臉也能賺",
    icon: EyeOff,
    examples: [
      "匿名部落格寫 SEO 文章",
      "幫別人做網站接案",
      "賣模板、賣工具包",
      "做 AI 生圖服務",
    ],
    tip: "這些都不需要人設，只需要技術。等有收入、有信心了，再慢慢建立個人品牌。",
  },
];

export function NoPersonaSection() {
  return (
    <section className="py-24 bg-background relative overflow-hidden">
      <div className="absolute top-0 left-0 w-[400px] h-[400px] bg-primary/8 rounded-full blur-[150px] pointer-events-none" />

      <div className="container mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-100px" }}
          className="text-center mb-12"
        >
          <h2 className="text-3xl md:text-5xl font-bold text-foreground mb-6">
            上班族沒有人設<span className="text-primary">怎麼辦？</span>
          </h2>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            「我又不是網紅，我沒有粉絲，我沒有故事，我能做什麼？」
          </p>
          <div className="w-24 h-1.5 bg-gradient-to-r from-primary to-accent mx-auto rounded-full mt-8" />
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-50px" }}
          className="max-w-3xl mx-auto mb-12"
        >
          <div className="bg-gradient-to-r from-primary/5 to-accent/5 border border-primary/20 rounded-2xl p-6 md:p-8">
            <div className="flex items-start gap-3 mb-4">
              <Lightbulb className="w-6 h-6 text-primary shrink-0 mt-0.5" />
              <div>
                <h3 className="text-lg font-bold text-foreground mb-2">先破解一個迷思</h3>
                <p className="text-muted-foreground leading-relaxed">
                  你不需要人設，你需要的是<strong className="text-foreground">「定位」</strong>。
                </p>
              </div>
            </div>
            <div className="ml-9 space-y-1 text-sm text-muted-foreground">
              <p>人設是給網紅用的。</p>
              <p>定位是給<strong className="text-primary">想賺錢的人</strong>用的。</p>
              <p>兩件事完全不一樣。</p>
            </div>
          </div>
        </motion.div>

        <div className="max-w-4xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-6">
          {methods.map((m, i) => {
            const Icon = m.icon;
            return (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-30px" }}
                transition={{ delay: i * 0.1, duration: 0.5 }}
                className="bg-card border border-border rounded-2xl p-6 hover:border-primary/40 hover:shadow-[0_0_30px_-15px_rgba(139,92,246,0.2)] transition-all duration-300 group"
              >
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center group-hover:bg-primary/20 transition-colors">
                    <Icon className="w-5 h-5 text-primary" />
                  </div>
                  <div>
                    <span className="text-xs text-primary font-medium">{m.label}</span>
                    <h4 className="text-base font-bold text-foreground">{m.title}</h4>
                  </div>
                </div>

                <ul className="space-y-2 mb-4">
                  {m.examples.map((ex, j) => (
                    <li key={j} className="text-sm text-muted-foreground flex items-start gap-2">
                      <span className="text-primary mt-1 shrink-0">→</span>
                      <span>{ex}</span>
                    </li>
                  ))}
                </ul>

                <p className="text-xs text-primary/80 bg-primary/5 rounded-lg px-3 py-2 leading-relaxed">
                  {m.tip}
                </p>
              </motion.div>
            );
          })}
        </div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="max-w-3xl mx-auto mt-12"
        >
          <div className="relative bg-gradient-to-r from-primary/10 to-accent/10 border border-primary/30 rounded-2xl p-8 text-center">
            <Quote className="w-8 h-8 text-primary/30 mx-auto mb-4" />
            <p className="text-lg md:text-xl font-bold text-foreground leading-relaxed mb-2">
              「你不是沒有故事，你是還沒開始寫故事。」
            </p>
            <p className="text-base text-primary font-medium">
              從今天開始做，三個月後你就有故事了。
            </p>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
