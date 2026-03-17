import { motion, useMotionValue, useTransform, animate, useInView } from "framer-motion";
import { useEffect, useRef } from "react";
import { ArrowRight, TrendingDown, Rocket, Users } from "lucide-react";

function AnimatedNumber({ from, to, prefix = "", suffix = "", duration = 2 }: { from: number, to: number, prefix?: string, suffix?: string, duration?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const isInView = useInView(ref, { once: true, margin: "-50px" });
  const count = useMotionValue(from);
  const rounded = useTransform(count, (latest) => prefix + Math.round(latest).toLocaleString() + suffix);

  useEffect(() => {
    if (!isInView) return;
    const controls = animate(count, to, { duration, ease: "easeOut" });
    return controls.stop;
  }, [isInView, count, to, duration]);

  return <motion.span ref={ref}>{rounded}</motion.span>;
}

const comparisons = [
  {
    label: "做一個網站",
    before: "10～15 萬",
    after: "3,000 元內搞定",
    highlight: "還能開始接案賺回來",
  },
  {
    label: "請人做一張設計圖",
    before: "3,000 元 / 張",
    after: "3 元就有圖片",
    highlight: "省下 99.9%",
  },
  {
    label: "請人整理資訊",
    before: "每天 2,000 元",
    after: "完全免費",
    highlight: "AI 24 小時不休息",
  },
  {
    label: "請人寫文章排程",
    before: "每月 30,000 元",
    after: "一年只要 30,000 元",
    highlight: "省下 11 個月的費用",
  },
];

export function SavingsSection() {
  const scrollToRegister = () => {
    document.getElementById("register")?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <section className="py-24 bg-muted/30 relative overflow-hidden border-y border-border/50">
      <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-accent/10 rounded-full blur-[150px] pointer-events-none" />
      <div className="absolute bottom-0 left-0 w-[400px] h-[400px] bg-primary/10 rounded-full blur-[120px] pointer-events-none" />

      <div className="container mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-100px" }}
          className="text-center mb-16"
        >
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-accent/10 border border-accent/20 text-accent mb-6">
            <TrendingDown className="w-4 h-4" />
            <span className="text-sm font-bold tracking-wide">成本大比拼</span>
          </div>
          <h2 className="text-3xl md:text-5xl font-bold text-foreground mb-6">
            AI 到底能幫你<span className="text-accent">省多少錢</span>？
          </h2>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            看看傳統做法 vs AI 做法的驚人差距
          </p>
          <div className="w-24 h-1.5 bg-gradient-to-r from-accent to-primary mx-auto rounded-full mt-8" />
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-5xl mx-auto mb-16">
          {comparisons.map((item, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-50px" }}
              transition={{ delay: i * 0.1, duration: 0.5 }}
              className="bg-card border border-border rounded-2xl p-6 md:p-8 hover:border-accent/50 hover:shadow-[0_0_30px_-15px_rgba(56,189,248,0.3)] transition-all duration-300"
            >
              <p className="text-sm font-semibold text-muted-foreground mb-4 uppercase tracking-wider">{item.label}</p>
              <div className="flex items-center gap-4 mb-4">
                <div className="flex-1">
                  <p className="text-xs text-muted-foreground mb-1">傳統做法</p>
                  <p className="text-2xl font-black text-destructive line-through opacity-70">{item.before}</p>
                </div>
                <ArrowRight className="w-6 h-6 text-accent shrink-0" />
                <div className="flex-1">
                  <p className="text-xs text-muted-foreground mb-1">用 AI</p>
                  <p className="text-2xl font-black text-accent">{item.after}</p>
                </div>
              </div>
              <div className="px-3 py-1.5 rounded-full bg-accent/10 border border-accent/20 inline-block">
                <span className="text-sm font-medium text-accent">{item.highlight}</span>
              </div>
            </motion.div>
          ))}
        </div>

        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-50px" }}
          className="max-w-4xl mx-auto bg-gradient-to-br from-primary/10 to-accent/10 border-2 border-primary/30 rounded-3xl p-8 md:p-12 text-center shadow-[0_0_60px_-20px_rgba(139,92,246,0.3)]"
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-8">
            <div className="flex items-center gap-4 justify-center md:justify-end">
              <div className="w-14 h-14 rounded-xl bg-accent/20 flex items-center justify-center shrink-0">
                <Rocket className="w-7 h-7 text-accent" />
              </div>
              <div className="text-left">
                <p className="text-lg font-bold text-foreground">省錢又能接案</p>
                <p className="text-sm text-muted-foreground">這套系統幫你省錢的同時，還能開始幫你賺錢</p>
              </div>
            </div>
            <div className="flex items-center gap-4 justify-center md:justify-start">
              <div className="w-14 h-14 rounded-xl bg-primary/20 flex items-center justify-center shrink-0">
                <Users className="w-7 h-7 text-primary" />
              </div>
              <div className="text-left">
                <p className="text-lg font-bold text-foreground">人人都可以是 AI 顧問</p>
                <p className="text-sm text-muted-foreground">掌握這項技能，你就是最搶手的 AI 人才</p>
              </div>
            </div>
          </div>

          <h3 className="text-2xl md:text-3xl font-black text-foreground mb-4">
            你需要的就是最完整的 <span className="text-primary">AI 實戰經驗</span>！
          </h3>
          <p className="text-muted-foreground mb-8 max-w-xl mx-auto">
            別再花冤枉錢，用最低成本打造你的數位帝國
          </p>
          <button
            onClick={scrollToRegister}
            className="group relative px-8 py-4 rounded-xl font-bold text-white bg-gradient-to-r from-primary to-accent shadow-lg shadow-primary/25 hover:shadow-xl hover:shadow-primary/40 transition-all duration-300 hover:-translate-y-1 overflow-hidden"
          >
            <div className="absolute inset-0 bg-white/20 translate-y-full group-hover:translate-y-0 transition-transform duration-300 ease-out" />
            <span className="relative flex items-center justify-center gap-2">
              立即報名免費說明會
              <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
            </span>
          </button>
        </motion.div>
      </div>
    </section>
  );
}
