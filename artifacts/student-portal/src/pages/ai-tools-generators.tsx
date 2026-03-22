import React from "react";
import { Link } from "wouter";
import { motion } from "framer-motion";
import { ArrowRight, Wand2, Loader2 } from "lucide-react";
import { AI_TOOLS } from "@/lib/ai-tools-config";

interface CustomToolItem {
  id: string;
  name: string;
  description: string;
  lessonNumber: number | null;
  isCustom: boolean;
}

const containerVariants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.06 },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  show: {
    opacity: 1,
    y: 0,
    transition: { type: "spring" as const, stiffness: 300, damping: 24 },
  },
};

export default function AiTools() {
  const [customTools, setCustomTools] = React.useState<CustomToolItem[]>([]);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    (async () => {
      try {
        const res = await fetch(`${import.meta.env.BASE_URL}api/ai-tools/available`, { credentials: "include" });
        if (res.ok) {
          const data: CustomToolItem[] = await res.json();
          setCustomTools(data.filter((t) => t.isCustom));
        }
      } catch {
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  return (
    <div className="space-y-8">
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="glass-panel p-8 sm:p-10 rounded-[2rem] relative overflow-hidden"
      >
        <div className="absolute top-0 right-0 w-64 h-64 bg-gradient-to-bl from-secondary/20 to-primary/20 rounded-full blur-3xl -mr-10 -mt-10 pointer-events-none" />
        <div className="relative z-10">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-primary to-secondary flex items-center justify-center shadow-lg shadow-primary/30">
              <Wand2 className="w-6 h-6 text-white" />
            </div>
            <h1 className="text-3xl sm:text-4xl font-display font-bold text-foreground">
              AI 工具區
            </h1>
          </div>
          <p className="text-lg text-muted-foreground max-w-2xl">
            AI 生成工具，對應每堂課程，幫你快速產出定位、變現方向、收入模型等具體成果。
          </p>
        </div>
      </motion.div>

      <motion.div
        variants={containerVariants}
        initial="hidden"
        animate="show"
        className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5"
      >
        {AI_TOOLS.map((tool) => (
          <motion.div key={tool.id} variants={itemVariants}>
            <Link href={`/tools/${tool.id}`}>
              <div className="group h-full bg-card rounded-2xl p-6 shadow-lg shadow-black/[0.03] border border-border/50 transition-all duration-300 hover:shadow-xl hover:border-primary/20 hover:-translate-y-1 cursor-pointer flex flex-col">
                <div className="flex items-start justify-between mb-4">
                  <span className="text-3xl">{tool.icon}</span>
                  <span className="px-2.5 py-1 bg-primary/10 text-primary text-xs font-bold rounded-lg">
                    第 {tool.lessonNumber} 堂
                  </span>
                </div>

                <h3 className="text-lg font-bold font-display text-foreground mb-2">
                  {tool.name}
                </h3>
                <p className="text-sm text-muted-foreground flex-1 leading-relaxed">
                  {tool.description}
                </p>

                <div className="mt-5 pt-4 border-t border-border/50">
                  <span className="text-primary font-bold text-sm flex items-center group/btn">
                    開始使用
                    <ArrowRight className="w-4 h-4 ml-1 transform group-hover:translate-x-1 transition-transform" />
                  </span>
                </div>
              </div>
            </Link>
          </motion.div>
        ))}

        {loading && (
          <motion.div variants={itemVariants} className="flex items-center justify-center p-8">
            <Loader2 className="w-6 h-6 animate-spin text-primary" />
          </motion.div>
        )}

        {customTools.map((tool) => (
          <motion.div key={tool.id} variants={itemVariants}>
            <Link href={`/tools/${tool.id}`}>
              <div className="group h-full bg-card rounded-2xl p-6 shadow-lg shadow-black/[0.03] border border-border/50 transition-all duration-300 hover:shadow-xl hover:border-secondary/20 hover:-translate-y-1 cursor-pointer flex flex-col">
                <div className="flex items-start justify-between mb-4">
                  <span className="text-3xl">🤖</span>
                  {tool.lessonNumber ? (
                    <span className="px-2.5 py-1 bg-secondary/10 text-secondary text-xs font-bold rounded-lg">
                      第 {tool.lessonNumber} 堂
                    </span>
                  ) : (
                    <span className="px-2.5 py-1 bg-secondary/10 text-secondary text-xs font-bold rounded-lg">
                      自訂工具
                    </span>
                  )}
                </div>

                <h3 className="text-lg font-bold font-display text-foreground mb-2">
                  {tool.name}
                </h3>
                <p className="text-sm text-muted-foreground flex-1 leading-relaxed">
                  {tool.description}
                </p>

                <div className="mt-5 pt-4 border-t border-border/50">
                  <span className="text-secondary font-bold text-sm flex items-center group/btn">
                    開始使用
                    <ArrowRight className="w-4 h-4 ml-1 transform group-hover:translate-x-1 transition-transform" />
                  </span>
                </div>
              </div>
            </Link>
          </motion.div>
        ))}
      </motion.div>
    </div>
  );
}
