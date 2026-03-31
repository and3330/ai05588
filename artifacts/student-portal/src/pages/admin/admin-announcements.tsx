import React from "react";
import { Link } from "wouter";
import { useGetMe } from "@workspace/api-client-react";
import { ArrowLeft, Loader2, Megaphone, Plus, Pencil, Trash2, Pin, PinOff, Eye, EyeOff, BookOpen, Share2, Link2, Copy, Check } from "lucide-react";
import { BeautifulButton } from "@/components/ui/beautiful-button";

const CATEGORIES = [
  { value: "announcement", label: "公告", icon: "📢", color: "bg-blue-100 text-blue-700" },
  { value: "knowledge", label: "知識", icon: "📚", color: "bg-purple-100 text-purple-700" },
] as const;

type CategoryValue = typeof CATEGORIES[number]["value"];

const PUBLIC_DOMAIN = "https://noncodingai.com";

interface Announcement {
  id: number;
  title: string;
  content: string;
  category: CategoryValue;
  slug?: string | null;
  shareable?: boolean;
  pinned: boolean;
  published: boolean;
  createdAt: string;
  updatedAt: string;
}

function CategoryBadge({ category }: { category: CategoryValue }) {
  const cat = CATEGORIES.find((c) => c.value === category) || CATEGORIES[0];
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${cat.color}`}>
      {cat.icon} {cat.label}
    </span>
  );
}

export default function AdminAnnouncements() {
  const { data: user } = useGetMe();
  const [announcements, setAnnouncements] = React.useState<Announcement[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [showForm, setShowForm] = React.useState(false);
  const [editingId, setEditingId] = React.useState<number | null>(null);
  const [formTitle, setFormTitle] = React.useState("");
  const [formContent, setFormContent] = React.useState("");
  const [formCategory, setFormCategory] = React.useState<CategoryValue>("announcement");
  const [formPinned, setFormPinned] = React.useState(false);
  const [formPublished, setFormPublished] = React.useState(true);
  const [formSlug, setFormSlug] = React.useState("");
  const [formShareable, setFormShareable] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [copiedSlug, setCopiedSlug] = React.useState<string | null>(null);

  const fetchData = async () => {
    try {
      const res = await fetch("/api/admin/announcements", { credentials: "include" });
      const data = await res.json();
      setAnnouncements(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  React.useEffect(() => { fetchData(); }, []);

  const resetForm = () => {
    setShowForm(false);
    setEditingId(null);
    setFormTitle("");
    setFormContent("");
    setFormCategory("announcement");
    setFormPinned(false);
    setFormPublished(true);
    setFormSlug("");
    setFormShareable(false);
  };

  const startEdit = (a: Announcement) => {
    setEditingId(a.id);
    setFormTitle(a.title);
    setFormContent(a.content);
    setFormCategory(a.category || "announcement");
    setFormPinned(a.pinned);
    setFormPublished(a.published);
    setFormSlug(a.slug || "");
    setFormShareable(a.shareable ?? false);
    setShowForm(true);
  };

  const handleSave = async () => {
    if (!formTitle.trim() || !formContent.trim()) return;
    setSaving(true);
    try {
      const url = editingId ? `/api/admin/announcements/${editingId}` : "/api/admin/announcements";
      const method = editingId ? "PUT" : "POST";
      const res = await fetch(url, {
        method,
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: formTitle, content: formContent, category: formCategory, pinned: formPinned, published: formPublished, slug: formSlug || null, shareable: formShareable }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        alert(data.message || "儲存失敗，請稍後再試");
        return;
      }
      resetForm();
      fetchData();
    } catch (e) {
      console.error(e);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm("確定要刪除這則公告嗎？")) return;
    try {
      await fetch(`/api/admin/announcements/${id}`, { method: "DELETE", credentials: "include" });
      fetchData();
    } catch (e) {
      console.error(e);
    }
  };

  const togglePin = async (a: Announcement) => {
    await fetch(`/api/admin/announcements/${a.id}`, {
      method: "PUT",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pinned: !a.pinned }),
    });
    fetchData();
  };

  const togglePublish = async (a: Announcement) => {
    await fetch(`/api/admin/announcements/${a.id}`, {
      method: "PUT",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ published: !a.published }),
    });
    fetchData();
  };

  if (!user || user.role !== "admin") return null;

  if (loading) {
    return (
      <div className="flex items-center justify-center py-32">
        <Loader2 className="w-10 h-10 text-primary animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div className="flex items-center gap-3">
          <Link href="/dashboard">
            <button className="p-2 rounded-xl hover:bg-muted transition-colors">
              <ArrowLeft className="w-5 h-5" />
            </button>
          </Link>
          <div>
            <h1 className="text-2xl font-display font-bold text-foreground flex items-center gap-2">
              <Megaphone className="w-6 h-6 text-primary" />
              最新公告 & 知識文章管理
            </h1>
            <p className="text-sm text-muted-foreground">共 {announcements.length} 則公告</p>
          </div>
        </div>
        <BeautifulButton variant="primary" size="sm" className="gap-2" onClick={() => { resetForm(); setShowForm(true); }}>
          <Plus className="w-4 h-4" />
          新增公告
        </BeautifulButton>
      </div>

      {showForm && (
        <div className="bg-white border border-border rounded-2xl p-6 space-y-4">
          <h3 className="text-lg font-bold text-foreground">
            {editingId ? "編輯公告" : "新增公告"}
          </h3>
          <div>
            <label className="block text-sm font-medium text-foreground mb-1">分類</label>
            <div className="flex gap-3">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat.value}
                  type="button"
                  onClick={() => setFormCategory(cat.value)}
                  className={`flex items-center gap-2 px-4 py-2.5 rounded-xl border-2 transition-all text-sm font-medium ${
                    formCategory === cat.value
                      ? "border-primary bg-primary/5 text-primary"
                      : "border-border bg-background text-muted-foreground hover:border-primary/30"
                  }`}
                >
                  <span>{cat.icon}</span>
                  {cat.label}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-foreground mb-1">標題</label>
            <input
              type="text"
              value={formTitle}
              onChange={(e) => setFormTitle(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl border border-border bg-background text-foreground"
              placeholder="公告標題"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-foreground mb-1">內容</label>
            <textarea
              value={formContent}
              onChange={(e) => setFormContent(e.target.value)}
              rows={6}
              className="w-full px-4 py-2.5 rounded-xl border border-border bg-background text-foreground resize-y"
              placeholder="公告內容...&#10;&#10;貼上 Vimeo 連結會自動顯示影片播放器&#10;例：https://vimeo.com/123456789"
            />
            <p className="text-xs text-muted-foreground mt-1">💡 貼上 Vimeo 連結（如 https://vimeo.com/123456789）會自動嵌入影片播放器</p>
          </div>
          <div>
            <label className="block text-sm font-medium text-foreground mb-1">
              <span className="flex items-center gap-1.5">
                <Link2 className="w-3.5 h-3.5" />
                分享網址代碼（slug）
              </span>
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={formSlug}
                onChange={(e) => setFormSlug(e.target.value.toLowerCase().replace(/\s+/g, "-"))}
                className="flex-1 px-4 py-2.5 rounded-xl border border-border bg-background text-foreground font-mono text-sm"
                placeholder="例如：ai-automation-guide"
              />
              {formSlug && (
                <span className="text-xs text-muted-foreground self-center whitespace-nowrap">
                  {PUBLIC_DOMAIN}/articles/{formSlug}
                </span>
              )}
            </div>
            <p className="text-xs text-muted-foreground mt-1">設定後可產生公開分享連結（僅限英文、數字、連字號）</p>
          </div>
          <div className="flex items-center gap-6">
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={formPinned} onChange={(e) => setFormPinned(e.target.checked)} className="rounded" />
              置頂
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={formPublished} onChange={(e) => setFormPublished(e.target.checked)} className="rounded" />
              發布
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={formShareable} onChange={(e) => setFormShareable(e.target.checked)} className="rounded" disabled={!formSlug} />
              <Share2 className="w-3.5 h-3.5" />
              允許公開分享
            </label>
          </div>
          <div className="flex gap-3">
            <BeautifulButton variant="primary" size="sm" className="gap-2" onClick={handleSave} disabled={saving}>
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
              {editingId ? "儲存修改" : "發布公告"}
            </BeautifulButton>
            <BeautifulButton variant="outline" size="sm" onClick={resetForm}>取消</BeautifulButton>
          </div>
        </div>
      )}

      <div className="space-y-3">
        {announcements.map((a) => (
          <div
            key={a.id}
            className={`bg-white rounded-2xl p-5 border ${a.pinned ? "border-amber-300" : "border-border"} ${!a.published ? "opacity-60" : ""}`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <CategoryBadge category={a.category || "announcement"} />
                  {a.pinned && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-700 text-xs font-medium">
                      <Pin className="w-3 h-3" />
                      置頂
                    </span>
                  )}
                  {!a.published && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-gray-100 text-gray-600 text-xs font-medium">
                      <EyeOff className="w-3 h-3" />
                      未發布
                    </span>
                  )}
                  {a.shareable && a.slug && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-green-100 text-green-700 text-xs font-medium">
                      <Share2 className="w-3 h-3" />
                      可分享
                    </span>
                  )}
                  <h3 className="text-base font-bold text-foreground">{a.title}</h3>
                </div>
                <p className="text-sm text-muted-foreground mt-1 line-clamp-2 whitespace-pre-wrap">{a.content}</p>
                <p className="text-xs text-muted-foreground/60 mt-2">
                  {new Date(a.createdAt).toLocaleString("zh-TW")}
                </p>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                {a.shareable && a.slug && (
                  <button
                    onClick={() => {
                      navigator.clipboard.writeText(`${PUBLIC_DOMAIN}/articles/${a.slug}`);
                      setCopiedSlug(a.slug!);
                      setTimeout(() => setCopiedSlug(null), 2000);
                    }}
                    className="p-2 rounded-lg hover:bg-muted transition-colors"
                    title="複製分享連結"
                  >
                    {copiedSlug === a.slug ? <Check className="w-4 h-4 text-green-600" /> : <Copy className="w-4 h-4 text-primary" />}
                  </button>
                )}
                <button onClick={() => togglePin(a)} className="p-2 rounded-lg hover:bg-muted transition-colors" title={a.pinned ? "取消置頂" : "置頂"}>
                  {a.pinned ? <PinOff className="w-4 h-4 text-amber-600" /> : <Pin className="w-4 h-4 text-muted-foreground" />}
                </button>
                <button onClick={() => togglePublish(a)} className="p-2 rounded-lg hover:bg-muted transition-colors" title={a.published ? "取消發布" : "發布"}>
                  {a.published ? <Eye className="w-4 h-4 text-green-600" /> : <EyeOff className="w-4 h-4 text-muted-foreground" />}
                </button>
                <button onClick={() => startEdit(a)} className="p-2 rounded-lg hover:bg-muted transition-colors">
                  <Pencil className="w-4 h-4 text-muted-foreground" />
                </button>
                <button onClick={() => handleDelete(a.id)} className="p-2 rounded-lg hover:bg-red-50 transition-colors">
                  <Trash2 className="w-4 h-4 text-red-500" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
