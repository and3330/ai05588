import { motion } from "framer-motion";
import { Briefcase, Rocket, TrendingUp, Users, Globe, Award } from "lucide-react";

const audiences = [
  {
    icon: Briefcase,
    title: "想擺脫死薪水的上班族",
    desc: "用下班時間打造你的 AI 副業系統，讓收入不再只靠一份薪水。系統幫你 24 小時賺錢，你只負責收錢。",
    color: "primary",
  },
  {
    icon: Rocket,
    title: "想低成本創業的人",
    desc: "不用請員工、不用租辦公室。一個人 + AI 就能啟動一間公司，用最小風險驗證你的商業點子。",
    color: "accent",
  },
  {
    icon: TrendingUp,
    title: "想降本增效的老闆",
    desc: "用 AI 取代整個營運團隊，把人事成本降低 90%。讓系統自動處理客服、行銷、收款，你只管決策。",
    color: "primary",
  },
  {
    icon: Users,
    title: "想幫孩子提前佈局的家長",
    desc: "講師另有開設專門的親子 AI 課程，讓孩子從小掌握 AI 時代的創業思維，比同齡人早十年起跑。",
    color: "accent",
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
            誰最需要這套<span className="text-primary">翻身系統</span>？
          </h2>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            不論你現在是什麼身份，只要你不甘於現狀，AI 創業家就是你的翻身機會。
          </p>
          <div className="w-24 h-1.5 bg-gradient-to-r from-primary to-accent mx-auto rounded-full mt-8" />
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-50px" }}
          transition={{ duration: 0.6 }}
          className="max-w-4xl mx-auto mb-16"
        >
          <img
            src="https://ictapro.b-cdn.net/ChatGPT%20Image%202026%E5%B9%B45%E6%9C%8819%E6%97%A5%20%E4%B8%8B%E5%8D%8808_18_35.png"
            alt="誰最需要這套翻身系統"
            className="w-full h-auto rounded-2xl shadow-2xl shadow-primary/10 border border-border"
            loading="lazy"
          />
        </motion.div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 max-w-6xl mx-auto mb-16">
          {audiences.map((item, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-50px" }}
              transition={{ delay: i * 0.1, duration: 0.5 }}
              className="bg-card border border-border rounded-2xl p-8 text-center hover:border-primary/50 hover:shadow-[0_0_30px_-15px_rgba(139,92,246,0.3)] hover:-translate-y-2 transition-all duration-300 group"
            >
              <div className={`w-16 h-16 rounded-2xl mx-auto mb-6 flex items-center justify-center group-hover:scale-110 transition-transform duration-300 ${item.color === "accent" ? "bg-accent/10 group-hover:bg-accent/20" : "bg-primary/10 group-hover:bg-primary/20"}`}>
                <item.icon className={`w-8 h-8 ${item.color === "accent" ? "text-accent" : "text-primary"}`} />
              </div>
              <h3 className="text-xl font-bold text-foreground mb-3">{item.title}</h3>
              <p className="text-muted-foreground leading-relaxed text-sm">{item.desc}</p>
            </motion.div>
          ))}
        </div>

        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-50px" }}
          className="max-w-5xl mx-auto"
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="relative bg-gradient-to-br from-accent/5 to-accent/15 border border-accent/30 rounded-2xl p-8 overflow-hidden group hover:border-accent/50 transition-all duration-300">
              <div className="absolute top-0 right-0 w-32 h-32 bg-accent/10 rounded-full blur-[60px] pointer-events-none group-hover:bg-accent/20 transition-colors" />
              <div className="relative z-10">
                <div className="w-12 h-12 rounded-xl bg-accent/20 flex items-center justify-center mb-5">
                  <Globe className="w-6 h-6 text-accent" />
                </div>
                <h3 className="text-xl font-bold text-foreground mb-3">AI 創業時代已經來臨</h3>
                <p className="text-muted-foreground leading-relaxed text-sm">
                  AI 讓一個人就能做到過去整個團隊才能完成的事。建站、行銷、客服、收款——全部自動化，你只需要一台電腦。
                </p>
              </div>
            </div>

            <div className="relative bg-gradient-to-br from-primary/5 to-primary/15 border border-primary/30 rounded-2xl p-8 overflow-hidden group hover:border-primary/50 transition-all duration-300">
              <div className="absolute top-0 right-0 w-32 h-32 bg-primary/10 rounded-full blur-[60px] pointer-events-none group-hover:bg-primary/20 transition-colors" />
              <div className="relative z-10">
                <div className="w-12 h-12 rounded-xl bg-primary/20 flex items-center justify-center mb-5">
                  <Award className="w-6 h-6 text-primary" />
                </div>
                <h3 className="text-xl font-bold text-foreground mb-3">現在入場，就是最早的一批人</h3>
                <p className="text-muted-foreground leading-relaxed text-sm">
                  99% 的人還在觀望，只有 1% 的人已經開始用 AI 建立自動賺錢系統。越早佈局，紅利越大。
                </p>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
