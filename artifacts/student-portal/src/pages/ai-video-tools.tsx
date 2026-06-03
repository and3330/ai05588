import React from "react";
import { Link } from "wouter";
import { motion } from "framer-motion";
import { ArrowRight, Clapperboard, Loader2, Lock, Image as ImageIcon } from "lucide-react";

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

const VIDEO_COURSE_SLUG = "ai-video";

const CATEGORY_ICONS: Record<string, string> = {
  "角色 / 劇本 / 世界觀": "🎭",
  "圖像提示詞": "🖼️",
  "影片提示詞": "🎬",
  "聲音 / 音樂 / 歌詞": "🎵",
  "造型 / 妝容 / 設計": "💄",
  "文字 / 社群內容": "✍️",
};

const DEFAULT_CATEGORY = "影音工具";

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

export default function AiVideoTools() {
  const [tools, setTools] = React.useState<ToolItem[]>([]);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    (async () => {
      try {
        const res = await fetch(`/api/ai-tools/available`, { credentials: "include" });
        if (res.ok) {
          const data: ToolItem[] = await res.json();
          setTools(data.filter((t) => t.requiredCourseSlug === VIDEO_COURSE_SLUG));
        }
      } catch {
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const grouped = React.useMemo(() => {
    const map = new Map<string, ToolItem[]>();
    for (const t of tools) {
      const key = t.category || DEFAULT_CATEGORY;
      const arr = map.get(key);
      if (arr) arr.push(t);
      else map.set(key, [t]);
    }
    return Array.from(map.entries());
  }, [tools]);

  return (
    <div className="space-y-8">
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="glass-panel p-8 sm:p-10 rounded-[2rem] relative overflow-hidden"
      >
        <div className="absolute top-0 right-0 w-64 h-64 bg-gradient-to-bl from-rose-500/20 to-orange-500/20 rounded-full blur-3xl -mr-10 -mt-10 pointer-events-none" />
        <div className="relative z-10">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-rose-500 to-orange-500 flex items-center justify-center shadow-lg shadow-rose-500/30">
              <Clapperboard className="w-6 h-6 text-white" />
            </div>
            <h1 className="text-3xl sm:text-4xl font-display font-bold text-foreground">
              AI 影音實戰工具
            </h1>
          </div>
          <p className="text-lg text-muted-foreground max-w-2xl">
            專屬「AI 影音實戰」課程的提示詞生成工具，涵蓋角色劇本、圖像、影片、聲音、造型與社群文案，幫你快速產出可直接使用的創作素材。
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
          <h3 className="text-lg font-bold text-foreground mb-2">尚未解鎖影音工具</h3>
          <p className="text-muted-foreground">報名「AI 影音實戰」課程後，這裡就會出現專屬的 AI 創作工具。</p>
        </motion.div>
      ) : (
        <div className="space-y-10">
          {grouped.map(([category, categoryTools]) => (
            <div key={category}>
              <h2 className="text-xl font-display font-bold text-foreground mb-4 flex items-center gap-2">
                <span className="text-2xl">{CATEGORY_ICONS[category] || "🎬"}</span>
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
                      <div className="group h-full bg-card rounded-2xl p-6 shadow-lg shadow-black/[0.03] border border-border/50 transition-all duration-300 hover:shadow-xl hover:border-rose-500/20 hover:-translate-y-1 cursor-pointer flex flex-col">
                        <div className="flex items-start justify-between mb-4">
                          <span className="text-3xl">{CATEGORY_ICONS[category] || "🎬"}</span>
                          <div className="flex items-center gap-1.5">
                            {tool.imageInput && tool.imageInput !== "none" && (
                              <span className="px-2 py-1 bg-violet-500/10 text-violet-600 text-xs font-bold rounded-lg flex items-center gap-1">
                                <ImageIcon className="w-3 h-3" />
                                圖片
                              </span>
                            )}
                            <span className="px-2.5 py-1 bg-rose-500/10 text-rose-600 text-xs font-bold rounded-lg">
                              影音課程
                            </span>
                          </div>
                        </div>

                        <h3 className="text-lg font-bold font-display text-foreground mb-2">
                          {tool.name}
                        </h3>
                        <p className="text-sm text-muted-foreground flex-1 leading-relaxed">
                          {tool.description}
                        </p>

                        <div className="mt-5 pt-4 border-t border-border/50">
                          <span className="text-rose-600 font-bold text-sm flex items-center group/btn">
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
        </div>
      )}
    </div>
  );
}
