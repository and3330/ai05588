import { motion } from "framer-motion";
import { Check, Target } from "lucide-react";

const identities = [
  {
    letter: "A",
    label: "我剛開始，還在學習階段",
    question: "我剛學會 AI，但不知道如何開始？",
    points: [
      "想學 AI 工具與基礎應用",
      "想知道 AI 如何幫助我",
      "需要清楚的學習路徑",
    ],
    fit: "適合：AI 新手 / 想轉型的人",
  },
  {
    letter: "B",
    label: "我知道 AI，可以應用一些",
    question: "我有用過 AI 工具，但還沒變現？",
    points: [
      "會使用 AI 工具做內容 / 圖片 / 文案",
      "想提升效率，減少人工時間",
      "想知道如何變現與建立系統",
    ],
    fit: "適合：斜槓族 / 自媒體 / 小資創業者",
  },
  {
    letter: "C",
    label: "我想打造 AI 自動賺錢系統",
    question: "我想用 AI 打造自動化的事業，創造穩定收入？",
    points: [
      "想建立完整的自動化營運系統",
      "想擴大規模，打造品牌與團隊",
      "想創造可持續的被動收入",
    ],
    fit: "適合：企業主 / 創業者 / 想放大收入的人",
  },
];

export function TargetAudienceSection() {
  return (
    <section className="py-24 bg-background relative overflow-hidden">
      <div className="absolute bottom-0 right-0 w-[500px] h-[500px] bg-primary/8 rounded-full blur-[150px] pointer-events-none" />

      <div className="container mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-100px" }}
          className="text-center mb-16"
        >
          <h2 className="text-3xl md:text-5xl font-bold text-foreground mb-6">
            在座的你，屬於<span className="text-primary">哪一種身分</span>？
          </h2>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            請在心中選一個最接近你的狀態，我們為你準備了不同的解決方案！
          </p>
          <div className="w-24 h-1.5 bg-gradient-to-r from-primary to-accent mx-auto rounded-full mt-8" />
        </motion.div>

        <div className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-5 sm:gap-6">
          {identities.map((item, index) => (
            <motion.div
              key={item.letter}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-50px" }}
              transition={{ duration: 0.5, delay: index * 0.1 }}
              className="flex flex-col rounded-2xl border border-border bg-card p-6 shadow-lg shadow-primary/5 hover:border-primary/40 transition-colors"
            >
              <div className="flex items-center gap-3 mb-4">
                <div className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-accent text-lg font-bold text-white">
                  {item.letter}
                </div>
                <span className="text-sm font-semibold text-muted-foreground leading-snug">
                  {item.label}
                </span>
              </div>

              <h3 className="text-lg font-bold text-foreground leading-snug mb-4">
                {item.question}
              </h3>

              <ul className="space-y-2.5 mb-6 flex-1">
                {item.points.map((point) => (
                  <li key={point} className="flex items-start gap-2">
                    <Check className="h-4 w-4 flex-shrink-0 mt-0.5 text-primary" />
                    <span className="text-sm text-muted-foreground leading-relaxed">
                      {point}
                    </span>
                  </li>
                ))}
              </ul>

              <div className="rounded-xl bg-primary/10 px-4 py-2.5 text-center text-sm font-bold text-primary">
                {item.fit}
              </div>
            </motion.div>
          ))}
        </div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-50px" }}
          transition={{ duration: 0.5, delay: 0.2 }}
          className="max-w-6xl mx-auto mt-8"
        >
          <div className="flex items-center justify-center gap-3 rounded-2xl bg-gradient-to-r from-primary to-accent px-6 py-5 text-center">
            <Target className="h-5 w-5 flex-shrink-0 text-white" />
            <p className="text-base sm:text-lg font-bold text-white">
              無論你在哪個階段，我們都能帶你打造屬於你的 AI 收入系統！
            </p>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
