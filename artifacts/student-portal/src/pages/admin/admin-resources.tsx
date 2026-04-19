import React from "react";
import { Link } from "wouter";
import { useGetMe } from "@workspace/api-client-react";
import { ArrowLeft, Loader2, FileDown, Plus, Pencil, Trash2, Eye, EyeOff, Coins, Upload, Link2, FileText } from "lucide-react";
import { BeautifulButton } from "@/components/ui/beautiful-button";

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
  published: boolean;
  createdAt: string;
}

const categoryLabels: Record<string, string> = {
  template: "模板",
  file: "檔案",
  link: "連結",
  text: "文字",
};

export default function AdminResources() {
  const { data: user } = useGetMe();
  const [resources, setResources] = React.useState<Resource[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [showForm, setShowForm] = React.useState(false);
  const [editingId, setEditingId] = React.useState<number | null>(null);
  const [formTitle, setFormTitle] = React.useState("");
  const [formDescription, setFormDescription] = React.useState("");
  const [formCategory, setFormCategory] = React.useState("template");
  const [formCreditCost, setFormCreditCost] = React.useState(0);
  const [formExternalUrl, setFormExternalUrl] = React.useState("");
  const [formPublished, setFormPublished] = React.useState(true);
  const [formFileUrl, setFormFileUrl] = React.useState("");
  const [formFileName, setFormFileName] = React.useState("");
  const [formFileSize, setFormFileSize] = React.useState(0);
  const [formTextContent, setFormTextContent] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  const [uploading, setUploading] = React.useState(false);

  const fetchData = async () => {
    try {
      const res = await fetch("/api/admin/resources", { credentials: "include" });
      const data = await res.json();
      setResources(data);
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
    setFormDescription("");
    setFormCategory("template");
    setFormCreditCost(0);
    setFormExternalUrl("");
    setFormTextContent("");
    setFormPublished(true);
    setFormFileUrl("");
    setFormFileName("");
    setFormFileSize(0);
  };

  const startEdit = (r: Resource) => {
    setEditingId(r.id);
    setFormTitle(r.title);
    setFormDescription(r.description || "");
    setFormCategory(r.category);
    setFormCreditCost(r.creditCost);
    setFormExternalUrl(r.externalUrl || "");
    setFormTextContent(r.textContent || "");
    setFormPublished(r.published);
    setFormFileUrl(r.fileUrl || "");
    setFormFileName(r.fileName || "");
    setFormFileSize(r.fileSize || 0);
    setShowForm(true);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 200 * 1024 * 1024) {
      alert("檔案大小不可超過 200MB");
      return;
    }
    setUploading(true);
    try {
      const res = await fetch(
        `/api/storage/bunny/upload?name=${encodeURIComponent(file.name)}`,
        {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": file.type || "application/octet-stream" },
          body: file,
        },
      );
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || "上傳失敗");
        return;
      }
      setFormFileUrl(data.url);
      setFormFileName(file.name);
      setFormFileSize(file.size);
    } catch (err) {
      console.error("Upload error:", err);
      alert("上傳失敗，請檢查網路連線後再試");
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async () => {
    if (!formTitle.trim()) return;
    setSaving(true);
    try {
      const url = editingId ? `/api/admin/resources/${editingId}` : "/api/admin/resources";
      const method = editingId ? "PUT" : "POST";
      await fetch(url, {
        method,
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: formTitle,
          description: formDescription || null,
          category: formCategory,
          textContent: formTextContent || null,
          fileUrl: formFileUrl || null,
          fileName: formFileName || null,
          fileSize: formFileSize || null,
          externalUrl: formExternalUrl || null,
          creditCost: formCreditCost,
          published: formPublished,
        }),
      });
      resetForm();
      fetchData();
    } catch (e) {
      console.error(e);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm("確定要刪除這個資源嗎？")) return;
    try {
      await fetch(`/api/admin/resources/${id}`, { method: "DELETE", credentials: "include" });
      fetchData();
    } catch (e) {
      console.error(e);
    }
  };

  const togglePublish = async (r: Resource) => {
    await fetch(`/api/admin/resources/${r.id}`, {
      method: "PUT",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ published: !r.published }),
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
              <FileDown className="w-6 h-6 text-primary" />
              資源下載管理
            </h1>
            <p className="text-sm text-muted-foreground">共 {resources.length} 個資源</p>
          </div>
        </div>
        <BeautifulButton variant="primary" size="sm" className="gap-2" onClick={() => { resetForm(); setShowForm(true); }}>
          <Plus className="w-4 h-4" />
          新增資源
        </BeautifulButton>
      </div>

      {showForm && (
        <div className="bg-white border border-border rounded-2xl p-6 space-y-4">
          <h3 className="text-lg font-bold text-foreground">
            {editingId ? "編輯資源" : "新增資源"}
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-foreground mb-1">標題</label>
              <input
                type="text"
                value={formTitle}
                onChange={(e) => setFormTitle(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-border bg-background text-foreground"
                placeholder="資源標題"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-foreground mb-1">類型</label>
              <select
                value={formCategory}
                onChange={(e) => setFormCategory(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-border bg-background text-foreground"
              >
                <option value="template">模板</option>
                <option value="file">檔案</option>
                <option value="link">連結</option>
                <option value="text">文字</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-foreground mb-1">說明</label>
            <textarea
              value={formDescription}
              onChange={(e) => setFormDescription(e.target.value)}
              rows={3}
              className="w-full px-4 py-2.5 rounded-xl border border-border bg-background text-foreground resize-y"
              placeholder="資源說明..."
            />
          </div>

          {formCategory === "link" ? (
            <div>
              <label className="block text-sm font-medium text-foreground mb-1">外部連結</label>
              <div className="flex items-center gap-2">
                <Link2 className="w-4 h-4 text-muted-foreground shrink-0" />
                <input
                  type="url"
                  value={formExternalUrl}
                  onChange={(e) => setFormExternalUrl(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-border bg-background text-foreground"
                  placeholder="https://..."
                />
              </div>
            </div>
          ) : formCategory === "text" ? (
            <div>
              <label className="block text-sm font-medium text-foreground mb-1">
                <span className="flex items-center gap-1"><FileText className="w-4 h-4" /> 文字內容</span>
              </label>
              <textarea
                value={formTextContent}
                onChange={(e) => setFormTextContent(e.target.value)}
                rows={10}
                className="w-full px-4 py-2.5 rounded-xl border border-border bg-background text-foreground resize-y font-mono text-sm"
                placeholder="貼上文字內容，學員可以直接複製..."
              />
              <p className="text-xs text-muted-foreground mt-1">
                學員看到這個資源時，會顯示文字內容並提供一鍵複製按鈕
              </p>
            </div>
          ) : (
            <div>
              <label className="block text-sm font-medium text-foreground mb-1">上傳檔案</label>
              <div className="flex items-center gap-3">
                <label className="cursor-pointer inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-dashed border-border bg-muted/30 hover:bg-muted transition-colors text-sm">
                  <Upload className="w-4 h-4" />
                  {uploading ? "上傳中..." : "選擇檔案"}
                  <input type="file" className="hidden" onChange={handleFileUpload} disabled={uploading} />
                </label>
                {formFileName && (
                  <span className="text-sm text-muted-foreground">{formFileName}</span>
                )}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-foreground mb-1">
                <span className="flex items-center gap-1"><Coins className="w-4 h-4" /> 所需積分</span>
              </label>
              <input
                type="number"
                min={0}
                value={formCreditCost}
                onChange={(e) => setFormCreditCost(Number(e.target.value))}
                className="w-full px-4 py-2.5 rounded-xl border border-border bg-background text-foreground"
                placeholder="0 = 免費"
              />
              <p className="text-xs text-muted-foreground mt-1">設定 0 為免費下載</p>
            </div>
            <div className="flex items-end pb-2">
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={formPublished} onChange={(e) => setFormPublished(e.target.checked)} className="rounded" />
                發布（學員可見）
              </label>
            </div>
          </div>

          <div className="flex gap-3">
            <BeautifulButton variant="primary" size="sm" className="gap-2" onClick={handleSave} disabled={saving}>
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
              {editingId ? "儲存修改" : "新增資源"}
            </BeautifulButton>
            <BeautifulButton variant="outline" size="sm" onClick={resetForm}>取消</BeautifulButton>
          </div>
        </div>
      )}

      <div className="space-y-3">
        {resources.map((r) => (
          <div
            key={r.id}
            className={`bg-white rounded-2xl p-5 border border-border ${!r.published ? "opacity-60" : ""}`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="inline-flex items-center px-2 py-0.5 rounded-lg bg-primary/10 text-primary text-xs font-medium">
                    {categoryLabels[r.category] || r.category}
                  </span>
                  {!r.published && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-gray-100 text-gray-600 text-xs font-medium">
                      <EyeOff className="w-3 h-3" />
                      未發布
                    </span>
                  )}
                  <h3 className="text-base font-bold text-foreground">{r.title}</h3>
                </div>
                {r.description && (
                  <p className="text-sm text-muted-foreground mt-1 line-clamp-2">{r.description}</p>
                )}
                <div className="flex items-center gap-4 mt-2 text-xs text-muted-foreground">
                  {r.fileName && <span>{r.fileName}</span>}
                  {r.externalUrl && <span className="truncate max-w-xs">{r.externalUrl}</span>}
                  {r.category === "text" && r.textContent && (
                    <span className="truncate max-w-xs">文字內容：{r.textContent.slice(0, 50)}...</span>
                  )}
                  <span>{r.downloadCount} 次下載</span>
                  <span className="inline-flex items-center gap-1">
                    <Coins className="w-3 h-3" />
                    {r.creditCost > 0 ? `${r.creditCost} 積分` : "免費"}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button onClick={() => togglePublish(r)} className="p-2 rounded-lg hover:bg-muted transition-colors" title={r.published ? "取消發布" : "發布"}>
                  {r.published ? <Eye className="w-4 h-4 text-green-600" /> : <EyeOff className="w-4 h-4 text-muted-foreground" />}
                </button>
                <button onClick={() => startEdit(r)} className="p-2 rounded-lg hover:bg-muted transition-colors">
                  <Pencil className="w-4 h-4 text-muted-foreground" />
                </button>
                <button onClick={() => handleDelete(r.id)} className="p-2 rounded-lg hover:bg-red-50 transition-colors">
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
