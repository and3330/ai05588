import { useMembership } from "@/hooks/use-membership";
import { MembersOnlyNotice } from "@/components/members-only-notice";
import React from "react";
import { motion } from "framer-motion";
import {
  Globe,
  ExternalLink,
  Plus,
  Loader2,
  Star,
  User,
  Crown,
  Send,
  CheckCircle2,
  Clock,
  XCircle,
  Search,
  Download,
  AlertTriangle,
  Gauge,
  ImagePlus,
  X,
} from "lucide-react";
import { BeautifulButton } from "@/components/ui/beautiful-button";
import { compressImage } from "@/lib/imageCompress";

interface ShowcaseWebsite {
  id: number;
  url: string;
  title: string;
  description: string | null;
  screenshotUrl: string | null;
  type: "official" | "student";
  userName: string | null;
  approved: boolean;
  featured: boolean;
  createdAt: string;
}

type SeoStatus = "pass" | "warn" | "fail";

interface SeoItem {
  key: string;
  label: string;
  status: SeoStatus;
  detail: string;
  suggestion: string;
}

interface SeoReport {
  url: string;
  finalUrl: string;
  fetchedOk: boolean;
  checkedAt: string;
  score: number;
  passCount: number;
  totalCount: number;
  items: SeoItem[];
  markdown: string;
}

type TabType = "official" | "student";

const containerVariants = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.08 } },
};

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  show: { opacity: 1, y: 0, transition: { type: "spring" as const, stiffness: 300, damping: 24 } },
};


