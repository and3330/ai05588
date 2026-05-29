import React from "react";
import { motion, AnimatePresence } from "framer-motion";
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
  Search,
  Copy,
  Check,
  Type,
  Sparkles,
  TrendingUp,
  Package,
} from "lucide-react";
import { useGetMe, getGetMeQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { BeautifulButton } from "@/components/ui/beautiful-button";
import { OptionalServiceNotice } from "@/components/ui/optional-service-notice";

type FilterType = "all" | "free" | "paid";
type CategoryFilter = "all" | "template" | "file" | "link" | "text";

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
  show: { opacity: 1, transition: { staggerChildren: 0.05 } },
};

const itemVariants = {
  hidden: { opacity: 0, y: 16 },
  show: { opacity: 1, y: 0, transition: { type: "spring" as const, stiffness: 300, damping: 26 } },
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

const categoryColors: Record<string, { bg: string; text: string; iconBg: string }> = {
  template: { bg: "bg-violet-50", text: "text-violet-700", iconBg: "bg-violet-100 text-violet-600" },
  file: { bg: "bg-blue-50", text: "text-blue-700", iconBg: "bg-blue-100 text-blue-600" },
  link: { bg: "bg-emerald-50", text: "text-emerald-700", iconBg: "bg-emerald-100 text-emerald-600" },
  text: { bg: "bg-amber-50", text: "text-amber-700", iconBg: "bg-amber-100 text-amber-600" },
};

function formatFileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function resolveDownloadUrl(raw: string): string {
  if (!raw) return raw;
  if (/^https?:\/\//i.test(raw)) return raw;
  if (raw.startsWith("/objects/")) return `/api/storage${raw}`;
  if (raw.startsWith("/api/")) return raw;
  return raw;
}

function triggerDownload(url: string, filename?: string | null) {
  const a = document.createElement("a");
  a.href = url;
  a.target = "_blank";
  a.rel = "noopener noreferrer";
  if (filename) a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

export default function ResourceDownloads() {
  const { data: user } = useGetMe();
  const queryClient = useQueryClient();
  const [resources, setResources] = React.useState<Resource[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [downloading, setDownloading] = React.useState<number | null>(null);
  const [toast, setToast] = React.useState<{ type: "success" | "error"; message: string } | null>(null);
  const [filter, setFilter] = React.useState<FilterType>("all");
  const [categoryFilter, setCategoryFilter] = React.useState<CategoryFilter>("all");
  const [search, setSearch] = React.useState("");

  React.useEffect(() => {
    fetch("/api/resources", { credentials: "include" })
      .then((r) => r.json())
      .then((data) => setResources(Array.isArray(data) ? data : []))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  React.useEffect(() => {
    if (toast) {
      const t = setTimeout(() => setToast(null), 3000);
      return () => clearTimeout(t);
    }
    return undefined;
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

      const finalUrl = resolveDownloadUrl(data.downloadUrl);
      triggerDownload(finalUrl, resource.category === "link" ? null : resource.fileName);

      setResources((prev) =>
        prev.map((r) => (r.id === resource.id ? { ...r, downloadCount: r.downloadCount + 1 } : r)),
      );

      setToast({
        type: "success",
        message: data.creditDeducted > 0
          ? `成功！已扣除 ${data.creditDeducted} 積分`
          : resource.category === "link" ? "已開啟連結" : "下載開始",
      });
    } catch {
      setToast({ type: "error", message: "下載失敗，請稍後再試" });
    } finally {
      setDownloading(null);
    }
  };

  const filtered = React.useMemo(() => {
    return resources.filter((r) => {
      if (filter === "free" && r.creditCost > 0) return false;
      if (filter === "paid" && r.creditCost === 0) return false;
      if (categoryFilter !== "all" && r.category !== categoryFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const inTitle = r.title.toLowerCase().includes(q);
        const inDesc = (r.description || "").toLowerCase().includes(q);
        if (!inTitle && !inDesc) return false;
      }
      return true;
    });
  }, [resources, filter, categoryFilter, search]);

  const totalDownloads = resources.reduce((sum, r) => sum + r.downloadCount, 0);
  const freeCount = resources.filter((r) => r.creditCost === 0).length;
  const paidCount = resources.filter((r) => r.creditCost > 0).length;

  if (loading) {
    return (
      <div className="flex items-center justify-center py-32">
        <Loader2 className="w-10 h-10 text-primary animate-spin" />
      </div>
    );
  }

  return (
    <motion.div variants={containerVariants} initial="hidden" animate="show" className="space-y-6">
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.95 }}
            className={`fixed top-6 right-6 z-50 flex items-center gap-2 px-5 py-3 rounded-xl shadow-xl text-sm font-medium backdrop-blur ${
              toast.type === "success"
                ? "bg-emerald-50/95 text-emerald-700 border border-emerald-200"
                : "bg-red-50/95 text-red-700 border border-red-200"
            }`}
          >
            {toast.type === "success" ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
            {toast.message}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Hero header */}
      <motion.div variants={itemVariants} className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-violet-600 via-indigo-600 to-blue-600 p-8 text-white">
        <div className="absolute -top-16 -right-16 w-64 h-64 rounded-full bg-white/10 blur-3xl" />
        <div className="absolute -bottom-20 -left-20 w-72 h-72 rounded-full bg-fuchsia-400/20 blur-3xl" />
        <div className="relative">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 backdrop-blur text-xs font-medium mb-3">
            <Sparkles className="w-3.5 h-3.5" />
            學員專屬資源庫
          </div>
          <h1 className="text-3xl sm:text-4xl font-display font-bold">資源下載中心</h1>
          <p className="text-white/80 mt-2 text-base sm:text-lg">模板、工具與實戰素材，幫你加速建站與創業</p>

          <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-3">
            <StatPill icon={<Package className="w-4 h-4" />} label="總資源" value={resources.length} />
            <StatPill icon={<Gift className="w-4 h-4" />} label="免費" value={freeCount} />
            <StatPill icon={<Coins className="w-4 h-4" />} label="積分兌換" value={paidCount} />
            <StatPill icon={<TrendingUp className="w-4 h-4" />} label="總下載" value={totalDownloads} />
          </div>

          {user && (
            <div className="mt-5 inline-flex items-center gap-2 px-4 py-2 bg-white/20 backdrop-blur rounded-full text-sm font-medium">
              <Coins className="w-4 h-4" />
              你目前的積分：<span className="font-bold">{user.credits}</span>
            </div>
          )}
        </div>
      </motion.div>

      <motion.div variants={itemVariants}>
        <OptionalServiceNotice />
      </motion.div>

      {/* Search + filters */}
      <motion.div variants={itemVariants} className="bg-white rounded-2xl border border-border p-4 space-y-3 shadow-sm">
        <div className="relative">
          <Search className="w-4 h-4 text-muted-foreground absolute left-4 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="搜尋資源名稱或說明..."
            className="w-full pl-11 pr-4 py-2.5 rounded-xl bg-muted/40 border border-transparent focus:border-primary/40 focus:bg-white text-sm text-foreground placeholder:text-muted-foreground outline-none transition-all"
          />
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs font-semibold text-muted-foreground mr-1">類型</span>
          <CategoryChip active={categoryFilter === "all"} onClick={() => setCategoryFilter("all")}>
            全部
          </CategoryChip>
          {(["template", "file", "link", "text"] as const).map((c) => {
            const Icon = categoryIcons[c];
            const count = resources.filter((r) => r.category === c).length;
            if (count === 0) return null;
            return (
              <CategoryChip key={c} active={categoryFilter === c} onClick={() => setCategoryFilter(c)}>
                <Icon className="w-3.5 h-3.5" />
                {categoryLabels[c]}
                <span className="text-[10px] opacity-70">({count})</span>
              </CategoryChip>
            );
          })}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs font-semibold text-muted-foreground mr-1">付費</span>
          {([
            { key: "all" as FilterType, label: "全部" },
            { key: "free" as FilterType, label: "免費", icon: Gift },
            { key: "paid" as FilterType, label: "積分", icon: Coins },
          ]).map((f) => {
            const Icon = f.icon;
            return (
              <CategoryChip key={f.key} active={filter === f.key} onClick={() => setFilter(f.key)}>
                {Icon && <Icon className="w-3.5 h-3.5" />}
                {f.label}
              </CategoryChip>
            );
          })}
        </div>
      </motion.div>

      {/* List */}
      {filtered.length === 0 ? (
        <motion.div variants={itemVariants} className="text-center py-20 bg-white rounded-2xl border border-dashed border-border">
          <FileDown className="w-14 h-14 text-muted-foreground/30 mx-auto mb-4" />
          <p className="text-muted-foreground font-medium">
            {resources.length === 0 ? "目前還沒有可下載的資源" : "找不到符合條件的資源"}
          </p>
          {resources.length > 0 && (
            <button
              onClick={() => { setSearch(""); setFilter("all"); setCategoryFilter("all"); }}
              className="mt-3 text-sm text-primary hover:underline"
            >
              清除篩選條件
            </button>
          )}
        </motion.div>
      ) : (
        <motion.div variants={itemVariants} className="grid gap-4 sm:grid-cols-2">
          {filtered.map((r) => (
            <ResourceCard
              key={r.id}
              resource={r}
              downloading={downloading === r.id}
              cantAfford={Boolean(r.creditCost > 0 && user && user.credits < r.creditCost)}
              onDownload={handleDownload}
            />
          ))}
        </motion.div>
      )}
    </motion.div>
  );
}

function StatPill({ icon, label, value }: { icon: React.ReactNode; label: string; value: number }) {
  return (
    <div className="bg-white/15 backdrop-blur rounded-2xl px-3 py-2.5">
      <div className="flex items-center gap-1.5 text-white/70 text-xs">
        {icon}
        {label}
      </div>
      <div className="text-xl sm:text-2xl font-display font-bold mt-0.5">{value}</div>
    </div>
  );
}

function CategoryChip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-all ${
        active
          ? "bg-primary text-white shadow-sm"
          : "bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground"
      }`}
    >
      {children}
    </button>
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
  const colors = categoryColors[r.category] || categoryColors.file;
  const queryClient = useQueryClient();
  const [expanded, setExpanded] = React.useState(false);
  const [copied, setCopied] = React.useState(false);
  const [unlockedText, setUnlockedText] = React.useState<string | null>(
    r.category === "text" && r.creditCost === 0 ? r.textContent : null,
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
      whileHover={{ y: -2 }}
      className="group bg-white rounded-2xl p-5 border border-border hover:border-primary/30 hover:shadow-lg transition-all flex flex-col"
    >
      <div className="flex items-start gap-3">
        <div className={`w-11 h-11 rounded-xl ${colors.iconBg} flex items-center justify-center shrink-0`}>
          <Icon className="w-5 h-5" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <h3 className="text-base font-display font-bold text-foreground leading-snug line-clamp-2">{r.title}</h3>
            <span className={`inline-flex items-center px-2 py-0.5 rounded-md ${colors.bg} ${colors.text} text-[10px] font-semibold shrink-0`}>
              {categoryLabels[r.category] || r.category}
            </span>
          </div>
          {r.description && (
            <p className="text-xs text-muted-foreground mt-1 line-clamp-2 leading-relaxed">{r.description}</p>
          )}
        </div>
      </div>

      <div className="flex items-center gap-3 mt-3 text-xs text-muted-foreground flex-wrap">
        {r.fileName && r.fileSize ? (
          <span className="truncate max-w-[150px]" title={r.fileName}>
            {r.fileName} · {formatFileSize(r.fileSize)}
          </span>
        ) : null}
        {r.category !== "text" && (
          <span className="inline-flex items-center gap-1">
            <Download className="w-3 h-3" />
            {r.downloadCount}
          </span>
        )}
        {r.creditCost > 0 ? (
          <span className="inline-flex items-center gap-1 text-amber-600 font-medium">
            <Coins className="w-3 h-3" />
            {r.creditCost} 積分
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 text-emerald-600 font-medium">
            <Gift className="w-3 h-3" />
            免費
          </span>
        )}
      </div>

      {r.category === "text" ? (
        <div className="mt-4 space-y-3 flex-1">
          {visibleText ? (
            <>
              <div className={`relative rounded-xl border border-border bg-muted/30 ${expanded ? "" : "max-h-[160px] overflow-hidden"}`}>
                <pre className="p-3 text-xs text-foreground whitespace-pre-wrap break-words font-mono leading-relaxed">
                  {visibleText}
                </pre>
                {!expanded && visibleText.length > 200 && (
                  <div className="absolute bottom-0 left-0 right-0 h-12 bg-gradient-to-t from-white to-transparent" />
                )}
              </div>
              <div className="flex items-center gap-2">
                <BeautifulButton variant="primary" size="sm" className="gap-2" onClick={() => copyText(visibleText)}>
                  {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  {copied ? "已複製！" : "一鍵複製"}
                </BeautifulButton>
                {visibleText.length > 200 && (
                  <button onClick={() => setExpanded(!expanded)} className="text-xs text-primary hover:underline">
                    {expanded ? "收起" : "展開全部"}
                  </button>
                )}
              </div>
            </>
          ) : (
            <BeautifulButton
              variant={cantAfford ? "outline" : "primary"}
              size="sm"
              className="gap-2 w-full"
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
              {unlocking ? <Loader2 className="w-4 h-4 animate-spin" /> : <Coins className="w-4 h-4" />}
              {unlocking ? "解鎖中..." : cantAfford ? "積分不足" : `使用 ${r.creditCost} 積分解鎖`}
            </BeautifulButton>
          )}
        </div>
      ) : (
        <div className="mt-4 pt-3 border-t border-border/50">
          <BeautifulButton
            variant={cantAfford ? "outline" : "primary"}
            size="sm"
            className="gap-2 w-full"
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
              : r.creditCost > 0
              ? `使用 ${r.creditCost} 積分下載`
              : "立即下載"}
          </BeautifulButton>
        </div>
      )}
    </motion.div>
  );
}
