import { motion } from "framer-motion";
import { Briefcase, Rocket, TrendingUp, Users, Globe, Award } from "lucide-react";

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
                <h3 className="text-xl font-bold text-foreground mb-3">人人創建 AI 大平台的時代</h3>
                <p className="text-muted-foreground leading-relaxed text-sm">
                  未來不再是少數工程師的專利。每個人都能用 AI 打造屬於自己的平台、建立自己的數位資產，開啟全新的商業模式。
                </p>
              </div>
            </div>

            <div className="relative bg-gradient-to-br from-primary/5 to-primary/15 border border-primary/30 rounded-2xl p-8 overflow-hidden group hover:border-primary/50 transition-all duration-300">
              <div className="absolute top-0 right-0 w-32 h-32 bg-primary/10 rounded-full blur-[60px] pointer-events-none group-hover:bg-primary/20 transition-colors" />
              <div className="relative z-10">
                <div className="w-12 h-12 rounded-xl bg-primary/20 flex items-center justify-center mb-5">
                  <Award className="w-6 h-6 text-primary" />
                </div>
                <h3 className="text-xl font-bold text-foreground mb-3">掌握 AI，讓企業更想留住你</h3>
                <p className="text-muted-foreground leading-relaxed text-sm">
                  會用 AI 建系統的人才，是每間企業爭相搶留的核心戰力。掌握這項技能，讓你的職場價值翻倍成長。
                </p>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
