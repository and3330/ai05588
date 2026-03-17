import { motion } from "framer-motion";
import { Lightbulb, MousePointerClick, Globe, Blocks, CheckCircle2 } from "lucide-react";

const takeaways = [
  {
    icon: Lightbulb,
    step: "01",
    title: "原來 AI 系統要這樣用！",
    desc: "打破你對 AI 的舊認知，掌握最高效的 AI 整合思維，讓 AI 真正為你工作。",
  },
  {
    icon: MousePointerClick,
    step: "02",
    title: "不用燒腦，直接選一套系統開始",
    desc: "我們為你準備好了成熟的系統模板，只要選擇、套用，馬上就能啟動你的事業。",
  },
  {
    icon: Globe,
    step: "03",
    title: "直接獲得一套屬於自己的個人網站",
    desc: "說明會結束後，你就能帶走一個完整的個人網站，開始對外接案或經營品牌。",
  },
  {
    icon: Blocks,
    step: "04",
    title: "開始打造自己的未來整合系統",
    desc: "從單一網站出發，一步步擴展成完整的 AI 自動化商業系統，建立你的數位帝國。",
  },
];

export function TakeawaysSection() {
  const scrollToRegister = () => {
    document.getElementById("register")?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <section className="py-24 bg-background relative overflow-hidden">
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-primary/8 rounded-full blur-[150px] pointer-events-none" />

      <div className="container mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-100px" }}
          className="text-center mb-16"
        >
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 border border-primary/20 text-primary mb-6">
            <CheckCircle2 className="w-4 h-4" />
            <span className="text-sm font-bold tracking-wide">說明會收穫</span>
          </div>
          <h2 className="text-3xl md:text-5xl font-bold text-foreground mb-6">
            聽完你會<span className="text-primary">了解什麼</span>？
          </h2>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            90 分鐘後，你將帶著全新的視野和實際可用的工具離開。
          </p>
          <div className="w-24 h-1.5 bg-gradient-to-r from-primary to-accent mx-auto rounded-full mt-8" />
        </motion.div>

        <div className="max-w-4xl mx-auto relative">
          <div className="absolute left-[27px] top-8 bottom-8 w-px bg-gradient-to-b from-primary/50 via-accent/50 to-transparent hidden md:block" />

          <div className="space-y-6">
            {takeaways.map((item, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, x: -30 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true, margin: "-50px" }}
                transition={{ delay: i * 0.1, duration: 0.5 }}
                className="flex gap-6 items-start group"
              >
                <div className="shrink-0 relative z-10">
                  <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-primary to-accent flex items-center justify-center shadow-lg shadow-primary/20 group-hover:shadow-primary/40 group-hover:scale-110 transition-all duration-300">
                    <item.icon className="w-7 h-7 text-white" />
                  </div>
                </div>

                <div className="flex-1 bg-card border border-border rounded-2xl p-6 group-hover:border-primary/30 group-hover:shadow-[0_0_30px_-15px_rgba(139,92,246,0.2)] transition-all duration-300">
                  <div className="flex items-center gap-3 mb-2">
                    <span className="text-xs font-bold text-primary bg-primary/10 px-2 py-0.5 rounded-full">STEP {item.step}</span>
                  </div>
                  <h3 className="text-xl font-bold text-foreground mb-2">{item.title}</h3>
                  <p className="text-muted-foreground leading-relaxed">{item.desc}</p>
                </div>
              </motion.div>
            ))}
          </div>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-center mt-14"
        >
          <button
            onClick={scrollToRegister}
            className="group relative px-8 py-4 rounded-xl font-bold text-white bg-gradient-to-r from-primary to-accent shadow-lg shadow-primary/25 hover:shadow-xl hover:shadow-primary/40 transition-all duration-300 hover:-translate-y-1 overflow-hidden"
          >
            <div className="absolute inset-0 bg-white/20 translate-y-full group-hover:translate-y-0 transition-transform duration-300 ease-out" />
            <span className="relative flex items-center justify-center gap-2">
              我要報名免費說明會
              <CheckCircle2 className="w-5 h-5 group-hover:scale-110 transition-transform" />
            </span>
          </button>
        </motion.div>
      </div>
    </section>
  );
}
