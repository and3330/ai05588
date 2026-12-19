import React from "react";
import { Link } from "wouter";
import { useGetMe } from "@workspace/api-client-react";
import {
  ArrowLeft, Loader2, Brain, Plus, Pencil, Trash2, Search, RefreshCw,
  Database, FileText, Zap, ChevronDown, ChevronUp, X, Check, AlertCircle,
  Upload
} from "lucide-react";

const CATEGORIES = [
  { value: "general", label: "一般知識", icon: "📋", color: "bg-gray-100 text-gray-700" },
  { value: "course", label: "課程內容", icon: "📚", color: "bg-purple-100 text-purple-700" },
  { value: "pricing", label: "價格方案", icon: "💰", color: "bg-green-100 text-green-700" },
  { value: "faq", label: "常見問答", icon: "❓", color: "bg-blue-100 text-blue-700" },
  { value: "policy", label: "政策條款", icon: "📜", color: "bg-amber-100 text-amber-700" },
  { value: "teacher", label: "講師資訊", icon: "👨‍🏫", color: "bg-pink-100 text-pink-700" },
  { value: "feature", label: "功能說明", icon: "⚙️", color: "bg-cyan-100 text-cyan-700" },
  { value: "promotion", label: "活動優惠", icon: "🎉", color: "bg-orange-100 text-orange-700" },
];

interface KBItem {
  id: number;
  category: string;
  title: string;
  content: string;
  tokenCount: number;
  hasEmbedding: boolean;
  createdAt: string;
  updatedAt: string;
}

interface Stats {
  totalEntries: number;
  embeddedCount: number;
  totalTokens: number;
  categories: Record<string, number>;
}

