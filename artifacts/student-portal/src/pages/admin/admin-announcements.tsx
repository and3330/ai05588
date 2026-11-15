import React from "react";
import { Link } from "wouter";
import { useGetMe } from "@workspace/api-client-react";
import { ArrowLeft, Loader2, Megaphone, Plus, Pencil, Trash2, Pin, PinOff, Eye, EyeOff, BookOpen, Share2, Link2, Copy, Check } from "lucide-react";
import { BeautifulButton } from "@/components/ui/beautiful-button";
import { RichContentEditor } from "@/components/announcements/rich-content-editor";
import { AnnouncementEditorModes, type EditorMode } from "@/components/announcements/editor-modes";
import { type ContentFormat, textToHtml, htmlToText, stripHtmlPreview, RICH_PROSE_CLASS } from "@/components/announcements/announcement-content";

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
  contentFormat?: ContentFormat;
  category: CategoryValue;
  slug?: string | null;
  coverImageUrl?: string | null;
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
  const [formCover, setFormCover] = React.useState("");
  const [coverBusy, setCoverBusy] = React.useState(false);
  const [coverError, setCoverError] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [editorMode, setEditorMode] = React.useState<EditorMode>("text");
  const [editorKey, setEditorKey] = React.useState(0);
  const [previewHtml, setPreviewHtml] = React.useState<string | null>(null);
  const [previewChanged, setPreviewChanged] = React.useState(false);
  const [previewLoading, setPreviewLoading] = React.useState(false);
  const formFormat: ContentFormat = editorMode === "text" ? "text" : "html";

  const switchMode = (next: EditorMode) => {
    if (next === editorMode) return;
    setPreviewHtml(null);
    if (editorMode === "text") {
      setFormContent(textToHtml(formContent));
    } else if (next === "text") {
      if (formContent.trim() && !confirm("切換為純文字會移除所有格式（標題、粗體、圖片與影片會轉為網址）。確定要轉換嗎？")) return;
      setFormContent(htmlToText(formContent));
    }
    if (next === "rich") setEditorKey((k) => k + 1);
    setEditorMode(next);
  };

  const runPreview = async () => {
    setPreviewLoading(true);
    try {
      const res = await fetch("/api/admin/announcements/preview", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: formContent }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { alert(data.message || "預覽失敗"); return; }
      setPreviewHtml(data.content ?? "");
      setPreviewChanged(!!data.changed);
    } catch (e) {
      console.error(e);
      alert("預覽失敗，請稍後再試");
    } finally {
      setPreviewLoading(false);
    }
  };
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
    setFormCover("");
    setCoverError(null);
    setEditorMode("text");
    setPreviewHtml(null);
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
    setFormCover(a.coverImageUrl || "");
    setCoverError(null);
    setEditorMode(a.contentFormat === "html" ? "rich" : "text");
    setEditorKey((k) => k + 1);
    setPreviewHtml(null);
    setShowForm(true);
  };

  // Cover upload goes through the same admin image endpoint the editor uses for pictures in the text.
  const uploadCover = async (file: File | undefined) => {
    if (!file) return;
    setCoverError(null);
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) { setCoverError("請選擇 JPG、PNG 或 WebP 圖片。"); return; }
    if (file.size > 5 * 1024 * 1024) { setCoverError("圖片請小於 5MB。"); return; }
    setCoverBusy(true);
    try {
      const res = await fetch("/api/admin/announcements/images", { method: "POST", headers: { "Content-Type": file.type }, credentials: "include", body: file });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.url) throw new Error(data.message || "上傳失敗");
      setFormCover(data.url);
    } catch (e) {
      setCoverError(e instanceof Error ? e.message : "上傳失敗");
    } finally {
      setCoverBusy(false);
    }
  };

  const handleSave = async () => {
    const isEmpty = formFormat === "html" ? !stripHtmlPreview(formContent) && !/<(img|iframe)\b/i.test(formContent) : !formContent.trim();
    if (!formTitle.trim() || isEmpty) return;
    setSaving(true);
    try {
      const url = editingId ? `/api/admin/announcements/${editingId}` : "/api/admin/announcements";
      const method = editingId ? "PUT" : "POST";
      const res = await fetch(url, {
        method,
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: formTitle, content: formContent, contentFormat: formFormat, category: formCategory, pinned: formPinned, published: formPublished, slug: formSlug || null, shareable: formShareable, coverImageUrl: formCover.trim() || null }),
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
            <div className="flex items-center justify-between gap-3 flex-wrap mb-1.5">
              <label className="block text-sm font-medium text-foreground">內容</label>
              <AnnouncementEditorModes mode={editorMode} onChange={switchMode} />
            </div>
            {editorMode === "text" && (
              <>
                <textarea
                  value={formContent}
                  onChange={(e) => setFormContent(e.target.value)}
                  rows={6}
                  className="w-full px-4 py-2.5 rounded-xl border border-border bg-background text-foreground resize-y"
                  placeholder="公告內容...&#10;&#10;貼上 Vimeo 連結會自動顯示影片播放器&#10;例：https://vimeo.com/123456789"
                />
                <p className="text-xs text-muted-foreground mt-1">貼上 Vimeo 連結（如 https://vimeo.com/123456789）會自動嵌入影片播放器</p>
              </>
            )}
            {editorMode === "rich" && (
              <RichContentEditor key={editorKey} value={formContent} onChange={setFormContent} className={RICH_PROSE_CLASS} />
            )}
            {editorMode === "html" && (
              <textarea
                value={formContent}
                onChange={(e) => setFormContent(e.target.value)}
                rows={12}
                spellCheck={false}
                className="w-full px-4 py-2.5 rounded-xl border border-border bg-background text-foreground resize-y font-mono text-xs"
                placeholder="<h2>標題</h2>&#10;<p>內容...</p>"
              />
            )}
            {editorMode !== "text" && (
              <div className="mt-2 space-y-2">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <p className="text-xs text-muted-foreground">影片僅支援 YouTube（隱私模式）與 Bunny Stream 嵌入；儲存時伺服器會清理不安全的 HTML。</p>
                  <button type="button" onClick={runPreview} disabled={previewLoading} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border text-xs font-medium hover:bg-muted transition-colors disabled:opacity-50">
                    {previewLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Eye className="w-3.5 h-3.5" />}
                    {previewHtml !== null ? "重新預覽" : "預覽學員看到的樣子"}
                  </button>
                </div>
                {previewHtml !== null && (
                  <div className="rounded-xl border border-dashed border-primary/30 bg-primary/[0.03] p-4">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-semibold text-primary">學員端預覽（伺服器清理後）</span>
                      <button type="button" onClick={() => setPreviewHtml(null)} className="text-xs text-muted-foreground hover:text-foreground">關閉</button>
                    </div>
                    {previewChanged && (
                      <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 mb-3">內容已被淨化修改，請確認下方結果；儲存時也會套用相同清理規則。</p>
                    )}
                    {previewHtml ? (
                      <div className={RICH_PROSE_CLASS} dangerouslySetInnerHTML={{ __html: previewHtml }} />
                    ) : (
                      <p className="text-sm text-muted-foreground">（內容為空）</p>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
          <div>
            <label htmlFor="article-cover" className="block text-sm font-medium text-foreground mb-1">封面圖</label>
            <div className="flex items-center gap-2">
              {formCover && <img src={formCover} alt="" className="h-12 w-20 shrink-0 rounded-lg border border-border object-cover" />}
              <input
                id="article-cover"
                type="url"
                value={formCover}
                onChange={(e) => setFormCover(e.target.value)}
                className="min-w-0 flex-1 px-4 py-2.5 rounded-xl border border-border bg-background text-foreground text-sm"
                placeholder="上傳圖片，或貼上 https 圖片網址"
                data-testid="input-article-cover"
              />
              <label className={`shrink-0 cursor-pointer rounded-xl border border-border px-3 py-2.5 text-sm font-medium hover:bg-muted ${coverBusy ? "pointer-events-none opacity-60" : ""}`} data-testid="button-upload-article-cover">
                {coverBusy ? "上傳中…" : "上傳"}
                <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => { void uploadCover(e.target.files?.[0]); e.target.value = ""; }} />
              </label>
              {formCover && <button type="button" onClick={() => setFormCover("")} className="shrink-0 rounded-xl px-3 py-2.5 text-sm font-medium text-muted-foreground hover:bg-muted">移除</button>}
            </div>
            {coverError && <p role="alert" className="mt-1 text-xs text-red-600">{coverError}</p>}
            <p className="text-xs text-muted-foreground mt-1">會顯示在網站首頁「最新知識」的文章卡片上，建議 16:9 橫圖。沒放的話，會用內文第一張圖。</p>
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
            <p className="text-xs text-muted-foreground mt-1">知識文章公開時，留白會自動產生網址。也可自訂英文、數字與連字號。</p>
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
              <input type="checkbox" checked={formShareable} onChange={(e) => {
                setFormShareable(e.target.checked);
                if (e.target.checked && formCategory === "knowledge") setFormPublished(true);
              }} className="rounded" disabled={formCategory !== "knowledge" && !formSlug} />
              <Share2 className="w-3.5 h-3.5" />
              {formCategory === "knowledge" ? "公開到網站 AI 知識庫" : "允許公開分享"}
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
                <p className="text-sm text-muted-foreground mt-1 line-clamp-2 whitespace-pre-wrap">{a.contentFormat === "html" ? stripHtmlPreview(a.content) : a.content}</p>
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