function WebsiteCard({ site }: { site: ShowcaseWebsite }) {
  const isOfficial = site.type === "official";

  return (
    <motion.div
      variants={itemVariants}
      className="group relative bg-white rounded-2xl border border-border/50 hover:border-primary/30 hover:shadow-lg transition-all duration-300 overflow-hidden"
    >
      {site.featured && (
        <div className="absolute top-3 right-3 z-10">
          <div className="flex items-center gap-1 px-2 py-1 bg-amber-50 border border-amber-200 rounded-full">
            <Star className="w-3 h-3 text-amber-500 fill-amber-500" />
            <span className="text-xs font-medium text-amber-700">精選</span>
          </div>
        </div>
      )}

      {site.screenshotUrl ? (
        <a href={site.url} target="_blank" rel="noopener noreferrer" className="block">
          <div className="aspect-[16/10] overflow-hidden bg-muted">
            <img
              src={site.screenshotUrl}
              alt={site.title}
              loading="lazy"
              className="w-full h-full object-cover object-top group-hover:scale-[1.03] transition-transform duration-500"
            />
          </div>
        </a>
      ) : (
        <div className="aspect-[16/10] bg-gradient-to-br from-primary/10 via-violet-100 to-emerald-50 flex items-center justify-center">
          <Globe className="w-10 h-10 text-primary/40" />
        </div>
      )}

      <div className="h-1.5 bg-gradient-to-r from-primary/60 to-violet-400/60" />

      <div className="p-5">
        <div className="flex items-start gap-3 mb-3">
          <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${
            isOfficial
              ? "bg-primary/10 text-primary"
              : "bg-emerald-50 text-emerald-600"
          }`}>
            <Globe className="w-5 h-5" />
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="font-semibold text-foreground text-base truncate group-hover:text-primary transition-colors">
              {site.title}
            </h3>
            <div className="flex items-center gap-1.5 mt-1">
              {isOfficial ? (
                <Crown className="w-3.5 h-3.5 text-primary" />
              ) : (
                <User className="w-3.5 h-3.5 text-muted-foreground" />
              )}
              <span className="text-xs text-muted-foreground">
                {isOfficial ? "官方推薦" : site.userName || "學員"}
              </span>
            </div>
          </div>
        </div>

        {site.description && (
          <p className="text-sm text-muted-foreground leading-relaxed mb-4 line-clamp-3">
            {site.description}
          </p>
        )}

        <div className="flex items-center gap-2">
          <a
            href={site.url}
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1"
          >
            <BeautifulButton variant="primary" size="sm" className="w-full">
              <ExternalLink className="w-4 h-4 mr-1.5" />
              前往網站
            </BeautifulButton>
          </a>
        </div>

        <p className="text-xs text-muted-foreground/60 mt-3 truncate">{site.url}</p>
      </div>
    </motion.div>
  );
}

function SeoResultPanel({ report, onDownload }: { report: SeoReport; onDownload: () => void }) {
  const statusStyles: Record<SeoStatus, string> = {
    pass: "bg-emerald-50 border-emerald-200 text-emerald-700",
    warn: "bg-amber-50 border-amber-200 text-amber-700",
    fail: "bg-red-50 border-red-200 text-red-700",
  };
  const statusIcon = (status: SeoStatus) => {
    if (status === "pass") return <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />;
    if (status === "warn") return <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />;
    return <XCircle className="w-4 h-4 text-red-600 flex-shrink-0 mt-0.5" />;
  };
  const scoreColor = report.score >= 80 ? "text-emerald-600" : report.score >= 50 ? "text-amber-600" : "text-red-600";

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-white border border-border rounded-xl p-4 space-y-3"
    >
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2">
          <Gauge className={`w-5 h-5 ${scoreColor}`} />
          <div>
            <p className="text-sm font-semibold text-foreground">
              SEO 分數 <span className={scoreColor}>{report.score}</span>/100
            </p>
            <p className="text-xs text-muted-foreground">
              通過 {report.passCount}/{report.totalCount} 項檢查
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onDownload}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 text-white rounded-lg text-sm font-medium hover:bg-emerald-700 transition-colors"
        >
          <Download className="w-4 h-4" />
          下載優化清單
        </button>
      </div>

      {!report.fetchedOk && (
        <div className="flex items-center gap-2 p-2.5 bg-amber-50 border border-amber-200 rounded-lg">
          <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0" />
          <span className="text-xs text-amber-700">無法完整讀取網站內容，部分結果可能不準確。</span>
        </div>
      )}

      <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
        {report.items.map((item) => (
          <div key={item.key} className={`flex items-start gap-2 p-2.5 border rounded-lg ${statusStyles[item.status]}`}>
            {statusIcon(item.status)}
            <div className="min-w-0">
              <p className="text-sm font-medium">{item.label}</p>
              <p className="text-xs opacity-90">{item.detail}</p>
              {item.status !== "pass" && item.suggestion && (
                <p className="text-xs mt-0.5 opacity-80">建議：{item.suggestion}</p>
              )}
            </div>
          </div>
        ))}
      </div>
    </motion.div>
  );
}

function SubmitForm({ onSuccess }: { onSuccess: () => void }) {
  const [url, setUrl] = React.useState("");
  const [title, setTitle] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [submitted, setSubmitted] = React.useState(false);
  const [error, setError] = React.useState("");
  const [seoChecking, setSeoChecking] = React.useState(false);
  const [seoReport, setSeoReport] = React.useState<SeoReport | null>(null);
  const [seoError, setSeoError] = React.useState("");
  const [screenshotUrl, setScreenshotUrl] = React.useState("");
  const [uploading, setUploading] = React.useState(false);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const handleImageSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (e.target) e.target.value = "";
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp", "image/gif"].includes(file.type)) {
      setError("只能上傳 JPG、PNG、WebP 或 GIF 圖片");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError("圖片大小不可超過 10MB");
      return;
    }
    setUploading(true);
    setError("");
    try {
      const { blob, contentType } = await compressImage(file);
      const res = await fetch(`/api/showcase-websites/upload-image`, {
        method: "POST",
        headers: { "Content-Type": contentType },
        credentials: "include",
        body: blob,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "上傳失敗");
      setScreenshotUrl(data.url);
    } catch (err: any) {
      setError(err.message || "上傳失敗");
    } finally {
      setUploading(false);
    }
  };

  const handleSeoCheck = async () => {
    if (!url.trim()) {
      setSeoError("請先輸入網站網址");
      return;
    }
    setSeoChecking(true);
    setSeoError("");
    setSeoReport(null);
    try {
      const res = await fetch(`/api/showcase-websites/seo-check`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ url: url.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "檢測失敗");
      setSeoReport(data);
    } catch (err: any) {
      setSeoError(err.message || "檢測失敗");
    } finally {
      setSeoChecking(false);
    }
  };

  const handleDownloadReport = () => {
    if (!seoReport) return;
    const blob = new Blob([seoReport.markdown], { type: "text/markdown;charset=utf-8" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    let host = "website";
    try {
      host = new URL(seoReport.finalUrl || seoReport.url).hostname;
    } catch {
      // ignore
    }
    link.download = `SEO優化清單-${host}.md`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(link.href);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim() || !title.trim()) return;
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch(`/api/showcase-websites`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          url: url.trim(),
          title: title.trim(),
          description: description.trim(),
          screenshotUrl: screenshotUrl || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message);
      setSubmitted(true);
      setUrl("");
      setTitle("");
      setDescription("");
      setScreenshotUrl("");
      onSuccess();
      setTimeout(() => setSubmitted(false), 3000);
    } catch (err: any) {
      setError(err.message || "提交失敗");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-gradient-to-br from-emerald-50/50 to-teal-50/50 rounded-2xl border border-emerald-200/50 p-6 mb-8"
    >
      <div className="flex items-center gap-2 mb-4">
        <div className="w-8 h-8 bg-emerald-100 rounded-lg flex items-center justify-center">
          <Plus className="w-4 h-4 text-emerald-600" />
        </div>
        <h3 className="font-semibold text-foreground">提交我的網站作品</h3>
      </div>
      <p className="text-sm text-muted-foreground mb-4">
        把你做好的網站分享出來，讓大家看看你的成果！提交後需經管理員審核。
      </p>

      {submitted && (
        <div className="flex items-center gap-2 p-3 bg-emerald-50 border border-emerald-200 rounded-xl mb-4">
          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          <span className="text-sm text-emerald-700">提交成功！等待管理員審核後就會顯示在這裡 🎉</span>
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 p-3 bg-red-50 border border-red-200 rounded-xl mb-4">
          <XCircle className="w-4 h-4 text-red-600" />
          <span className="text-sm text-red-700">{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-3">
        <div>
          <label className="block text-sm font-medium text-foreground mb-1">網站網址 *</label>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://mywebsite.com"
              required
              className="flex-1 px-3 py-2 bg-white border border-border rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
            />
            <button
              type="button"
              onClick={handleSeoCheck}
              disabled={seoChecking || !url.trim()}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-primary/10 text-primary border border-primary/20 rounded-xl text-sm font-medium hover:bg-primary/15 transition-colors disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
            >
              {seoChecking ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Search className="w-4 h-4" />
              )}
              {seoChecking ? "檢測中..." : "檢測 SEO"}
            </button>
          </div>
          <p className="text-xs text-muted-foreground mt-1">
            免費檢查基本 SEO 標籤與 sitemap，並可下載優化清單。
          </p>
        </div>

        {seoError && (
          <div className="flex items-center gap-2 p-3 bg-amber-50 border border-amber-200 rounded-xl">
            <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0" />
            <span className="text-sm text-amber-700">{seoError}</span>
          </div>
        )}

        {seoReport && <SeoResultPanel report={seoReport} onDownload={handleDownloadReport} />}
        <div>
          <label className="block text-sm font-medium text-foreground mb-1">網站名稱 *</label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="我的個人品牌官網"
            required
            className="w-full px-3 py-2 bg-white border border-border rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-foreground mb-1">簡介</label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="簡單介紹你的網站功能和特色..."
            rows={3}
            className="w-full px-3 py-2 bg-white border border-border rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary resize-none"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-foreground mb-1">作品縮圖</label>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            onChange={handleImageSelect}
            className="hidden"
          />
          {screenshotUrl ? (
            <div className="relative inline-block">
              <img
                src={screenshotUrl}
                alt="作品縮圖預覽"
                className="w-48 aspect-[16/10] object-cover object-top rounded-xl border border-border"
              />
              <button
                type="button"
                onClick={() => setScreenshotUrl("")}
                className="absolute -top-2 -right-2 w-6 h-6 bg-white border border-border rounded-full flex items-center justify-center shadow-sm hover:bg-red-50"
                aria-label="移除圖片"
              >
                <X className="w-3.5 h-3.5 text-red-500" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-white border border-dashed border-border rounded-xl text-sm text-muted-foreground hover:border-primary/40 hover:text-primary transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {uploading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <ImagePlus className="w-4 h-4" />
              )}
              {uploading ? "上傳中..." : "上傳作品縮圖"}
            </button>
          )}
          <p className="text-xs text-muted-foreground mt-1">
            建議上傳網站截圖（JPG／PNG／WebP／GIF，最大 10MB）。若不上傳，系統會嘗試自動擷取，但可能失敗。
          </p>
        </div>
        <BeautifulButton type="submit" variant="primary" disabled={submitting || uploading || !url.trim() || !title.trim()}>
          {submitting ? (
            <Loader2 className="w-4 h-4 animate-spin mr-1.5" />
          ) : (
            <Send className="w-4 h-4 mr-1.5" />
          )}
          {submitting ? "提交中..." : "提交作品"}
        </BeautifulButton>
      </form>
    </motion.div>
  );
}

function MySubmissions() {
  const [myWebsites, setMyWebsites] = React.useState<ShowcaseWebsite[]>([]);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    fetch(`/api/showcase-websites/my`, { credentials: "include" })
      .then((r) => {
        if (!r.ok) throw new Error("載入失敗");
        return r.json();
      })
      .then((data) => { if (Array.isArray(data)) setMyWebsites(data); })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  if (loading) return null;
  if (myWebsites.length === 0) return null;

  return (
    <div className="mb-8">
      <h3 className="text-sm font-semibold text-muted-foreground mb-3">我提交的作品</h3>
      <div className="space-y-2">
        {myWebsites.map((site) => (
          <div key={site.id} className="flex items-center gap-3 p-3 bg-muted/30 rounded-xl">
            <Globe className="w-4 h-4 text-muted-foreground flex-shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium truncate">{site.title}</p>
              <p className="text-xs text-muted-foreground truncate">{site.url}</p>
            </div>
            {site.approved ? (
              <div className="flex items-center gap-1 px-2 py-0.5 bg-emerald-50 border border-emerald-200 rounded-full">
                <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                <span className="text-xs text-emerald-700">已通過</span>
              </div>
            ) : (
              <div className="flex items-center gap-1 px-2 py-0.5 bg-amber-50 border border-amber-200 rounded-full">
                <Clock className="w-3 h-3 text-amber-600" />
                <span className="text-xs text-amber-700">審核中</span>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

export default function ShowcaseWebsites() {
  const [activeTab, setActiveTab] = React.useState<TabType>("official");
  const [websites, setWebsites] = React.useState<ShowcaseWebsite[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [refreshKey, setRefreshKey] = React.useState(0);
  const { isFree } = useMembership();
  // The page opens on the official tab; when that one is empty, show the student works instead
  // of an empty page. Only on first load, so choosing the official tab by hand still works.
  const firstLoad = React.useRef(true);

  React.useEffect(() => {
    setLoading(true);
    fetch(`/api/showcase-websites?type=${activeTab}`, { credentials: "include" })
      .then((r) => {
        if (!r.ok) throw new Error("載入失敗");
        return r.json();
      })
      .then((data) => {
        if (!Array.isArray(data)) return;
        const wasFirst = firstLoad.current;
        firstLoad.current = false;
        if (wasFirst && activeTab === "official" && data.length === 0) { setActiveTab("student"); return; }
        setWebsites(data);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [activeTab, refreshKey]);

  const tabs: { key: TabType; label: string; icon: React.ElementType }[] = [
    { key: "official", label: "官方專區", icon: Crown },
    { key: "student", label: "學員專區", icon: User },
  ];

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-8"
      >
        <div className="flex items-center gap-3 mb-2">
          <div className="w-12 h-12 bg-primary/10 rounded-2xl flex items-center justify-center">
            <Globe className="w-6 h-6 text-primary" />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-display font-bold text-foreground">夥伴網頁</h1>
            <p className="text-muted-foreground text-sm">
              探索官方推薦資源與學員的精彩作品
            </p>
          </div>
        </div>
      </motion.div>

      <div className="flex gap-2 mb-6">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-medium text-sm transition-all duration-200 ${
                isActive
                  ? "bg-primary text-white shadow-md shadow-primary/20"
                  : "bg-muted/50 text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              <Icon className="w-4 h-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {activeTab === "official" && (
        <div className="mb-6 px-4 py-3 bg-primary/5 border border-primary/10 rounded-xl text-sm text-muted-foreground leading-relaxed">
          本區展示的為可直接使用的視覺化網站模組，如有需要歡迎直接聯繫小安老師洽詢。
        </div>
      )}

      {activeTab === "student" && (
        <>
          <div className="mb-6 px-4 py-3 bg-emerald-50 border border-emerald-100 rounded-xl text-sm text-muted-foreground leading-relaxed">
            這裡是各位學員的精彩作品展示區，歡迎提交你的網站讓大家一起觀摩學習！
          </div>
          {isFree ? (
            <div className="mb-6"><MembersOnlyNotice compact title="投稿作品是學員專屬" note="購買任一門課、做出自己的網站後，就能在這裡展示。" /></div>
          ) : (
            <>
              <SubmitForm onSuccess={() => setRefreshKey((k) => k + 1)} />
              <MySubmissions />
            </>
          )}
        </>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-8 h-8 text-primary animate-spin" />
        </div>
      ) : websites.length === 0 ? (
        <div className="text-center py-20">
          <Globe className="w-12 h-12 text-muted-foreground/30 mx-auto mb-4" />
          <p className="text-muted-foreground">
            {activeTab === "official" ? "尚無官方推薦網頁" : "還沒有學員提交作品，成為第一個吧！"}
          </p>
        </div>
      ) : (
        <motion.div
          variants={containerVariants}
          initial="hidden"
          animate="show"
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5"
        >
          {websites.map((site) => (
            <WebsiteCard key={site.id} site={site} />
          ))}
        </motion.div>
      )}
    </div>
  );
}
