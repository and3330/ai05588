import { motion } from "framer-motion";
import { Lock } from "lucide-react";

const tools = [
  {
    name: "ChatGPT",
    logo: "https://upload.wikimedia.org/wikipedia/commons/0/04/ChatGPT_logo.svg",
    desc: "AI 對話與內容生成",
  },
  {
    name: "Claude",
    logo: "images/claude-ai.png",
    localLogo: true,
    desc: "高階 AI 推理與分析",
  },
  {
    name: "Gemini",
    logo: "https://upload.wikimedia.org/wikipedia/commons/8/8a/Google_Gemini_logo.svg",
    desc: "Google 多模態 AI",
  },
  {
    name: "BytePlus",
    logo: null,
    logoText: "BytePlus",
    desc: "智慧影音與內容工具",
  },
  {
    name: "剪映",
    logo: null,
    logoText: "剪映",
    desc: "AI 影片剪輯製作",
  },
  {
    name: "神秘武器",
    logo: null,
    secret: true,
    desc: "亞洲區域尚未被發現的 AI 自動化賺錢平台",
  },
];

export function ToolsSection() {
  return (
    <section className="py-24 bg-background relative overflow-hidden">
      <div className="absolute bottom-0 left-0 w-[400px] h-[400px] bg-primary/10 rounded-full blur-[120px] pointer-events-none" />

      <div className="container mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-100px" }}
          className="text-center mb-16"
        >
          <h2 className="text-3xl md:text-5xl font-bold text-foreground mb-6">
            你的<span className="text-primary">賺錢武器庫</span>
          </h2>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            這些就是幫你打造自動賺錢系統的 AI 工具——我們教你怎麼組合它們，變成你的印鈔機。
          </p>
          <div className="w-24 h-1.5 bg-gradient-to-r from-primary to-accent mx-auto rounded-full mt-8" />
        </motion.div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-5 max-w-5xl mx-auto">
          {tools.map((tool, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-50px" }}
              transition={{ delay: i * 0.05, duration: 0.4 }}
              className={`group bg-card border rounded-2xl p-6 text-center hover:-translate-y-2 transition-all duration-300 ${tool.secret ? "border-primary/50 hover:border-primary hover:shadow-[0_0_30px_-10px_rgba(139,92,246,0.4)]" : "border-border hover:border-primary/30 hover:shadow-[0_0_20px_-10px_rgba(139,92,246,0.2)]"}`}
            >
              <div className="w-16 h-16 rounded-2xl mx-auto mb-4 flex items-center justify-center bg-muted group-hover:bg-primary/10 transition-colors">
                {tool.secret ? (
                  <div className="relative">
                    <Lock className="w-8 h-8 text-primary animate-pulse" />
                  </div>
                ) : tool.logo ? (
                  <img src={tool.localLogo ? `${import.meta.env.BASE_URL}${tool.logo}` : tool.logo} alt={tool.name} className="w-10 h-10 object-contain" />
                ) : (
                  <span className="text-lg font-black text-foreground">{tool.logoText}</span>
                )}
              </div>
              <h3 className={`text-sm font-bold mb-1 ${tool.secret ? "text-primary" : "text-foreground"}`}>{tool.name}</h3>
              <p className="text-xs text-muted-foreground leading-snug">{tool.desc}</p>
              {tool.secret && (
                <div className="mt-2 px-2 py-0.5 rounded-full bg-primary/10 border border-primary/20 inline-block">
                  <span className="text-[10px] font-bold text-primary">說明會揭曉</span>
                </div>
              )}
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
