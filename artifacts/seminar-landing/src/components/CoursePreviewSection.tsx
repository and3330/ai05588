import { motion } from "framer-motion";
import { BookOpen, MonitorPlay, Bot, Trophy, Headphones } from "lucide-react";

const topics = [
  {
    icon: BookOpen,
    title: "AI 無代碼核心心法",
    desc: "拋棄傳統語法學習，教你如何用「人話」精準指揮 AI 產出高品質程式碼。"
  },
  {
    icon: MonitorPlay,
    title: "30 分鐘實戰演示",
    desc: "現場示範從無到有，不寫一行扣，打造包含資料庫與會員系統的完整網站。"
  },
  {
    icon: Bot,
    title: "告別複雜串接，擁有完整 AI 系統",
    desc: "大家都在用 n8n、Make 串來串去搞得頭昏眼花？我們直接給你一套完整的可視覺化 AI 系統，不用再煩惱代碼，專注在你的業務上。"
  },
  {
    icon: Headphones,
    title: "AI 客服系統",
    desc: "打造 24 小時不間斷的智慧客服，自動回覆客戶問題、處理訂單查詢，讓你的服務永不打烊。"
  },
  {
    icon: Trophy,
    title: "成功案例與變現模式",
    desc: "解析如何利用這項技能接案賺錢，或是快速驗證你的商業點子。"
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
          <h2 className="text-3xl md:text-5xl font-bold text-foreground mb-6">說明會你將學到什麼？</h2>
          <div className="w-24 h-1.5 bg-gradient-to-r from-accent to-primary mx-auto rounded-full" />
          <p className="mt-6 text-lg text-muted-foreground max-w-2xl mx-auto">
            我們將在 90 分鐘的精華說明會中，為你拆解最先進的 AI 建站流程。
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
              <div className="shrink-0 w-16 h-16 rounded-2xl bg-gradient-to-br from-primary/20 to-accent/20 flex items-center justify-center border border-white/5">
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
