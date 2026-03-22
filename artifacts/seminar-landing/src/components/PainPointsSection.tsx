import { motion } from "framer-motion";
import { Clock, DollarSign, BrainCircuit, TrendingDown, Rocket } from "lucide-react";

const points = [
  {
    icon: Clock,
    title: "時間全被工作綁死",
    desc: "每天忙到沒有自己的時間，收入卻沒有跟著成長。用時間換錢的模式讓你越來越疲憊。"
  },
  {
    icon: DollarSign,
    title: "收入遇到天花板",
    desc: "不管怎麼努力，薪水就是那個數字。想加薪要看老闆臉色，想創業又怕風險太大。"
  },
  {
    icon: BrainCircuit,
    title: "知道 AI 是機會，卻不知怎麼變現",
    desc: "每天看到別人用 AI 賺錢的消息，自己卻只會用 ChatGPT 聊天，不知道怎麼把 AI 變成收入。"
  },
  {
    icon: TrendingDown,
    title: "創業成本太高，不敢踏出第一步",
    desc: "請人、租辦公室、買系統⋯⋯光想到創業要花的錢就卻步了。害怕投入之後血本無歸。"
  },
  {
    icon: Rocket,
    title: "羨慕別人躺著賺，自己只能拼命做",
    desc: "看著別人打造被動收入系統、環遊世界，自己卻還在用體力換錢，感覺被時代拋在後面。"
  }
];

export function PainPointsSection() {
  return (
    <section id="painpoints" className="py-24 bg-background relative overflow-hidden">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-100px" }}
          className="text-center mb-16"
        >
          <h2 className="text-3xl md:text-5xl font-bold text-foreground mb-6">你是不是也<span className="text-primary">卡在這裡</span>？</h2>
          <div className="w-24 h-1.5 bg-gradient-to-r from-primary to-accent mx-auto rounded-full" />
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 max-w-6xl mx-auto">
          {points.map((point, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-50px" }}
              transition={{ delay: i * 0.1, duration: 0.5 }}
              className="bg-card p-8 rounded-2xl border border-border hover:border-primary/50 hover:shadow-[0_0_30px_-15px_rgba(139,92,246,0.3)] transition-all duration-300 group"
            >
              <div className="w-14 h-14 rounded-xl bg-primary/10 flex items-center justify-center mb-6 group-hover:scale-110 group-hover:bg-primary/20 transition-all duration-300">
                <point.icon className="w-7 h-7 text-primary" />
              </div>
              <h3 className="text-xl font-bold text-foreground mb-3">{point.title}</h3>
              <p className="text-muted-foreground leading-relaxed">{point.desc}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
