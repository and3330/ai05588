import { Link } from "wouter";
import { motion } from "framer-motion";
import { useGetGenerations } from "@workspace/api-client-react";
import {
  ArrowLeft,
  ImageIcon,
  Video,
  Download,
  CheckCircle2,
  Clock,
  AlertCircle,
  Loader2,
} from "lucide-react";

const toolTypeLabels: Record<string, string> = {
  "text-to-image": "文字生圖",
  "text-to-multi-image": "文字生多圖",
  "ref-image-to-image": "參考圖像生圖",
  "image-expand-multi": "圖像擴展多圖",
  "multi-image-fusion": "多圖融合",
  "text-image-to-video": "文字/圖片生影片",
};

const statusConfig: Record<string, { label: string; icon: typeof CheckCircle2; className: string }> = {
  completed: { label: "完成", icon: CheckCircle2, className: "text-green-600 bg-green-50" },
  processing: { label: "生成中", icon: Clock, className: "text-blue-600 bg-blue-50" },
  pending: { label: "等待中", icon: Clock, className: "text-amber-600 bg-amber-50" },
  failed: { label: "失敗", icon: AlertCircle, className: "text-red-600 bg-red-50" },
};

export default function GenerationHistory() {
  const { data: generations, isLoading } = useGetGenerations();

  return (
    <div>
      <div className="flex items-center gap-4 mb-8">
        <Link href="/ai-tools">
          <span className="p-2 rounded-xl hover:bg-muted transition-colors cursor-pointer">
            <ArrowLeft className="w-5 h-5 text-muted-foreground" />
          </span>
        </Link>
        <div>
          <h1 className="text-2xl sm:text-3xl font-display font-bold text-foreground">
            生成歷史記錄
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            查看您過去的 AI 創作記錄
          </p>
        </div>
      </div>

      {isLoading && (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-8 h-8 text-primary animate-spin" />
        </div>
      )}

      {!isLoading && (!generations || generations.length === 0) && (
        <div className="text-center py-20 rounded-2xl border-2 border-dashed border-border/60 bg-muted/20">
          <ImageIcon className="w-16 h-16 text-muted-foreground/30 mx-auto mb-4" />
          <p className="text-muted-foreground">尚無生成記錄</p>
          <Link href="/ai-tools">
            <span className="text-primary text-sm mt-2 inline-block cursor-pointer">
              前往 AI 創作工具 →
            </span>
          </Link>
        </div>
      )}

      {generations && generations.length > 0 && (
        <div className="space-y-4">
          {generations.map((gen, index) => {
            const status = statusConfig[gen.status] ?? statusConfig.pending;
            const StatusIcon = status.icon;
            const isVideo = gen.toolType === "text-image-to-video";

            return (
              <motion.div
                key={gen.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.05 }}
                className="bg-white rounded-2xl border border-border/60 p-5 hover:shadow-md transition-shadow"
              >
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-3">
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${isVideo ? "bg-rose-100" : "bg-blue-100"}`}>
                      {isVideo ? (
                        <Video className="w-4 h-4 text-rose-600" />
                      ) : (
                        <ImageIcon className="w-4 h-4 text-blue-600" />
                      )}
                    </div>
                    <div>
                      <h3 className="font-semibold text-foreground text-sm">
                        {toolTypeLabels[gen.toolType] ?? gen.toolType}
                      </h3>
                      <p className="text-xs text-muted-foreground">
                        {new Date(gen.createdAt).toLocaleString("zh-TW")}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium text-amber-700 bg-amber-50 px-2 py-1 rounded-lg">
                      -{gen.creditsUsed} 點
                    </span>
                    <span className={`flex items-center gap-1 text-xs font-medium px-2 py-1 rounded-lg ${status.className}`}>
                      <StatusIcon className="w-3 h-3" />
                      {status.label}
                    </span>
                  </div>
                </div>

                <p className="text-sm text-muted-foreground mb-3 line-clamp-2">
                  {gen.prompt}
                </p>

                {gen.status === "completed" && gen.resultUrls && gen.resultUrls.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {gen.resultUrls.map((url, i) => (
                      <div key={i} className="relative group">
                        {isVideo ? (
                          <video
                            src={url}
                            controls
                            className="w-40 h-24 rounded-lg object-cover border border-border"
                          />
                        ) : (
                          <img
                            src={url}
                            alt={`結果 ${i + 1}`}
                            className="w-20 h-20 rounded-lg object-cover border border-border"
                          />
                        )}
                        <a
                          href={url}
                          download
                          target="_blank"
                          rel="noopener noreferrer"
                          className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 rounded-lg flex items-center justify-center transition-opacity"
                        >
                          <Download className="w-5 h-5 text-white" />
                        </a>
                      </div>
                    ))}
                  </div>
                )}
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
}
