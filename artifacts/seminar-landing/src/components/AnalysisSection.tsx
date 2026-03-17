import { motion, useMotionValue, useTransform, animate, useInView } from "framer-motion";
import { useEffect, useRef } from "react";
import { CheckCircle2, XCircle, Sparkles } from "lucide-react";

function AnimatedCounter({ from, to, suffix = "", duration = 2 }: { from: number, to: number, suffix?: string, duration?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const isInView = useInView(ref, { once: true, margin: "-50px" });
  const count = useMotionValue(from);
  const rounded = useTransform(count, (latest) => Math.round(latest) + suffix);

  useEffect(() => {
    if (isInView) {
      const controls = animate(count, to, { duration, ease: "easeOut" });
      return controls.stop;
    }
  }, [isInView, count, to, duration]);

  return <motion.span ref={ref}>{rounded}</motion.span>;
}

export function AnalysisSection() {
  return (
    <section className="py-24 bg-muted/30 relative border-y border-border/50">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
          
          {/* Left Side: Stats and Analysis */}
          <motion.div 
            initial={{ opacity: 0, x: -30 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, margin: "-100px" }}
            transition={{ duration: 0.6 }}
          >
            <h2 className="text-3xl md:text-5xl font-bold text-foreground mb-6 leading-tight">
              為什麼 AI 無代碼建站 <br/><span className="text-primary">是未來趨勢？</span>
            </h2>
            <p className="text-lg text-muted-foreground mb-10">
              傳統開發模式耗時、費力且成本高昂。現在，有了 AI Agent 的輔助，你只需要專注於業務邏輯與創意，剩下的實作全部交給 AI。
            </p>

            <div className="space-y-6 mb-12">
              <div className="flex items-start gap-4">
                <div className="p-1 rounded-full bg-destructive/10 mt-1">
                  <XCircle className="w-5 h-5 text-destructive" />
                </div>
                <div>
                  <h4 className="font-bold text-foreground line-through opacity-70">傳統開發模式</h4>
                  <p className="text-muted-foreground text-sm mt-1">需學習多種語言、開發週期長達數月、外包成本動輒數十萬。</p>
                </div>
              </div>
              <div className="flex items-start gap-4">
                <div className="p-1 rounded-full bg-accent/20 mt-1">
                  <CheckCircle2 className="w-5 h-5 text-accent" />
                </div>
                <div>
                  <h4 className="font-bold text-foreground text-lg">AI Vibe Code 模式</h4>
                  <p className="text-muted-foreground mt-1">自然語言即代碼，數小時即可上線，AI 自動化重構與維護，成本極低。</p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-6">
              <div className="p-6 rounded-2xl bg-card border border-border">
                <div className="text-4xl font-black text-primary mb-2">
                  <AnimatedCounter from={0} to={90} suffix="%" />
                </div>
                <p className="text-sm font-medium text-muted-foreground">節省開發時間</p>
              </div>
              <div className="p-6 rounded-2xl bg-card border border-border">
                <div className="text-4xl font-black text-accent mb-2">
                  <AnimatedCounter from={0} to={500} suffix="+" />
                </div>
                <p className="text-sm font-medium text-muted-foreground">成功建站學員</p>
              </div>
            </div>
          </motion.div>

          {/* Right Side: Image */}
          <motion.div 
            initial={{ opacity: 0, scale: 0.9 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true, margin: "-100px" }}
            transition={{ duration: 0.6 }}
            className="relative"
          >
            <div className="absolute inset-0 bg-gradient-to-tr from-primary/30 to-accent/30 rounded-3xl blur-3xl opacity-50" />
            <img 
              src={`${import.meta.env.BASE_URL}images/ai-concept.png`}
              alt="AI Concept"
              className="relative z-10 w-full h-auto rounded-3xl border border-white/10 shadow-2xl"
            />
            
            {/* Floating Element */}
            <motion.div 
              animate={{ y: [0, -15, 0] }}
              transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
              className="absolute -bottom-6 -left-6 z-20 bg-card/90 backdrop-blur-xl border border-border p-4 rounded-xl shadow-xl flex items-center gap-4"
            >
              <div className="w-12 h-12 rounded-full bg-accent/20 flex items-center justify-center">
                <Sparkles className="w-6 h-6 text-accent" />
              </div>
              <div>
                <p className="text-sm font-bold text-foreground">部署成功</p>
                <p className="text-xs text-muted-foreground">剛剛由 AI 完成</p>
              </div>
            </motion.div>
          </motion.div>

        </div>
      </div>
    </section>
  );
}
