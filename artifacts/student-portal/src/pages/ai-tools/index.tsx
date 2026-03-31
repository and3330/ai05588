import { Link } from "wouter";
import { motion } from "framer-motion";
import { useGetMe } from "@workspace/api-client-react";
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
    cost: "每張 3 點積分",
    color: "from-blue-500 to-cyan-500",
  },
  {
    id: "text-to-multi-image",
    name: "文字生多圖",
    description: "輸入文字描述，一次生成多張不同風格的圖片（最多 4 張）",
    icon: Images,
    cost: "每張 3 點積分",
    color: "from-purple-500 to-pink-500",
  },
  {
    id: "ref-image-to-image",
    name: "參考圖像生圖",
    description: "上傳一張參考圖片搭配文字描述，生成全新的創意圖片",
    icon: Layers,
    cost: "每張 3 點積分",
    color: "from-orange-500 to-red-500",
  },
  {
    id: "image-expand-multi",
    name: "圖像擴展多圖",
    description: "上傳參考圖片，AI 生成多張衍生變化圖片",
    icon: Expand,
    cost: "每張 3 點積分",
    color: "from-green-500 to-emerald-500",
  },
  {
    id: "multi-image-fusion",
    name: "多圖融合",
    description: "上傳多張參考圖片，AI 融合生成全新作品",
    icon: Blend,
    cost: "每張 3 點積分",
    color: "from-indigo-500 to-violet-500",
  },
  {
    id: "text-image-to-video",
    name: "文字/圖片生影片",
    description: "輸入文字描述或上傳圖片，AI 生成精彩影片",
    icon: Video,
    cost: "720p: 3.4點/秒 · 1080p: 6.8點/秒",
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

  return (
    <div>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
        <div>
          <h1 className="text-3xl font-display font-bold text-foreground">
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
                  {tool.cost}
                </div>
              </div>
            </Link>
          </motion.div>
        ))}
      </motion.div>

      <div className="mt-8">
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
