import { useRef } from "react";
import { motion, useReducedMotion, useScroll } from "framer-motion";
import { BookOpen, MonitorPlay, Bot, Trophy, Headphones } from "lucide-react";

const topics = [
  {
    icon: BookOpen,
    title: "先搞懂 AI 的創業邏輯",
    desc: "從需求、產品到商業模式，先釐清要解決什麼問題，再開始打造自己的 AI 事業。"
  },
  {
    icon: MonitorPlay,
    title: "用 50 分鐘打造賺錢系統",
    desc: "現場示範從無到有，不寫一行程式，打造包含會員系統、自動收款的完整商業平台。"
  },
  {
    icon: Bot,
    title: "讓 AI 更加自動化",
    desc: "把表單、通知、客服與收款流程串起來，讓重複工作交給系統，逐步減少手動操作。"
  },
  {
    icon: Headphones,
    title: "解放雙手，讓 AI 去控制 AI",
    desc: "讓不同 AI 工具分工協作，建立任務交接與檢查流程，從單一工具進階到完整工作流程。"
  },
  {
    icon: Trophy,
    title: "每月真實變現案例解析直播",
    desc: "每月透過直播拆解真實案例，從實作過程、遇到的問題到變現方式，一起找出可以運用在自己事業上的做法。"
  }
];

export function CoursePreviewSection() {
  const timelineRef = useRef<HTMLOListElement>(null);
  const reducedMotion = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: timelineRef,
    offset: ["start 80%", "end 65%"],
  });
  return (
    <section id="preview" className="py-24 bg-background relative">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div 
          initial={false}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-100px" }}
          className="text-center mb-16"
        >
          <h2 className="text-3xl md:text-5xl font-bold text-foreground mb-6 leading-tight">課程帶著你從 0 到 1<br /><span className="text-primary">從小白到天才</span></h2>
          <div className="w-24 h-1.5 bg-gradient-to-r from-accent to-primary mx-auto rounded-full" />
          <p className="mt-6 text-lg text-muted-foreground max-w-2xl mx-auto">
            往下探索五個學習階段，一步一步把想法變成能實際運作的系統。
          </p>
        </motion.div>

        <ol ref={timelineRef} data-testid="course-timeline" className="relative max-w-3xl mx-auto flex list-none flex-col gap-7 sm:gap-10">
          <li aria-hidden="true" className="pointer-events-none absolute left-[19px] sm:left-[23px] top-5 bottom-5 w-0.5 bg-border">
            <motion.div data-testid="course-timeline-progress" className="h-full w-full origin-top bg-gradient-to-b from-primary to-accent" style={{ scaleY: reducedMotion ? 1 : scrollYProgress }} />
          </li>
          {topics.map((topic, index) => {
            const Icon = topic.icon;
            return (
              <motion.li
                key={topic.title}
                initial={reducedMotion ? false : { opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: reducedMotion ? 0 : 0.5 }}
                data-testid="course-timeline-step"
                className="relative flex items-start gap-3 sm:gap-5"
              >
                <div className="relative z-10 flex h-10 w-10 sm:h-12 sm:w-12 shrink-0 items-center justify-center rounded-full border-4 border-background bg-primary text-sm font-bold text-white">
                  {index}
                </div>
                <div className="min-w-0 flex-1 rounded-2xl border border-border bg-card p-4 sm:p-6 shadow-lg shadow-primary/5">
                  <Icon className="mb-3 h-6 w-6 text-primary" />
                  <div className="flex items-center gap-2 mb-2">
                    <h3 className="text-lg font-bold text-foreground leading-snug">
                      {topic.title}
                    </h3>
                  </div>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    {topic.desc}
                  </p>
                </div>
              </motion.li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
