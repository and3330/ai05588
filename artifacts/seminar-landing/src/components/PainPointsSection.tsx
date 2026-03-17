import { motion } from "framer-motion";
import { Code2, DollarSign, BrainCircuit, Gavel, Rocket } from "lucide-react";

const points = [
  {
    icon: Code2,
    title: "想做網站，卻不會寫程式",
    desc: "有很好的商業點子，卻因為缺乏技術背景而遲遲無法跨出第一步。"
  },
  {
    icon: DollarSign,
    title: "外包費用高昂且溝通困難",
    desc: "找工程師報價動輒數萬到數十萬，且常常做出來的東西不符合期待。"
  },
  {
    icon: BrainCircuit,
    title: "想跟上 AI 趨勢卻不知從何著手",
    desc: "每天看到 AI 的新突破，知道這是未來趨勢，卻不知道如何應用在自己身上。"
  },
  {
    icon: Gavel,
    title: "學了工具卻做不出成品",
    desc: "看過很多教學影片、買了工具，但最後還是無法整合出一個完整能用的網站。"
  },
  {
    icon: Rocket,
    title: "羨慕別人快速上線",
    desc: "看著競爭對手快速推出產品驗證市場，自己卻只能乾著急錯失良機。"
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
          <h2 className="text-3xl md:text-5xl font-bold text-foreground mb-6">你是否也有這些困擾？</h2>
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
