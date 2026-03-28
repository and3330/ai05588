import React from "react";
import { motion } from "framer-motion";
import {
  FileDown,
  Loader2,
  Coins,
  ExternalLink,
  FileText,
  Layout,
  Link2,
  Download,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";
import { useGetMe, getGetMeQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { BeautifulButton } from "@/components/ui/beautiful-button";

interface Resource {
  id: number;
  title: string;
  description: string | null;
  category: string;
  fileUrl: string | null;
  fileName: string | null;
  fileSize: number | null;
  externalUrl: string | null;
  creditCost: number;
  downloadCount: number;
  createdAt: string;
}

const containerVariants = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.08 } },
};

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  show: { opacity: 1, y: 0, transition: { type: "spring" as const, stiffness: 300, damping: 24 } },
};

const categoryIcons: Record<string, React.ElementType> = {
  template: Layout,
  file: FileText,
  link: Link2,
};

const categoryLabels: Record<string, string> = {
  template: "模板",
  file: "檔案",
  link: "連結",
};

function formatFileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function ResourceDownloads() {
  const { data: user } = useGetMe();
  const queryClient = useQueryClient();
  const [resources, setResources] = React.useState<Resource[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [downloading, setDownloading] = React.useState<number | null>(null);
  const [toast, setToast] = React.useState<{ type: "success" | "error"; message: string } | null>(null);

  React.useEffect(() => {
    fetch("/api/resources", { credentials: "include" })
      .then((r) => r.json())
      .then((data) => setResources(data))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  React.useEffect(() => {
    if (toast) {
      const t = setTimeout(() => setToast(null), 3000);
      return () => clearTimeout(t);
    }
  }, [toast]);

  const handleDownload = async (resource: Resource) => {
    if (resource.creditCost > 0 && user && user.credits < resource.creditCost) {
      setToast({ type: "error", message: `積分不足，需要 ${resource.creditCost} 積分` });
      return;
    }

    setDownloading(resource.id);
    try {
      const res = await fetch(`/api/resources/${resource.id}/download`, {
        method: "POST",
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) {
        setToast({ type: "error", message: data.message || "下載失敗" });
        return;
      }

      if (data.creditDeducted > 0) {
        queryClient.invalidateQueries({ queryKey: getGetMeQueryKey() });
      }

      if (data.downloadUrl) {
        if (resource.category === "link") {
          window.open(data.downloadUrl, "_blank");
        } else {
          const baseUrl = import.meta.env.VITE_API_BASE_URL || "";
          const fullUrl = data.downloadUrl.startsWith("http")
            ? data.downloadUrl
            : `${baseUrl}/api/storage${data.downloadUrl}`;
          window.open(fullUrl, "_blank");
        }
      }

      setResources((prev) =>
        prev.map((r) => (r.id === resource.id ? { ...r, downloadCount: r.downloadCount + 1 } : r)),
      );

      setToast({
        type: "success",
        message: data.creditDeducted > 0
          ? `下載成功，已扣除 ${data.creditDeducted} 積分`
          : "下載成功",
      });
    } catch {
      setToast({ type: "error", message: "下載失敗，請稍後再試" });
    } finally {
      setDownloading(null);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-32">
        <Loader2 className="w-10 h-10 text-primary animate-spin" />
      </div>
    );
  }

  return (
    <motion.div variants={containerVariants} initial="hidden" animate="show" className="space-y-8">
      {toast && (
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          className={`fixed top-6 right-6 z-50 flex items-center gap-2 px-5 py-3 rounded-xl shadow-lg text-sm font-medium ${
            toast.type === "success" ? "bg-green-50 text-green-700 border border-green-200" : "bg-red-50 text-red-700 border border-red-200"
          }`}
        >
          {toast.type === "success" ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
          {toast.message}
        </motion.div>
      )}

      <motion.div variants={itemVariants}>
        <h1 className="text-3xl font-display font-bold text-foreground">資源下載區</h1>
        <p className="text-muted-foreground mt-2 text-lg">模板、檔案和工具，幫你快速上手</p>
        {user && (
          <div className="inline-flex items-center gap-1.5 mt-3 px-3 py-1.5 bg-primary/5 rounded-full text-sm text-primary font-medium">
            <Coins className="w-4 h-4" />
            目前積分：{user.credits}
          </div>
        )}
      </motion.div>

      {resources.length === 0 ? (
        <motion.div variants={itemVariants} className="text-center py-16">
          <FileDown className="w-12 h-12 text-muted-foreground/40 mx-auto mb-4" />
          <p className="text-muted-foreground">目前還沒有可下載的資源</p>
        </motion.div>
      ) : (
        <div className="grid gap-4">
          {resources.map((r) => {
            const Icon = categoryIcons[r.category] || FileText;
            const isDownloading = downloading === r.id;
            const cantAfford = r.creditCost > 0 && user && user.credits < r.creditCost;

            return (
              <motion.div
                key={r.id}
                variants={itemVariants}
                className="bg-white rounded-2xl p-6 border border-border hover:shadow-md transition-shadow"
              >
                <div className="flex flex-col sm:flex-row gap-4">
                  <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
                    <Icon className="w-6 h-6 text-primary" />
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-3 flex-wrap">
                      <div>
                        <h3 className="text-lg font-display font-bold text-foreground">{r.title}</h3>
                        {r.description && (
                          <p className="text-sm text-muted-foreground mt-1 leading-relaxed">{r.description}</p>
                        )}
                      </div>
                      <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-muted text-xs font-medium text-muted-foreground shrink-0">
                        {categoryLabels[r.category] || r.category}
                      </span>
                    </div>

                    <div className="flex items-center gap-4 mt-3 flex-wrap">
                      {r.fileName && r.fileSize && (
                        <span className="text-xs text-muted-foreground">
                          {r.fileName} ({formatFileSize(r.fileSize)})
                        </span>
                      )}
                      <span className="text-xs text-muted-foreground">
                        {r.downloadCount} 次下載
                      </span>
                      {r.creditCost > 0 ? (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-600">
                          <Coins className="w-3.5 h-3.5" />
                          需要 {r.creditCost} 積分
                        </span>
                      ) : (
                        <span className="text-xs font-medium text-green-600">免費</span>
                      )}
                    </div>

                    <div className="mt-4">
                      <BeautifulButton
                        variant={cantAfford ? "outline" : "primary"}
                        size="sm"
                        className="gap-2"
                        disabled={isDownloading || !!cantAfford}
                        onClick={() => handleDownload(r)}
                      >
                        {isDownloading ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : r.category === "link" ? (
                          <ExternalLink className="w-4 h-4" />
                        ) : (
                          <Download className="w-4 h-4" />
                        )}
                        {isDownloading
                          ? "處理中..."
                          : cantAfford
                          ? "積分不足"
                          : r.category === "link"
                          ? "前往取得"
                          : "下載"}
                      </BeautifulButton>
                    </div>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}
    </motion.div>
  );
}
