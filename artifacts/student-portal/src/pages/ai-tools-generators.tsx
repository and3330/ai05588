import React from "react";
import { Link } from "wouter";
import { motion } from "framer-motion";
import { ArrowRight, Wand2, Loader2, Lock, Image as ImageIcon } from "lucide-react";

interface ToolItem {
  id: string;
  name: string;
  description: string;
  lessonNumber: number | null;
  category?: string | null;
  imageInput?: "none" | "single" | "multiple";
  requiredCourseSlug?: string | null;
  isCustom: boolean;
}

const DEFAULT_CATEGORY = "課程工具";

const TOOL_ICONS: Record<number, string> = {
  0: "📐",
  1: "🎯",
  2: "📋",
  3: "✨",
  4: "🏗️",
  5: "✍️",
  6: "🔥",
  7: "🤖",
  8: "🚀",
  9: "💎",
  10: "🎨",
  11: "⚙️",
  12: "🌟",
};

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
  const [tools, setTools] = React.useState<ToolItem[]>([]);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    (async () => {
      try {
        const res = await fetch(`/api/ai-tools/available`, { credentials: "include" });
        if (res.ok) {
          const data: ToolItem[] = await res.json();
          setTools(data);
        }
      } catch {
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const builtInTools = tools.filter((t) => !t.isCustom && !t.requiredCourseSlug);
  const customTools = tools.filter((t) => t.isCustom);

  const groupedBuiltIn = React.useMemo(() => {
    const map = new Map<string, ToolItem[]>();
    for (const t of builtInTools) {
      const key = t.category || DEFAULT_CATEGORY;
      const arr = map.get(key);
      if (arr) arr.push(t);
      else map.set(key, [t]);
    }
    return Array.from(map.entries());
  }, [builtInTools]);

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
            <h1 className="text-2xl sm:text-3xl font-display font-bold text-foreground">
              AI 工具區
            </h1>
          </div>
          <p className="text-lg text-muted-foreground max-w-2xl">
            AI 生成工具，對應每堂課程，幫你快速產出定位、變現方向、收入模型等具體成果。
          </p>
        </div>
      </motion.div>

      {loading ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      ) : tools.length === 0 ? (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center py-16"
        >
          <div className="w-16 h-16 rounded-2xl bg-muted flex items-center justify-center mx-auto mb-4">
            <Lock className="w-8 h-8 text-muted-foreground" />
          </div>
          <h3 className="text-lg font-bold text-foreground mb-2">尚未解鎖任何工具</h3>
          <p className="text-muted-foreground">完成課程後，對應的 AI 工具就會在這裡出現。</p>
        </motion.div>
      ) : (
        <div className="space-y-10">
          {groupedBuiltIn.map(([category, categoryTools]) => (
            <div key={category}>
              <h2 className="text-xl font-display font-bold text-foreground mb-4 flex items-center gap-2">
                <span className="w-1.5 h-6 rounded-full bg-gradient-to-b from-primary to-secondary" />
                {category}
                <span className="text-sm font-medium text-muted-foreground">（{categoryTools.length}）</span>
              </h2>
              <motion.div
                variants={containerVariants}
                initial="hidden"
                animate="show"
                className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5"
              >
                {categoryTools.map((tool) => (
                  <motion.div key={tool.id} variants={itemVariants}>
                    <Link href={`/tools/${tool.id}`}>
                      <div className="group h-full bg-card rounded-2xl p-6 shadow-lg shadow-black/[0.03] border border-border/50 transition-all duration-300 hover:shadow-xl hover:border-primary/20 hover:-translate-y-1 cursor-pointer flex flex-col">
                        <div className="flex items-start justify-between mb-4">
                          <span className="text-3xl">
                            {TOOL_ICONS[tool.lessonNumber ?? 0] || "🤖"}
                          </span>
                          <div className="flex items-center gap-1.5">
                            {tool.imageInput && tool.imageInput !== "none" && (
                              <span className="px-2 py-1 bg-violet-500/10 text-violet-600 text-xs font-bold rounded-lg flex items-center gap-1">
                                <ImageIcon className="w-3 h-3" />
                                圖片
                              </span>
                            )}
                            {tool.lessonNumber != null && tool.lessonNumber > 0 && (
                              <span className="px-2.5 py-1 bg-primary/10 text-primary text-xs font-bold rounded-lg">
                                第 {tool.lessonNumber} 堂
                              </span>
                            )}
                            {(tool.lessonNumber === 0 || tool.lessonNumber === null) && (
                              <span className="px-2.5 py-1 bg-teal-500/10 text-teal-600 text-xs font-bold rounded-lg">
                                通用工具
                              </span>
                            )}
                          </div>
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
              </motion.div>
            </div>
          ))}

          {customTools.length > 0 && (
            <div>
              <h2 className="text-xl font-display font-bold text-foreground mb-4 flex items-center gap-2">
                <span className="w-1.5 h-6 rounded-full bg-gradient-to-b from-secondary to-primary" />
                自訂工具
                <span className="text-sm font-medium text-muted-foreground">（{customTools.length}）</span>
              </h2>
              <motion.div
                variants={containerVariants}
                initial="hidden"
                animate="show"
                className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5"
              >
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
          )}
        </div>
      )}
    </div>
  );
}