function CategoryBadge({ category }: { category: string }) {
  const cat = CATEGORIES.find((c) => c.value === category) || CATEGORIES[0];
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${cat.color}`}>
      {cat.icon} {cat.label}
    </span>
  );
}

export default function AdminKnowledgeBase() {
  const { data: user } = useGetMe();
  const [items, setItems] = React.useState<KBItem[]>([]);
  const [stats, setStats] = React.useState<Stats | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [search, setSearch] = React.useState("");
  const [categoryFilter, setCategoryFilter] = React.useState("all");
  const [showForm, setShowForm] = React.useState(false);
  const [editingId, setEditingId] = React.useState<number | null>(null);
  const [formCategory, setFormCategory] = React.useState("general");
  const [formTitle, setFormTitle] = React.useState("");
  const [formContent, setFormContent] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  const [regeneratingId, setRegeneratingId] = React.useState<number | null>(null);
  const [expandedId, setExpandedId] = React.useState<number | null>(null);
  const [successMsg, setSuccessMsg] = React.useState<string | null>(null);
  const [showUpload, setShowUpload] = React.useState(false);
  const [uploadLessonNum, setUploadLessonNum] = React.useState("1");
  const [uploadLessonTitle, setUploadLessonTitle] = React.useState("");
  const [uploadFile, setUploadFile] = React.useState<File | null>(null);
  const [uploading, setUploading] = React.useState(false);
  const [uploadProgress, setUploadProgress] = React.useState("");
  const [batchRegenerating, setBatchRegenerating] = React.useState(false);

  const fetchData = React.useCallback(async () => {
    try {
      const [itemsRes, statsRes] = await Promise.all([
        fetch("/api/admin/knowledge-base", { credentials: "include" }),
        fetch("/api/admin/knowledge-base/stats", { credentials: "include" }),
      ]);
      if (itemsRes.ok) setItems(await itemsRes.json());
      if (statsRes.ok) setStats(await statsRes.json());
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    fetchData();
  }, [fetchData]);

  if (user?.role !== "admin" && user?.role !== "sub_admin") {
    return <div className="text-center py-20 text-muted-foreground">沒有權限</div>;
  }

  const resetForm = () => {
    setFormCategory("general");
    setFormTitle("");
    setFormContent("");
    setEditingId(null);
    setShowForm(false);
  };

  const startEdit = (item: KBItem) => {
    setFormCategory(item.category);
    setFormTitle(item.title);
    setFormContent(item.content);
    setEditingId(item.id);
    setShowForm(true);
  };

  const handleSave = async () => {
    if (!formTitle.trim() || !formContent.trim()) return;
    setSaving(true);
    try {
      const url = editingId
        ? `/api/admin/knowledge-base/${editingId}`
        : "/api/admin/knowledge-base";
      const res = await fetch(url, {
        method: editingId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          category: formCategory,
          title: formTitle.trim(),
          content: formContent.trim(),
        }),
      });
      if (res.ok) {
        setSuccessMsg(editingId ? "已更新並重新生成向量" : "已新增並生成向量");
        setTimeout(() => setSuccessMsg(null), 3000);
        resetForm();
        fetchData();
      }
    } catch (e) {
      console.error(e);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm("確定要刪除這筆知識？")) return;
    try {
      const res = await fetch(`/api/admin/knowledge-base/${id}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (res.ok) fetchData();
    } catch (e) {
      console.error(e);
    }
  };

  const handleRegenerate = async (id: number) => {
    setRegeneratingId(id);
    try {
      const res = await fetch(`/api/admin/knowledge-base/${id}/regenerate-embedding`, {
        method: "POST",
        credentials: "include",
      });
      if (res.ok) {
        setSuccessMsg("向量已重新生成");
        setTimeout(() => setSuccessMsg(null), 3000);
        fetchData();
      }
    } catch (e) {
      console.error(e);
    } finally {
      setRegeneratingId(null);
    }
  };

  const handleBatchRegenerate = async () => {
    if (!window.confirm(`確定要批次生成所有 ${stats?.totalEntries || 0} 筆資料的向量嗎？這可能需要幾分鐘時間。`)) return;
    setBatchRegenerating(true);
    setSuccessMsg("批次生成向量中，請稍候...");
    try {
      const res = await fetch("/api/admin/knowledge-base/batch-regenerate-embeddings", {
        method: "POST",
        credentials: "include",
      });
      const data = await res.json();
      if (res.ok) {
        setSuccessMsg(data.message);
        setTimeout(() => setSuccessMsg(null), 8000);
        fetchData();
      } else {
        setSuccessMsg(null);
        alert(data.message || "批次生成失敗");
      }
    } catch (e) {
      console.error(e);
      setSuccessMsg(null);
      alert("網路錯誤，請重試");
    } finally {
      setBatchRegenerating(false);
    }
  };

  const handleBulkUpload = async () => {
    if (!uploadFile || !uploadLessonNum) return;
    setUploading(true);
    setUploadProgress("讀取檔案中...");
    try {
      const text = await uploadFile.text();
      setUploadProgress("上傳並處理中，每段逐字稿會自動切段並生成向量，請稍候...");
      const res = await fetch("/api/admin/knowledge-base/bulk-upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          lessonNumber: uploadLessonNum,
          lessonTitle: uploadLessonTitle.trim(),
          content: text,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setSuccessMsg(data.message);
        setTimeout(() => setSuccessMsg(null), 5000);
        setShowUpload(false);
        setUploadFile(null);
        setUploadLessonTitle("");
        fetchData();
      } else {
        const err = await res.json();
        setUploadProgress(`錯誤：${err.message || "上傳失敗"}`);
      }
    } catch (e) {
      console.error(e);
      setUploadProgress("上傳失敗，請稍後再試");
    } finally {
      setUploading(false);
    }
  };

  const filtered = items.filter((item) => {
    const matchSearch =
      !search ||
      item.title.toLowerCase().includes(search.toLowerCase()) ||
      item.content.toLowerCase().includes(search.toLowerCase());
    const matchCategory = categoryFilter === "all" || item.category === categoryFilter;
    return matchSearch && matchCategory;
  });

  if (loading) {
    return (
      <div className="flex items-center justify-center py-32">
        <Loader2 className="w-10 h-10 text-primary animate-spin" />
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center gap-4 mb-6">
        <Link href="/admin/all-tools" aria-label="返回 AI 工具中心">
          <span className="p-2 rounded-xl hover:bg-muted transition-colors cursor-pointer">
            <ArrowLeft className="w-5 h-5 text-muted-foreground" />
          </span>
        </Link>
        <div className="flex-1">
          <h1 className="text-2xl font-display font-bold text-foreground flex items-center gap-2">
            <Brain className="w-7 h-7 text-primary" />
            AI 知識庫
          </h1>
          <p className="text-sm text-muted-foreground mt-1">管理 AI 機器人的知識庫，所有內容會自動轉換為向量供 AI 檢索使用</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handleBatchRegenerate}
            disabled={batchRegenerating || !stats || stats.totalEntries === 0}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl border-2 border-green-600 text-green-600 font-medium hover:bg-green-50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {batchRegenerating ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
            批次生成向量
          </button>
          <button
            onClick={() => {
              setShowUpload(true);
              setUploadProgress("");
            }}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl border-2 border-primary text-primary font-medium hover:bg-primary/5 transition-colors"
          >
            <Upload className="w-4 h-4" />
            上傳逐字稿
          </button>
          <button
            onClick={() => {
              resetForm();
              setShowForm(true);
            }}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-white font-medium hover:bg-primary/90 transition-colors shadow-sm"
          >
            <Plus className="w-4 h-4" />
            新增知識
          </button>
        </div>
      </div>

      {successMsg && (
        <div className="mb-4 flex items-center gap-2 px-4 py-3 rounded-xl bg-green-50 border border-green-200 text-green-700 text-sm">
          <Check className="w-4 h-4" />
          {successMsg}
        </div>
      )}

      {stats && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
          <div className="bg-white rounded-xl border border-border p-3">
            <div className="flex items-center gap-2 text-xs text-muted-foreground mb-1">
              <FileText className="w-3.5 h-3.5" /> 知識條目
            </div>
            <div className="text-xl font-bold text-foreground">{stats.totalEntries}</div>
          </div>
          <div className="bg-white rounded-xl border border-border p-3">
            <div className="flex items-center gap-2 text-xs text-muted-foreground mb-1">
              <Zap className="w-3.5 h-3.5" /> 已向量化
            </div>
            <div className="text-xl font-bold text-green-600">{stats.embeddedCount}</div>
          </div>
          <div className="bg-white rounded-xl border border-border p-3">
            <div className="flex items-center gap-2 text-xs text-muted-foreground mb-1">
              <Database className="w-3.5 h-3.5" /> 預估 Tokens
            </div>
            <div className="text-xl font-bold text-purple-600">{stats.totalTokens.toLocaleString()}</div>
          </div>
          <div className="bg-white rounded-xl border border-border p-3">
            <div className="flex items-center gap-2 text-xs text-muted-foreground mb-1">
              <Brain className="w-3.5 h-3.5" /> 分類數
            </div>
            <div className="text-xl font-bold text-blue-600">{Object.keys(stats.categories).length}</div>
          </div>
        </div>
      )}

      <div className="flex flex-col sm:flex-row gap-3 mb-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="搜尋知識標題或內容..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-border bg-white text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="px-3 py-2.5 rounded-xl border border-border bg-white text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
        >
          <option value="all">全部分類</option>
          {CATEGORIES.map((c) => (
            <option key={c.value} value={c.value}>
              {c.icon} {c.label}
            </option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="text-center py-20">
          <Brain className="w-16 h-16 text-muted-foreground/30 mx-auto mb-4" />
          <p className="text-lg font-medium text-muted-foreground mb-2">
            {items.length === 0 ? "尚未建立任何知識" : "沒有符合條件的結果"}
          </p>
          <p className="text-sm text-muted-foreground/70">
            {items.length === 0
              ? "點擊「新增知識」開始建立 AI 機器人的記憶庫"
              : "請嘗試調整搜尋條件"}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((item) => (
            <div
              key={item.id}
              className="bg-white rounded-xl border border-border/50 shadow-sm overflow-hidden hover:shadow-md transition-shadow"
            >
              <div
                className="flex items-start gap-3 p-4 cursor-pointer"
                onClick={() => setExpandedId(expandedId === item.id ? null : item.id)}
              >
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1.5">
                    <CategoryBadge category={item.category} />
                    {item.hasEmbedding ? (
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-xs bg-green-50 text-green-600 border border-green-200">
                        <Zap className="w-3 h-3" /> 已向量化
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-xs bg-amber-50 text-amber-600 border border-amber-200">
                        <AlertCircle className="w-3 h-3" /> 未向量化
                      </span>
                    )}
                    <span className="text-xs text-muted-foreground">
                      ~{item.tokenCount} tokens
                    </span>
                  </div>
                  <h3 className="font-bold text-foreground">{item.title}</h3>
                  {expandedId !== item.id && (
                    <p className="text-sm text-muted-foreground mt-1 line-clamp-2">
                      {item.content}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {expandedId === item.id ? (
                    <ChevronUp className="w-4 h-4 text-muted-foreground" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-muted-foreground" />
                  )}
                </div>
              </div>

              {expandedId === item.id && (
                <div className="px-4 pb-4 border-t border-border/30">
                  <pre className="mt-3 text-sm text-foreground whitespace-pre-wrap font-sans leading-relaxed bg-muted/30 rounded-lg p-4 max-h-96 overflow-y-auto">
                    {item.content}
                  </pre>
                  <div className="flex items-center justify-between mt-3 pt-3 border-t border-border/30">
                    <div className="text-xs text-muted-foreground">
                      更新於 {new Date(item.updatedAt).toLocaleString("zh-TW")}
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleRegenerate(item.id);
                        }}
                        disabled={regeneratingId === item.id}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-blue-50 text-blue-700 hover:bg-blue-100 transition-colors disabled:opacity-50"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${regeneratingId === item.id ? "animate-spin" : ""}`} />
                        重新生成向量
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          startEdit(item);
                        }}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-amber-50 text-amber-700 hover:bg-amber-100 transition-colors"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        編輯
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDelete(item.id);
                        }}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-red-50 text-red-700 hover:bg-red-100 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        刪除
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {showUpload && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg">
            <div className="flex items-center justify-between p-5 border-b border-border">
              <h2 className="text-lg font-bold text-foreground flex items-center gap-2">
                <Upload className="w-5 h-5 text-primary" />
                上傳課程逐字稿
              </h2>
              <button onClick={() => { setShowUpload(false); setUploadFile(null); }} className="p-2 hover:bg-muted rounded-lg transition-colors">
                <X className="w-5 h-5 text-muted-foreground" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-foreground mb-1.5">課程堂數</label>
                  <select
                    value={uploadLessonNum}
                    onChange={(e) => setUploadLessonNum(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-border bg-white text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
                  >
                    {Array.from({ length: 17 }, (_, i) => (
                      <option key={i + 1} value={String(i + 1)}>第 {i + 1} 堂課</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-foreground mb-1.5">課程標題（選填）</label>
                  <input
                    value={uploadLessonTitle}
                    onChange={(e) => setUploadLessonTitle(e.target.value)}
                    placeholder="例：個人定位策略"
                    className="w-full px-3 py-2.5 rounded-xl border border-border bg-white text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-foreground mb-1.5">選擇 .txt 逐字稿檔案</label>
                <div className="border-2 border-dashed border-border rounded-xl p-6 text-center hover:border-primary/50 transition-colors">
                  <input
                    type="file"
                    accept=".txt"
                    onChange={(e) => setUploadFile(e.target.files?.[0] || null)}
                    className="hidden"
                    id="transcript-file"
                  />
                  <label htmlFor="transcript-file" className="cursor-pointer">
                    {uploadFile ? (
                      <div className="flex items-center justify-center gap-2 text-sm text-foreground">
                        <FileText className="w-5 h-5 text-primary" />
                        <span className="font-medium">{uploadFile.name}</span>
                        <span className="text-muted-foreground">({(uploadFile.size / 1024).toFixed(1)} KB)</span>
                      </div>
                    ) : (
                      <div>
                        <Upload className="w-8 h-8 text-muted-foreground/50 mx-auto mb-2" />
                        <p className="text-sm text-muted-foreground">點擊選擇 .txt 檔案</p>
                      </div>
                    )}
                  </label>
                </div>
              </div>
              <div className="bg-purple-50 rounded-xl p-3 border border-purple-100">
                <p className="text-xs text-purple-700">
                  <Brain className="w-3.5 h-3.5 inline mr-1" />
                  系統會自動將逐字稿依段落切分為約 800 字的知識卡片，每張卡片會自動生成向量嵌入，供 AI 助教即時檢索使用。
                </p>
              </div>
              {uploadProgress && (
                <div className="flex items-center gap-2 text-sm text-blue-700 bg-blue-50 px-3 py-2 rounded-lg">
                  {uploading && <Loader2 className="w-4 h-4 animate-spin" />}
                  {uploadProgress}
                </div>
              )}
            </div>
            <div className="flex items-center justify-end gap-3 p-5 border-t border-border">
              <button
                onClick={() => { setShowUpload(false); setUploadFile(null); }}
                className="px-4 py-2.5 rounded-xl border border-border text-sm font-medium hover:bg-muted transition-colors"
              >
                取消
              </button>
              <button
                onClick={handleBulkUpload}
                disabled={uploading || !uploadFile}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-white text-sm font-medium hover:bg-primary/90 transition-colors disabled:opacity-50"
              >
                {uploading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    處理中...
                  </>
                ) : (
                  <>
                    <Upload className="w-4 h-4" />
                    開始上傳並建立知識卡片
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {showForm && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-5 border-b border-border">
              <h2 className="text-lg font-bold text-foreground">
                {editingId ? "編輯知識" : "新增知識"}
              </h2>
              <button onClick={resetForm} className="p-2 hover:bg-muted rounded-lg transition-colors">
                <X className="w-5 h-5 text-muted-foreground" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div>
                <label className="block text-sm font-medium text-foreground mb-1.5">分類</label>
                <select
                  value={formCategory}
                  onChange={(e) => setFormCategory(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-border bg-white text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.icon} {c.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-foreground mb-1.5">標題</label>
                <input
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder="例：課程退費政策"
                  className="w-full px-3 py-2.5 rounded-xl border border-border bg-white text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-foreground mb-1.5">
                  內容
                  <span className="text-muted-foreground font-normal ml-2">
                    (~{estimateTokens(formContent)} tokens)
                  </span>
                </label>
                <textarea
                  value={formContent}
                  onChange={(e) => setFormContent(e.target.value)}
                  placeholder="詳細輸入 AI 機器人需要記住的知識內容...&#10;&#10;例如：&#10;Q: 可以退費嗎？&#10;A: 由於數位內容特性，加入後恕不退費。建議先參加免費說明會充分了解後再決定。"
                  rows={12}
                  className="w-full px-3 py-2.5 rounded-xl border border-border bg-white text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 resize-y"
                />
              </div>
              <div className="bg-blue-50 rounded-xl p-3 border border-blue-100">
                <p className="text-xs text-blue-700">
                  <Zap className="w-3.5 h-3.5 inline mr-1" />
                  儲存後會自動使用 OpenAI 將內容轉換為向量（embedding），供 LINE 機器人和 AI 助理即時檢索相關知識。
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-3 p-5 border-t border-border">
              <button
                onClick={resetForm}
                className="px-4 py-2.5 rounded-xl border border-border text-sm font-medium hover:bg-muted transition-colors"
              >
                取消
              </button>
              <button
                onClick={handleSave}
                disabled={saving || !formTitle.trim() || !formContent.trim()}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-white text-sm font-medium hover:bg-primary/90 transition-colors disabled:opacity-50"
              >
                {saving ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    正在儲存並生成向量...
                  </>
                ) : (
                  <>
                    <Check className="w-4 h-4" />
                    {editingId ? "更新知識" : "新增知識"}
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function estimateTokens(text: string): number {
  return Math.ceil(text.length / 2.5);
}
