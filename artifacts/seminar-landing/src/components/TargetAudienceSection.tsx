import { motion } from "framer-motion";
import { Briefcase, Rocket, TrendingUp, Users } from "lucide-react";

const audiences = [
  {
    icon: Briefcase,
    title: "上班族",
    desc: "讓系統更加流暢，用 AI 自動化繁瑣工作，提升效率成為公司不可或缺的人才。",
    color: "primary",
  },
  {
    icon: Rocket,
    title: "創業者",
    desc: "讓 AI 加速你的創業思維，快速驗證商業模式、打造 MVP，用最低成本啟動你的事業。",
    color: "accent",
  },
  {
    icon: TrendingUp,
    title: "老闆",
    desc: "讓 AI 幫助你變成一個聰明數錢的老闆！降低營運成本、優化流程，把時間花在決策而非瑣事。",
    color: "primary",
  },
  {
    icon: Users,
    title: "家長與小孩",
    desc: "講師另有開設專門的親子 AI 課程，讓孩子從小掌握未來最重要的技能，贏在起跑點。",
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
            這堂課程<span className="text-primary">適合誰</span>？
          </h2>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            不論你的背景是什麼，只要你想用 AI 改變現狀，這裡就是你的起點。
          </p>
          <div className="w-24 h-1.5 bg-gradient-to-r from-primary to-accent mx-auto rounded-full mt-8" />
        </motion.div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 max-w-6xl mx-auto">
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
      </div>
    </section>
  );
}
