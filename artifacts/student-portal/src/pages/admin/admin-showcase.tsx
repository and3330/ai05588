import React from "react";
import { motion } from "framer-motion";
import {
  Globe,
  Plus,
  Loader2,
  Trash2,
  CheckCircle2,
  XCircle,
  Star,
  ExternalLink,
  Edit2,
  Save,
  X,
  Camera,
  ImagePlus,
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


export default function AdminShowcase() {
  const [websites, setWebsites] = React.useState<ShowcaseWebsite[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [showForm, setShowForm] = React.useState(false);
  const [editingId, setEditingId] = React.useState<number | null>(null);
  const [form, setForm] = React.useState({ url: "", title: "", description: "" });
  const [uploadingId, setUploadingId] = React.useState<number | null>(null);

  const handleUploadImage = async (id: number, file: File) => {
    if (!["image/jpeg", "image/png", "image/webp", "image/gif"].includes(file.type)) {
      alert("只能上傳 JPG、PNG、WebP 或 GIF 圖片");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      alert("圖片大小不可超過 10MB");
      return;
    }
    setUploadingId(id);
    try {
      const { blob, contentType } = await compressImage(file);
      const uploadRes = await fetch(`/api/showcase-websites/upload-image`, {
        method: "POST",
        headers: { "Content-Type": contentType },
        credentials: "include",
        body: blob,
      });
      const uploadData = await uploadRes.json();
      if (!uploadRes.ok) throw new Error(uploadData.error || "上傳失敗");
      await fetch(`/api/admin/showcase-websites/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ screenshotUrl: uploadData.url }),
      });
      fetchWebsites();
    } catch (err: any) {
      alert(err.message || "上傳失敗");
    } finally {
      setUploadingId(null);
    }
  };

  const fetchWebsites = () => {
    setLoading(true);
    fetch(`/api/admin/showcase-websites`, { credentials: "include" })
      .then((r) => {
        if (!r.ok) throw new Error("載入失敗");
        return r.json();
      })
      .then((data) => { if (Array.isArray(data)) setWebsites(data); })
      .catch(console.error)
      .finally(() => setLoading(false));
  };

  React.useEffect(fetchWebsites, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch(`/api/admin/showcase-websites`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ ...form, type: "official" }),
    });
    if (res.ok) {
      setShowForm(false);
      setForm({ url: "", title: "", description: "" });
      fetchWebsites();
    }
  };

  const handleApprove = async (id: number, approved: boolean) => {
    await fetch(`/api/admin/showcase-websites/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ approved }),
    });
    fetchWebsites();
  };

  const handleFeatured = async (id: number, featured: boolean) => {
    await fetch(`/api/admin/showcase-websites/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ featured }),
    });
    fetchWebsites();
  };

  const handleDelete = async (id: number) => {
    if (!confirm("確定要刪除此網頁？")) return;
    await fetch(`/api/admin/showcase-websites/${id}`, {
      method: "DELETE",
      credentials: "include",
    });
    fetchWebsites();
  };

  const handleSaveEdit = async (id: number) => {
    await fetch(`/api/admin/showcase-websites/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(form),
    });
    setEditingId(null);
    setForm({ url: "", title: "", description: "" });
    fetchWebsites();
  };

  const startEdit = (site: ShowcaseWebsite) => {
    setEditingId(site.id);
    setForm({ url: site.url, title: site.title, description: site.description || "" });
  };

  const [recapturing, setRecapturing] = React.useState<number | null>(null);
  const handleRecapture = async (id: number) => {
    setRecapturing(id);
    try {
      await fetch(`/api/admin/showcase-websites/${id}/screenshot`, {
        method: "POST",
        credentials: "include",
      });
      fetchWebsites();
    } catch (err) {
      console.error(err);
    } finally {
      setRecapturing(null);
    }
  };

  const pendingCount = websites.filter((w) => !w.approved).length;

  return (
    <div className="max-w-5xl mx-auto px-4 py-8">
      <div className="flex items-center justify-between mb-8">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 bg-primary/10 rounded-2xl flex items-center justify-center">
            <Globe className="w-6 h-6 text-primary" />
          </div>
          <div>
            <h1 className="text-2xl font-display font-bold text-foreground">夥伴網頁管理</h1>
            <p className="text-sm text-muted-foreground">
              管理官方推薦網頁和學員提交的作品
              {pendingCount > 0 && (
                <span className="ml-2 px-2 py-0.5 bg-amber-100 text-amber-700 rounded-full text-xs font-medium">
                  {pendingCount} 個待審核
                </span>
              )}
            </p>
          </div>
        </div>
        <BeautifulButton variant="primary" onClick={() => setShowForm(!showForm)}>
          <Plus className="w-4 h-4 mr-1.5" />
          新增官方網頁
        </BeautifulButton>
      </div>

      {showForm && (
        <motion.form
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          onSubmit={handleCreate}
          className="bg-muted/30 rounded-2xl border border-border/50 p-6 mb-6 space-y-3"
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium mb-1">網址 *</label>
              <input
                type="url"
                value={form.url}
                onChange={(e) => setForm({ ...form, url: e.target.value })}
                placeholder="https://example.com"
                required
                className="w-full px-3 py-2 bg-white border border-border rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">名稱 *</label>
              <input
                type="text"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="網站名稱"
                required
                className="w-full px-3 py-2 bg-white border border-border rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">簡介</label>
            <textarea
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="網站簡介..."
              rows={2}
              className="w-full px-3 py-2 bg-white border border-border rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 resize-none"
            />
          </div>
          <div className="flex gap-2">
            <BeautifulButton type="submit" variant="primary" size="sm">新增</BeautifulButton>
            <BeautifulButton type="button" variant="ghost" size="sm" onClick={() => setShowForm(false)}>取消</BeautifulButton>
          </div>
        </motion.form>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-8 h-8 text-primary animate-spin" />
        </div>
      ) : websites.length === 0 ? (
        <div className="text-center py-20 text-muted-foreground">尚無任何網頁</div>
      ) : (
        <div className="space-y-3">
          {websites.map((site) => (
            <div
              key={site.id}
              className={`bg-white rounded-xl border p-4 ${
                !site.approved ? "border-amber-200 bg-amber-50/30" : "border-border/50"
              }`}
            >
              {editingId === site.id ? (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <input
                      type="url"
                      value={form.url}
                      onChange={(e) => setForm({ ...form, url: e.target.value })}
                      className="px-3 py-2 border border-border rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
                    />
                    <input
                      type="text"
                      value={form.title}
                      onChange={(e) => setForm({ ...form, title: e.target.value })}
                      className="px-3 py-2 border border-border rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
                    />
                  </div>
                  <textarea
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    rows={2}
                    className="w-full px-3 py-2 border border-border rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 resize-none"
                  />
                  <div className="flex gap-2">
                    <BeautifulButton size="sm" variant="primary" onClick={() => handleSaveEdit(site.id)}>
                      <Save className="w-3.5 h-3.5 mr-1" />儲存
                    </BeautifulButton>
                    <BeautifulButton size="sm" variant="ghost" onClick={() => setEditingId(null)}>
                      <X className="w-3.5 h-3.5 mr-1" />取消
                    </BeautifulButton>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-4">
                  <div className="w-28 flex-shrink-0 hidden sm:block">
                    {site.screenshotUrl ? (
                      <img
                        src={site.screenshotUrl}
                        alt={site.title}
                        loading="lazy"
                        className="w-28 h-[70px] object-cover object-top rounded-lg border border-border/50"
                      />
                    ) : (
                      <div className="w-28 h-[70px] rounded-lg border border-border/50 bg-muted flex items-center justify-center">
                        <Globe className="w-5 h-5 text-muted-foreground/40" />
                      </div>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <h3 className="font-semibold text-sm truncate">{site.title}</h3>
                      <span className={`text-xs px-1.5 py-0.5 rounded-full ${
                        site.type === "official"
                          ? "bg-primary/10 text-primary"
                          : "bg-emerald-50 text-emerald-700"
                      }`}>
                        {site.type === "official" ? "官方" : "學員"}
                      </span>
                      {site.featured && (
                        <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                      )}
                      {!site.approved && (
                        <span className="text-xs px-1.5 py-0.5 bg-amber-100 text-amber-700 rounded-full">待審核</span>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground truncate">{site.url}</p>
                    {site.userName && site.type === "student" && (
                      <p className="text-xs text-muted-foreground mt-0.5">提交者：{site.userName}</p>
                    )}
                    {site.description && (
                      <p className="text-xs text-muted-foreground mt-1 line-clamp-1">{site.description}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 flex-shrink-0">
                    <a href={site.url} target="_blank" rel="noopener noreferrer">
                      <BeautifulButton size="sm" variant="ghost">
                        <ExternalLink className="w-3.5 h-3.5" />
                      </BeautifulButton>
                    </a>
                    <BeautifulButton size="sm" variant="ghost" onClick={() => startEdit(site)}>
                      <Edit2 className="w-3.5 h-3.5" />
                    </BeautifulButton>
                    <BeautifulButton
                      size="sm"
                      variant="ghost"
                      onClick={() => handleRecapture(site.id)}
                      disabled={recapturing === site.id}
                      title="重新擷取縮圖"
                    >
                      {recapturing === site.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Camera className="w-3.5 h-3.5" />
                      )}
                    </BeautifulButton>
                    <label title="上傳縮圖" className="inline-flex">
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/gif"
                        className="hidden"
                        disabled={uploadingId === site.id}
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          e.target.value = "";
                          if (file) handleUploadImage(site.id, file);
                        }}
                      />
                      <span className="inline-flex items-center justify-center h-8 px-2.5 rounded-lg text-sm hover:bg-muted cursor-pointer">
                        {uploadingId === site.id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <ImagePlus className="w-3.5 h-3.5" />
                        )}
                      </span>
                    </label>
                    {!site.approved ? (
                      <BeautifulButton size="sm" variant="primary" onClick={() => handleApprove(site.id, true)}>
                        <CheckCircle2 className="w-3.5 h-3.5 mr-1" />通過
                      </BeautifulButton>
                    ) : (
                      <BeautifulButton size="sm" variant="ghost" onClick={() => handleApprove(site.id, false)}>
                        <XCircle className="w-3.5 h-3.5" />
                      </BeautifulButton>
                    )}
                    <BeautifulButton
                      size="sm"
                      variant="ghost"
                      onClick={() => handleFeatured(site.id, !site.featured)}
                    >
                      <Star className={`w-3.5 h-3.5 ${site.featured ? "text-amber-500 fill-amber-500" : ""}`} />
                    </BeautifulButton>
                    <BeautifulButton size="sm" variant="ghost" onClick={() => handleDelete(site.id)}>
                      <Trash2 className="w-3.5 h-3.5 text-red-500" />
                    </BeautifulButton>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
