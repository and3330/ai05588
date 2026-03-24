import { motion } from "framer-motion";
import { Headphones, Users, RefreshCw } from "lucide-react";

const supports = [
  {
    icon: Headphones,
    title: "專屬技術支援",
    desc: "課後有任何問題，都可以在專屬社群直接問，ANDY 老師親自解答。讓你不再卡關，學習不中斷。",
    highlight: "遇到問題不用怕",
  },
  {
    icon: Users,
    title: "終身學員社群",
    desc: "加入學員專屬社群，與同學交流心得、分享作品、持續互相學習成長。人脈就是錢脈！",
    highlight: "持續學習成長",
  },
  {
    icon: RefreshCw,
    title: "課程持續更新",
    desc: "AI 領域日新月異，我們的課程內容會持續更新，讓你永遠走在最前面，不怕被時代淘汰。",
    highlight: "永遠不落伍",
  },
];

export function SupportSection() {
  return (
    <section className="py-24 bg-muted/30 relative overflow-hidden border-y border-border/50">
      <div className="absolute bottom-0 right-0 w-[400px] h-[400px] bg-primary/8 rounded-full blur-[120px] pointer-events-none" />

      <div className="container mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-100px" }}
          className="text-center mb-16"
        >
          <h2 className="text-3xl md:text-5xl font-bold text-foreground mb-6">
            課後<span className="text-primary">持續陪伴</span>，讓學習不只一天
          </h2>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            我們不只教你技術，更陪你走過從零到上線的每一步
          </p>
          <div className="w-24 h-1.5 bg-gradient-to-r from-primary to-accent mx-auto rounded-full mt-8" />
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-5xl mx-auto">
          {supports.map((item, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-50px" }}
              transition={{ delay: i * 0.15, duration: 0.5 }}
              className="group relative text-center p-8 rounded-2xl bg-card border border-border hover:border-primary/30 transition-all duration-300 hover:shadow-lg hover:shadow-primary/5"
            >
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-primary/15 to-accent/15 flex items-center justify-center mx-auto mb-6 group-hover:scale-110 transition-transform duration-300">
                <item.icon className="w-8 h-8 text-primary" />
              </div>
              <div className="inline-flex items-center px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-bold mb-4">
                {item.highlight}
              </div>
              <h3 className="text-xl font-bold text-foreground mb-3">{item.title}</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">{item.desc}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
