import { motion } from "framer-motion";
import { BookOpen, MonitorPlay, Bot, Trophy, Headphones } from "lucide-react";

const topics = [
  {
    icon: BookOpen,
    title: "AI 創業家的賺錢邏輯",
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
    desc: "分享學員如何從零開始，用 AI 創業家模式實現月入數萬的被動收入。"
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
          <h2 className="text-3xl md:text-5xl font-bold text-foreground mb-6">課程帶你看到<span className="text-primary">完整賺錢藍圖</span></h2>
          <div className="w-24 h-1.5 bg-gradient-to-r from-accent to-primary mx-auto rounded-full" />
          <p className="mt-6 text-lg text-muted-foreground max-w-2xl mx-auto">
為你拆解 AI 創業家的完整系統，讓你看見從 0 到自動收入的清晰路徑。
          </p>
        </motion.div>

        <div className="max-w-5xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-5 sm:gap-6">
          {topics.map((topic, index) => {
            const Icon = topic.icon;
            return (
              <motion.div
                key={topic.title}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-50px" }}
                transition={{ duration: 0.5, delay: index * 0.08 }}
                className="relative flex gap-4 rounded-2xl border border-border bg-card p-6 shadow-lg shadow-primary/5 hover:border-primary/40 transition-colors"
              >
                <div className="flex-shrink-0">
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-accent text-white">
                    <Icon className="h-6 w-6" />
                  </div>
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-sm font-bold text-primary">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <h3 className="text-lg font-bold text-foreground leading-snug">
                      {topic.title}
                    </h3>
                  </div>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    {topic.desc}
                  </p>
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
