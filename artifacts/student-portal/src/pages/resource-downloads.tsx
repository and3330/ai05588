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
  Gift,
  Filter,
  Copy,
  Check,
  Type,
} from "lucide-react";
import { useGetMe, getGetMeQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { BeautifulButton } from "@/components/ui/beautiful-button";
import { OptionalServiceNotice } from "@/components/ui/optional-service-notice";

type FilterType = "all" | "free" | "paid";

interface Resource {
  id: number;
  title: string;
  description: string | null;
  category: string;
  textContent: string | null;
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
  text: Type,
};

const categoryLabels: Record<string, string> = {
  template: "模板",
  file: "檔案",
  link: "連結",
  text: "文字",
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
  const [filter, setFilter] = React.useState<FilterType>("all");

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

      if (!data.downloadUrl) {
        setToast({ type: "error", message: "此資源尚未上傳檔案，請聯繫管理員" });
        return;
      }

      if (resource.category === "link") {
        window.open(data.downloadUrl, "_blank");
      } else {
        const baseUrl = import.meta.env.VITE_API_BASE_URL || "";
        const fullUrl = data.downloadUrl.startsWith("http")
          ? data.downloadUrl
          : `${baseUrl}/api/storage${data.downloadUrl}`;
        window.open(fullUrl, "_blank");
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
        <OptionalServiceNotice />
        {user && (
          <div className="inline-flex items-center gap-1.5 mt-3 px-3 py-1.5 bg-primary/5 rounded-full text-sm text-primary font-medium">
            <Coins className="w-4 h-4" />
            目前積分：{user.credits}
          </div>
        )}
      </motion.div>

      <motion.div variants={itemVariants} className="flex items-center gap-2 flex-wrap">
        {([
          { key: "all" as FilterType, label: "全部", count: resources.length },
          { key: "free" as FilterType, label: "免費", count: resources.filter((r) => r.creditCost === 0).length },
          { key: "paid" as FilterType, label: "付費", count: resources.filter((r) => r.creditCost > 0).length },
        ]).map((f) => (
          <button
            key={f.key}
            onClick={() => setFilter(f.key)}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-medium transition-all ${
              filter === f.key
                ? "bg-primary text-white shadow-sm"
                : "bg-muted/60 text-muted-foreground hover:bg-muted"
            }`}
          >
            {f.key === "free" && <Gift className="w-3.5 h-3.5" />}
            {f.key === "paid" && <Coins className="w-3.5 h-3.5" />}
            {f.key === "all" && <Filter className="w-3.5 h-3.5" />}
            {f.label}
            <span className={`text-xs px-1.5 py-0.5 rounded-full ${
              filter === f.key ? "bg-white/20" : "bg-background"
            }`}>
              {f.count}
            </span>
          </button>
        ))}
      </motion.div>

      {resources.length === 0 ? (
        <motion.div variants={itemVariants} className="text-center py-16">
          <FileDown className="w-12 h-12 text-muted-foreground/40 mx-auto mb-4" />
          <p className="text-muted-foreground">目前還沒有可下載的資源</p>
        </motion.div>
      ) : (
        <>
          {(filter === "all" || filter === "free") && (
            <ResourceSection
              title="免費資源"
              subtitle="免費提供，直接下載使用"
              icon={<Gift className="w-5 h-5 text-green-600" />}
              badgeClass="bg-green-50 text-green-700 border-green-200"
              resources={resources.filter((r) => r.creditCost === 0)}
              downloading={downloading}
              user={user}
              onDownload={handleDownload}
            />
          )}
          {(filter === "all" || filter === "paid") && (
            <ResourceSection
              title="積分資源"
              subtitle="使用積分兌換進階資源"
              icon={<Coins className="w-5 h-5 text-amber-600" />}
              badgeClass="bg-amber-50 text-amber-700 border-amber-200"
              resources={resources.filter((r) => r.creditCost > 0)}
              downloading={downloading}
              user={user}
              onDownload={handleDownload}
            />
          )}
          {((filter === "free" && resources.filter((r) => r.creditCost === 0).length === 0) ||
            (filter === "paid" && resources.filter((r) => r.creditCost > 0).length === 0)) && (
            <motion.div variants={itemVariants} className="text-center py-16">
              <FileDown className="w-12 h-12 text-muted-foreground/40 mx-auto mb-4" />
              <p className="text-muted-foreground">
                {filter === "free" ? "目前沒有免費資源" : "目前沒有付費資源"}
              </p>
            </motion.div>
          )}
        </>
      )}
    </motion.div>
  );
}

function ResourceSection({
  title,
  subtitle,
  icon,
  badgeClass,
  resources,
  downloading,
  user,
  onDownload,
}: {
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  badgeClass: string;
  resources: Resource[];
  downloading: number | null;
  user: any;
  onDownload: (r: Resource) => void;
}) {
  if (resources.length === 0) return null;

  return (
    <motion.div variants={itemVariants} className="space-y-4">
      <div className="flex items-center gap-3">
        <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full border text-sm font-semibold ${badgeClass}`}>
          {icon}
          {title}
        </div>
        <span className="text-sm text-muted-foreground">{subtitle}</span>
      </div>
      <div className="grid gap-4">
        {resources.map((r) => (
          <ResourceCard
            key={r.id}
            resource={r}
            downloading={downloading === r.id}
            cantAfford={r.creditCost > 0 && user && user.credits < r.creditCost}
            onDownload={onDownload}
          />
        ))}
      </div>
    </motion.div>
  );
}

function ResourceCard({
  resource: r,
  downloading: isDownloading,
  cantAfford,
  onDownload,
}: {
  resource: Resource;
  downloading: boolean;
  cantAfford: boolean;
  onDownload: (r: Resource) => void;
}) {
  const Icon = categoryIcons[r.category] || FileText;
  const queryClient = useQueryClient();
  const [expanded, setExpanded] = React.useState(false);
  const [copied, setCopied] = React.useState(false);
  const [unlockedText, setUnlockedText] = React.useState<string | null>(
    r.category === "text" && r.creditCost === 0 ? r.textContent : null
  );
  const [unlocking, setUnlocking] = React.useState(false);

  const visibleText = unlockedText;

  const copyText = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.left = "-9999px";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <motion.div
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
            {r.category !== "text" && (
              <span className="text-xs text-muted-foreground">
                {r.downloadCount} 次下載
              </span>
            )}
            {r.creditCost > 0 ? (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-600">
                <Coins className="w-3.5 h-3.5" />
                需要 {r.creditCost} 積分
              </span>
            ) : (
              <span className="text-xs font-medium text-green-600">免費</span>
            )}
          </div>

          {r.category === "text" ? (
            <div className="mt-4 space-y-3">
              {visibleText ? (
                <>
                  <div
                    className={`relative rounded-xl border border-border bg-muted/30 ${expanded ? "" : "max-h-[200px] overflow-hidden"}`}
                  >
                    <pre className="p-4 text-sm text-foreground whitespace-pre-wrap break-words font-mono leading-relaxed">
                      {visibleText}
                    </pre>
                    {!expanded && visibleText.length > 300 && (
                      <div className="absolute bottom-0 left-0 right-0 h-16 bg-gradient-to-t from-white to-transparent" />
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <BeautifulButton
                      variant="primary"
                      size="sm"
                      className="gap-2"
                      onClick={() => copyText(visibleText)}
                    >
                      {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                      {copied ? "已複製！" : "一鍵複製"}
                    </BeautifulButton>
                    {visibleText.length > 300 && (
                      <button
                        onClick={() => setExpanded(!expanded)}
                        className="text-sm text-primary hover:underline"
                      >
                        {expanded ? "收起" : "展開全部"}
                      </button>
                    )}
                  </div>
                </>
              ) : (
                <BeautifulButton
                  variant={cantAfford ? "outline" : "primary"}
                  size="sm"
                  className="gap-2"
                  disabled={unlocking || !!cantAfford}
                  onClick={async () => {
                    setUnlocking(true);
                    try {
                      const res = await fetch(`/api/resources/${r.id}/download`, {
                        method: "POST",
                        credentials: "include",
                      });
                      const data = await res.json();
                      if (!res.ok) {
                        onDownload(r);
                        return;
                      }
                      if (data.textContent) {
                        setUnlockedText(data.textContent);
                      }
                      if (data.creditDeducted > 0) {
                        queryClient.invalidateQueries({ queryKey: getGetMeQueryKey() });
                      }
                    } catch {
                      onDownload(r);
                    } finally {
                      setUnlocking(false);
                    }
                  }}
                >
                  {unlocking ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Coins className="w-4 h-4" />
                  )}
                  {unlocking
                    ? "解鎖中..."
                    : cantAfford
                    ? "積分不足"
                    : `使用 ${r.creditCost} 積分解鎖`}
                </BeautifulButton>
              )}
            </div>
          ) : (
            <div className="mt-4">
              <BeautifulButton
                variant={cantAfford ? "outline" : "primary"}
                size="sm"
                className="gap-2"
                disabled={isDownloading || !!cantAfford}
                onClick={() => onDownload(r)}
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
          )}
        </div>
      </div>
    </motion.div>
  );
}
