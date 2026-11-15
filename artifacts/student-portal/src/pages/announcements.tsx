import React from "react";
import { motion } from "framer-motion";
import { stripHtmlPreview, RICH_PROSE_CLASS, type ContentFormat } from "@/components/announcements/announcement-content";
import { Megaphone, BookOpen, Pin, Loader2, Calendar, ArrowLeft, ChevronRight, Share2, Check, Copy } from "lucide-react";

export interface Announcement {
  id: number;
  title: string;
  content: string;
  contentFormat?: ContentFormat;
  category: string;
  slug?: string | null;
  shareable?: boolean;
  pinned: boolean;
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

function formatDate(dateStr: string) {
  const d = new Date(dateStr);
  return d.toLocaleDateString("zh-TW", { year: "numeric", month: "long", day: "numeric" });
}

function getPreview(content: string, maxLen = 60) {
  const text = content.replace(/\n/g, " ").trim();
  if (text.length <= maxLen) return text;
  return text.slice(0, maxLen) + "…";
}

function getVimeoId(url: string): string | null {
  const m = url.match(/(?:vimeo\.com\/(?:video\/)?|player\.vimeo\.com\/video\/)(\d+)/);
  return m ? m[1] : null;
}

function RichContent({ text }: { text: string }) {
  const parts = text.split(/(https?:\/\/[^\s<]+)/g);
  const isUrl = (s: string) => /^https?:\/\//.test(s);
  return (
    <>
      {parts.map((part, i) => {
        if (!isUrl(part)) return <React.Fragment key={i}>{part}</React.Fragment>;

        const vimeoId = getVimeoId(part);
        if (vimeoId) {
          return (
            <div key={i} className="my-4 rounded-xl overflow-hidden border border-border shadow-sm">
              <div className="relative w-full" style={{ paddingBottom: "56.25%" }}>
                <iframe
                  src={`https://player.vimeo.com/video/${vimeoId}?badge=0&autopause=0&player_id=0&app_id=58479`}
                  className="absolute inset-0 w-full h-full"
                  frameBorder="0"
                  allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
                  allowFullScreen
                  title="Vimeo video"
                />
              </div>
            </div>
          );
        }

        return (
          <a
            key={i}
            href={part}
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary hover:text-primary/80 underline underline-offset-2 break-all"
          >
            {part}
          </a>
        );
      })}
    </>
  );
}

const TABS = [
  { value: "all", label: "全部" },
  { value: "announcement", label: "公告", icon: "📢" },
  { value: "knowledge", label: "知識", icon: "📚" },
] as const;

type TabValue = typeof TABS[number]["value"];

function CategoryTag({ category }: { category: string }) {
  if (category === "knowledge") {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-purple-100 text-purple-700 text-xs font-medium shrink-0">
        📚 知識
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 text-xs font-medium shrink-0">
      📢 公告
    </span>
  );
}

const PUBLIC_DOMAIN = "https://noncodingai.com";

export default function Announcements() {
  const [announcements, setAnnouncements] = React.useState<Announcement[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [selectedId, setSelectedId] = React.useState<number | null>(null);
  const [activeTab, setActiveTab] = React.useState<TabValue>("all");
  const [copied, setCopied] = React.useState(false);

  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const idParam = params.get("id");
    if (idParam && !isNaN(Number(idParam))) {
      setSelectedId(Number(idParam));
    }

    fetch("/api/announcements", { credentials: "include" })
      .then((r) => r.json())
      .then((data) => setAnnouncements(data))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-32">
        <Loader2 className="w-10 h-10 text-primary animate-spin" />
      </div>
    );
  }

  const filtered = activeTab === "all"
    ? announcements
    : announcements.filter((a) => (a.category || "announcement") === activeTab);

  const selected = announcements.find((a) => a.id === selectedId);

