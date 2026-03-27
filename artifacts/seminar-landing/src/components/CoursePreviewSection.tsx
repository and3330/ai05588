import { motion } from "framer-motion";
import { BookOpen, MonitorPlay, Bot, Trophy, Headphones } from "lucide-react";

const topics = [
  {
    icon: BookOpen,
    title: "AI 一人公司的賺錢邏輯",
    desc: "拆解一個人如何用 AI 取代整個團隊，打造從 0 到自動收入的完整商業閉環。"
  },
  {
    icon: MonitorPlay,
    title: "30 分鐘現場打造賺錢系統",
    desc: "現場示範從無到有，不寫一行程式，打造包含會員系統、自動收款的完整商業平台。"
  },
  {
    icon: Bot,
    title: "一套完整的 AI 自動化系統",
    desc: "別人還在用 n8n、Make 東拼西湊，我們直接給你一套完整的 AI 商業系統，讓你專注在賺錢這件事上。"
  },
  {
    icon: Headphones,
    title: "AI 自動客服 = 24 小時業務員",
    desc: "打造永不下班的 AI 客服，自動回覆、自動成交、自動收款——你睡覺時它幫你做生意。"
  },
  {
    icon: Trophy,
    title: "真實變現案例拆解",
    desc: "分享學員如何從零開始，用 AI 一人公司模式實現月入數萬的被動收入。"
  }
];

export function CoursePreviewSection() {
  return (
    <section id="preview" className="py-24 bg-background relative">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-100px" }}
          className="text-center mb-16"
        >
          <h2 className="text-3xl md:text-5xl font-bold text-foreground mb-6">說明會帶你看到<span className="text-primary">完整賺錢藍圖</span></h2>
          <div className="w-24 h-1.5 bg-gradient-to-r from-accent to-primary mx-auto rounded-full" />
          <p className="mt-6 text-lg text-muted-foreground max-w-2xl mx-auto">
            50 分鐘，為你拆解 AI 一人公司的完整系統，讓你看見從 0 到自動收入的清晰路徑。
          </p>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-5xl mx-auto">
          {topics.map((topic, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, x: i % 2 === 0 ? -30 : 30 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true, margin: "-50px" }}
              transition={{ delay: 0.1 * i, duration: 0.5 }}
              className="flex gap-6 p-8 rounded-2xl bg-card/50 border border-border hover:bg-card hover:border-primary/30 transition-all duration-300"
            >
              <div className="shrink-0 w-16 h-16 rounded-2xl bg-gradient-to-br from-primary/20 to-accent/20 flex items-center justify-center border border-border">
                <topic.icon className="w-8 h-8 text-primary" />
              </div>
              <div>
                <h3 className="text-xl font-bold text-foreground mb-2">{topic.title}</h3>
                <p className="text-muted-foreground leading-relaxed">{topic.desc}</p>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
