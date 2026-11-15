import React from "react";
import { Link } from "wouter";
import { motion } from "framer-motion";
import { useGetMe } from "@workspace/api-client-react";
import { Coins, Users, Sparkles, Loader2, Search } from "lucide-react";

interface SharedTool {
  id: number;
  name: string;
  description: string;
  pricePerUse: number;
  usageCount: number;
  creatorName: string | null;
  createdAt: string;
}

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.08 },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0, transition: { type: "spring" as const, stiffness: 300, damping: 24 } },
};

export default function SharedToolsPool() {
  const { data: user } = useGetMe();
  const [tools, setTools] = React.useState<SharedTool[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [search, setSearch] = React.useState("");

  React.useEffect(() => {
    (async () => {
      try {
        const res = await fetch("/api/shared-tools/pool", { credentials: "include" });
        if (res.ok) setTools(await res.json());
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const filtered = tools.filter(
    (t) =>
      t.name.toLowerCase().includes(search.toLowerCase()) ||
      t.description.toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <div>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl sm:text-3xl font-display font-bold text-foreground flex items-center gap-3">
            <Sparkles className="w-8 h-8 text-primary" />
            AI 助手共享池
          </h1>
          <p className="text-muted-foreground mt-1">
            瀏覽和使用其他學員建立的 AI 助手
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Link href="/shared-tools/my">
            <span className="px-4 py-2.5 rounded-xl bg-primary/10 text-primary font-medium hover:bg-primary/20 transition-colors cursor-pointer text-sm">
              我的助手
            </span>
          </Link>
          <div className="flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-50 border border-amber-200">
            <Coins className="w-5 h-5 text-amber-600" />
            <span className="font-bold text-amber-700">
              {user?.credits ?? 0} 點積分
            </span>
          </div>
        </div>
      </div>

      <div className="mb-6">
        <div className="relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="搜尋助手名稱或描述..."
            className="w-full pl-12 pr-4 py-3 rounded-xl border border-border bg-white text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
          />
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-20">
          <Sparkles className="w-12 h-12 text-muted-foreground/40 mx-auto mb-3" />
          <p className="text-muted-foreground">
            {search ? "找不到符合的助手" : "目前還沒有共享助手，成為第一個建立者吧！"}
          </p>
          {!search && (
            <Link href="/shared-tools/my">
              <span className="inline-block mt-4 px-5 py-2.5 bg-primary text-white rounded-xl font-medium hover:bg-primary/90 transition-colors cursor-pointer">
                建立我的助手
              </span>
            </Link>
          )}
        </div>
      ) : (
        <motion.div
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
          variants={containerVariants}
          initial="hidden"
          animate="visible"
        >
          {filtered.map((tool) => (
            <motion.div key={tool.id} variants={itemVariants}>
              <Link href={`/shared-tools/use/${tool.id}`}>
                <div className="group relative bg-white rounded-2xl border border-border/60 p-6 hover:shadow-lg hover:shadow-black/5 hover:-translate-y-1 transition-all duration-300 cursor-pointer h-full flex flex-col">
                  <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-violet-500 to-purple-600 flex items-center justify-center mb-4 shadow-lg group-hover:scale-110 transition-transform duration-300">
                    <Sparkles className="w-6 h-6 text-white" />
                  </div>
                  <h3 className="text-lg font-bold text-foreground mb-2">
                    {tool.name}
                  </h3>
                  <p className="text-sm text-muted-foreground mb-4 leading-relaxed flex-1">
                    {tool.description}
                  </p>
                  <div className="flex items-center justify-between mt-auto pt-4 border-t border-border/40">
                    <div className="flex items-center gap-2">
                      <Coins className="w-4 h-4 text-amber-500" />
                      <span className="text-sm font-bold text-amber-600">{tool.pricePerUse} 點/次</span>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <Users className="w-3.5 h-3.5" />
                      <span>{tool.usageCount} 次使用</span>
                    </div>
                  </div>
                  {tool.creatorName && (
                    <div className="mt-2 text-xs text-muted-foreground">
                      建立者：{tool.creatorName}
                    </div>
                  )}
                </div>
              </Link>
            </motion.div>
          ))}
        </motion.div>
      )}
    </div>
  );
}