  if (selected) {
    return (
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
        <div className="flex items-center justify-between">
          <button
            onClick={() => { setSelectedId(null); setCopied(false); }}
            className="inline-flex items-center gap-2 text-muted-foreground hover:text-primary transition-colors font-medium"
          >
            <ArrowLeft className="w-4 h-4" />
            返回列表
          </button>
          {selected.shareable && selected.slug && (
            <button
              onClick={() => {
                const url = `${PUBLIC_DOMAIN}/articles/${selected.slug}`;
                navigator.clipboard.writeText(url).then(() => {
                  setCopied(true);
                  setTimeout(() => setCopied(false), 2000);
                });
              }}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all ${
                copied
                  ? "bg-green-100 text-green-700 border border-green-200"
                  : "bg-primary/10 text-primary hover:bg-primary/20 border border-primary/20"
              }`}
            >
              {copied ? <Check className="w-4 h-4" /> : <Share2 className="w-4 h-4" />}
              {copied ? "已複製連結" : "分享文章"}
            </button>
          )}
        </div>

        <div className={`rounded-2xl p-6 sm:p-8 border ${
          selected.pinned
            ? "bg-gradient-to-br from-amber-500/5 to-orange-500/5 border-amber-500/20"
            : "bg-white border-border"
        }`}>
          <div className="flex items-start gap-3 mb-4">
            <CategoryTag category={selected.category || "announcement"} />
            {selected.pinned && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-100 text-amber-700 text-xs font-medium shrink-0">
                <Pin className="w-3 h-3" />
                置頂
              </span>
            )}
            <h1 className="text-2xl sm:text-3xl font-display font-bold text-foreground flex-1">
              {selected.title}
            </h1>
          </div>
          <div className="flex items-center gap-1.5 mb-6 text-xs text-muted-foreground/60">
            <Calendar className="w-3.5 h-3.5" />
            {formatDate(selected.createdAt)}
          </div>
          {selected.contentFormat === "html" ? (
            <div className={RICH_PROSE_CLASS} dangerouslySetInnerHTML={{ __html: selected.content }} />
          ) : (
            <div className="text-foreground leading-relaxed whitespace-pre-wrap">
              <RichContent text={selected.content} />
            </div>
          )}
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div variants={containerVariants} initial="hidden" animate="show" className="space-y-8">
      <motion.div variants={itemVariants}>
        <h1 className="text-2xl sm:text-3xl font-display font-bold text-foreground">最新公告 & 知識文章</h1>
        <p className="text-muted-foreground mt-2 text-lg">老師的最新消息與課程動態</p>
      </motion.div>

      <motion.div variants={itemVariants} className="flex gap-2">
        {TABS.map((tab) => (
          <button
            key={tab.value}
            onClick={() => setActiveTab(tab.value)}
            className={`px-4 py-2 rounded-xl text-sm font-medium transition-all ${
              activeTab === tab.value
                ? "bg-primary text-white shadow-sm"
                : "bg-white border border-border text-muted-foreground hover:border-primary/30 hover:text-foreground"
            }`}
          >
            {"icon" in tab ? `${tab.icon} ` : ""}{tab.label}
          </button>
        ))}
      </motion.div>

      {filtered.length === 0 ? (
        <motion.div variants={itemVariants} className="text-center py-16">
          <Megaphone className="w-12 h-12 text-muted-foreground/40 mx-auto mb-4" />
          <p className="text-muted-foreground">目前還沒有{activeTab === "knowledge" ? "知識文章" : activeTab === "announcement" ? "公告" : "內容"}</p>
        </motion.div>
      ) : (
        <div className="space-y-3">
          {filtered.map((a) => (
            <motion.div
              key={a.id}
              variants={itemVariants}
              onClick={() => setSelectedId(a.id)}
              className={`rounded-2xl px-6 py-5 border cursor-pointer transition-all duration-200 hover:shadow-md hover:-translate-y-0.5 ${
                a.pinned
                  ? "bg-gradient-to-br from-amber-500/5 to-orange-500/5 border-amber-500/20 hover:border-amber-500/40"
                  : "bg-white border-border hover:border-primary/20"
              }`}
            >
              <div className="flex items-center gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <CategoryTag category={a.category || "announcement"} />
                    {a.pinned && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-700 text-xs font-medium shrink-0">
                        <Pin className="w-2.5 h-2.5" />
                        置頂
                      </span>
                    )}
                    <h2 className="font-bold text-foreground truncate">{a.title}</h2>
                  </div>
                  <p className="text-sm text-muted-foreground truncate">{getPreview(a.contentFormat === "html" ? stripHtmlPreview(a.content) : a.content)}</p>
                  <div className="flex items-center gap-1.5 mt-2 text-xs text-muted-foreground/50">
                    <Calendar className="w-3 h-3" />
                    {formatDate(a.createdAt)}
                  </div>
                </div>
                <ChevronRight className="w-5 h-5 text-muted-foreground/40 shrink-0" />
              </div>
            </motion.div>
          ))}
        </div>
      )}
    </motion.div>
  );
}
