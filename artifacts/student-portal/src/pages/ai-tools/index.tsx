import { Link } from "wouter";
import { motion } from "framer-motion";
import { useGetMe } from "@workspace/api-client-react";
import { useQuery } from "@tanstack/react-query";
import { ExternalLink } from "lucide-react";
import {
  ImageIcon,
  Images,
  Layers,
  Expand,
  Blend,
  Video,
  Coins,
  FileText,
} from "lucide-react";

const tools = [
  {
    id: "text-to-image",
    name: "文字生圖",
    description: "輸入文字描述，AI 生成一張精美的 2K 高畫質圖片",
    icon: ImageIcon,
    cost: "",
    perImage: true,
    color: "from-blue-500 to-cyan-500",
  },
  {
    id: "text-to-multi-image",
    name: "文字生多圖",
    description: "輸入文字描述，一次生成多張不同風格的圖片（最多 4 張）",
    icon: Images,
    cost: "",
    perImage: true,
    color: "from-purple-500 to-pink-500",
  },
  {
    id: "ref-image-to-image",
    name: "參考圖像生圖",
    description: "上傳一張參考圖片搭配文字描述，生成全新的創意圖片",
    icon: Layers,
    cost: "",
    perImage: true,
    color: "from-orange-500 to-red-500",
  },
  {
    id: "image-expand-multi",
    name: "圖像擴展多圖",
    description: "上傳參考圖片，AI 生成多張衍生變化圖片",
    icon: Expand,
    cost: "",
    perImage: true,
    color: "from-green-500 to-emerald-500",
  },
  {
    id: "multi-image-fusion",
    name: "多圖融合",
    description: "上傳多張參考圖片，AI 融合生成全新作品",
    icon: Blend,
    cost: "",
    perImage: true,
    color: "from-indigo-500 to-violet-500",
  },
  {
    id: "text-image-to-video",
    name: "文字/圖片生影片",
    description: "輸入文字描述或上傳圖片，AI 生成精彩影片",
    icon: Video,
    cost: "720p：8 點/秒",
    color: "from-rose-500 to-orange-500",
  },
  {
    id: "prd-generator",
    name: "PRD 網站開發工具",
    description: "輸入商業概念，AI 分析商業模式並產出完整網站 PRD 開發文件",
    icon: FileText,
    cost: "依 Token 用量計費",
    color: "from-teal-500 to-cyan-500",
  },
];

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

export default function AIToolsOverview() {
  const { data: user } = useGetMe();
  // The price comes from the server, which knows which image service is in use.
  const { data: imageConfig } = useQuery({
    queryKey: ["arkImageConfig"],
    staleTime: 5 * 60_000,
    queryFn: async (): Promise<{ creditsPerImage: number }> => {
      const res = await fetch("/api/ark/images/config", { credentials: "include" });
      if (!res.ok) throw new Error("config");
      return res.json();
    },
  });

  return (
    <div>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl sm:text-3xl font-display font-bold text-foreground">
            AI 創作工具
          </h1>
          <p className="text-muted-foreground mt-1">
            使用 AI 生成高品質圖片、影片和專業文件
          </p>
        </div>
        <div className="flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-50 border border-amber-200">
          <Coins className="w-5 h-5 text-amber-600" />
          <span className="font-bold text-amber-700">
            {user?.credits ?? 0} 點積分
          </span>
        </div>
      </div>

      <motion.div
        className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
        variants={containerVariants}
        initial="hidden"
        animate="visible"
      >
        {tools.map((tool) => (
          <motion.div key={tool.id} variants={itemVariants}>
            <Link href={`/ai-tools/${tool.id}`}>
              <div className="group relative bg-white rounded-2xl border border-border/60 p-6 hover:shadow-lg hover:shadow-black/5 hover:-translate-y-1 transition-all duration-300 cursor-pointer h-full">
                <div
                  className={`w-12 h-12 rounded-xl bg-gradient-to-br ${tool.color} flex items-center justify-center mb-4 shadow-lg group-hover:scale-110 transition-transform duration-300`}
                >
                  <tool.icon className="w-6 h-6 text-white" />
                </div>
                <h3 className="text-lg font-bold text-foreground mb-2">
                  {tool.name}
                </h3>
                <p className="text-sm text-muted-foreground mb-4 leading-relaxed">
                  {tool.description}
                </p>
                <div className="text-xs font-medium text-primary/80 bg-primary/5 rounded-lg px-3 py-1.5 inline-block">
                  {"perImage" in tool && tool.perImage ? (imageConfig ? `每張 ${imageConfig.creditsPerImage} 點積分` : "依張數計費") : tool.cost}
                </div>
              </div>
            </Link>
          </motion.div>
        ))}
      </motion.div>

      <a
        href="https://cmai-marker.com"
        target="_blank"
        rel="noopener noreferrer"
        className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-primary/20 bg-primary/5 p-5 transition-colors hover:border-primary/40 sm:p-6"
        data-testid="cmai-card"
      >
        <div className="min-w-0">
          <p className="font-bold text-foreground">想做整組寫真、漫劇短片？</p>
          <p className="mt-1 text-sm text-muted-foreground">
            AI 創意工坊有寫真工作室、漫劇工作室、角色庫和 6,000 多個服裝與姿勢素材。那是另一個網站，帳號和積分與這裡分開。
          </p>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-primary-foreground">
          前往 AI 創意工坊 <ExternalLink className="h-4 w-4" />
        </span>
      </a>

      <div className="mt-4">
        <Link href="/ai-tools/history">
          <div className="text-center py-4 px-6 rounded-xl border border-border/60 bg-white hover:bg-muted/50 transition-colors cursor-pointer">
            <span className="text-muted-foreground font-medium">
              查看生成歷史記錄 →
            </span>
          </div>
        </Link>
      </div>
    </div>
  );
}
