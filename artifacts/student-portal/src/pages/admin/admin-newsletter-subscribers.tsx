import React from "react";
import { Link } from "wouter";
import { useGetMe } from "@workspace/api-client-react";
import { ArrowLeft, Loader2, Search, Plus, Upload, Download, Trash2, Tag, CheckSquare, Square, X, Users, RefreshCw, Filter } from "lucide-react";

interface Subscriber {
  id: number;
  email: string;
  name: string | null;
  tags: string[];
  status: string;
  source: string | null;
  subscribedAt: string;
  createdAt: string;
}

export default function AdminNewsletterSubscribers() {
  const { data: user } = useGetMe();
  const [subscribers, setSubscribers] = React.useState<Subscriber[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [search, setSearch] = React.useState("");
  const [tagFilter, setTagFilter] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState("");
  const [allTags, setAllTags] = React.useState<string[]>([]);
  const [selectedIds, setSelectedIds] = React.useState<Set<number>>(new Set());
  const [showAdd, setShowAdd] = React.useState(false);
  const [showImport, setShowImport] = React.useState(false);
  const [showBatchTag, setShowBatchTag] = React.useState(false);
  const [syncing, setSyncing] = React.useState<string | null>(null);
  const [addForm, setAddForm] = React.useState({ email: "", name: "", tags: "" });
  const [importText, setImportText] = React.useState("");
  const [importTags, setImportTags] = React.useState("");
  const [batchTagInput, setBatchTagInput] = React.useState("");
  const [editingId, setEditingId] = React.useState<number | null>(null);
  const [editForm, setEditForm] = React.useState({ name: "", tags: "" });

  const fetchSubscribers = React.useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (search) params.set("search", search);
    if (statusFilter) params.set("status", statusFilter);
    if (tagFilter) params.set("tag", tagFilter);
    try {
      const r = await fetch(`/api/newsletter/subscribers?${params}`, { credentials: "include" });
      const data = await r.json();
      setSubscribers(data);
    } catch {}
    setLoading(false);
  }, [search, statusFilter, tagFilter]);

  const fetchTags = async () => {
    try {
      const r = await fetch("/api/newsletter/subscriber-tags", { credentials: "include" });
      setAllTags(await r.json());
    } catch {}
  };

  React.useEffect(() => { fetchSubscribers(); fetchTags(); }, [fetchSubscribers]);

  const handleAdd = async () => {
    const tags = addForm.tags.split(",").map((t) => t.trim()).filter(Boolean);
    const r = await fetch("/api/newsletter/subscribers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ email: addForm.email, name: addForm.name || null, tags }),
    });
    if (r.ok) {
      setShowAdd(false);
      setAddForm({ email: "", name: "", tags: "" });
      fetchSubscribers();
      fetchTags();
    } else {
      const data = await r.json();
      alert(data.message || "新增失敗");
    }
  };

  const handleImport = async () => {
    const lines = importText.split("\n").filter((l) => l.trim());
    const subs = lines.map((line) => {
      const parts = line.split(",").map((p) => p.trim());
      return { email: parts[0], name: parts[1] || "" };
    });
    const tags = importTags.split(",").map((t) => t.trim()).filter(Boolean);

    const r = await fetch("/api/newsletter/subscribers/import", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ subscribers: subs, tags, source: "csv_import" }),
    });

    if (r.ok) {
      const data = await r.json();
      alert(`匯入完成！新增 ${data.imported} 位，跳過 ${data.skipped} 位（已存在），${data.errors} 個錯誤`);
      setShowImport(false);
      setImportText("");
      setImportTags("");
      fetchSubscribers();
      fetchTags();
    }
  };

  const handleSync = async (type: "students" | "seminar") => {
    setSyncing(type);
    try {
      const r = await fetch(`/api/newsletter/subscribers/sync-${type === "students" ? "students" : "seminar"}`, {
        method: "POST",
        credentials: "include",
      });
      if (r.ok) {
        const data = await r.json();
        alert(`同步完成！新增 ${data.synced} 位，跳過 ${data.skipped} 位（已存在）`);
        fetchSubscribers();
        fetchTags();
      }
    } catch {
      alert("同步失敗");
    }
    setSyncing(null);
  };

  const handleSyncCourses = async () => {
    setSyncing("courses");
    try {
      const r = await fetch("/api/newsletter/subscribers/sync-course-students", { method: "POST", credentials: "include" });
      if (!r.ok) throw new Error();
      const data: { courses: { tag: string; students: number }[] } = await r.json();
      const lines = data.courses.filter(c => c.students > 0).map(c => `${c.tag}：${c.students} 位`);
      alert(lines.length ? `同步完成！各課程付款學員：\n${lines.join("\n")}` : "同步完成，目前沒有任何課程有付款學員。");
      fetchSubscribers();
      fetchTags();
    } catch {
      alert("同步失敗");
    }
    setSyncing(null);
  };

  const toggleSelect = (id: number) => {
    const next = new Set(selectedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedIds(next);
  };

  const toggleAll = () => {
    if (selectedIds.size === subscribers.length) setSelectedIds(new Set());
    else setSelectedIds(new Set(subscribers.map((s) => s.id)));
  };

  const handleBatchDelete = async () => {
    if (!confirm(`確定要刪除 ${selectedIds.size} 位訂閱者？`)) return;
    await fetch("/api/newsletter/subscribers/batch-update", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ ids: [...selectedIds], action: "delete" }),
    });
    setSelectedIds(new Set());
    fetchSubscribers();
  };

  const handleBatchStatus = async (status: string) => {
    await fetch("/api/newsletter/subscribers/batch-update", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ ids: [...selectedIds], action: "update-status", status }),
    });
    setSelectedIds(new Set());
    fetchSubscribers();
  };

  const handleBatchAddTags = async () => {
    const tags = batchTagInput.split(",").map((t) => t.trim()).filter(Boolean);
    if (tags.length === 0) return;
    await fetch("/api/newsletter/subscribers/batch-update", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ ids: [...selectedIds], action: "add-tags", tags }),
    });
    setShowBatchTag(false);
    setBatchTagInput("");
    setSelectedIds(new Set());
    fetchSubscribers();
    fetchTags();
  };

  const handleDelete = async (id: number) => {
    if (!confirm("確定要刪除此訂閱者？")) return;
    await fetch(`/api/newsletter/subscribers/${id}`, { method: "DELETE", credentials: "include" });
    fetchSubscribers();
  };

  const startEdit = (sub: Subscriber) => {
    setEditingId(sub.id);
    setEditForm({ name: sub.name || "", tags: (sub.tags || []).join(", ") });
  };

  const saveEdit = async () => {
    if (editingId === null) return;
    const tags = editForm.tags.split(",").map((t) => t.trim()).filter(Boolean);
    await fetch(`/api/newsletter/subscribers/${editingId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ name: editForm.name || null, tags }),
    });
    setEditingId(null);
    fetchSubscribers();
    fetchTags();
  };

  const handleExport = () => {
    const csv = ["Email,Name,Tags,Status,Source,Date"]
      .concat(subscribers.map((s) => `${s.email},${s.name || ""},${(s.tags || []).join(";")},${s.status},${s.source || ""},${new Date(s.createdAt).toLocaleDateString()}`))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "subscribers.csv";
    a.click();
  };

  if (user?.role !== "admin") {
    return <div className="text-center py-20 text-muted-foreground">沒有權限</div>;
  }

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <div className="flex items-center gap-3 mb-6">
        <Link href="/admin/newsletter">
          <button className="p-2 rounded-lg hover:bg-muted transition-colors">
            <ArrowLeft className="w-5 h-5" />
          </button>
        </Link>
        <div className="flex-1">
          <h1 className="text-2xl font-display font-bold text-foreground">訂閱者管理</h1>
          <p className="text-sm text-muted-foreground mt-1">共 {subscribers.length} 位訂閱者</p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 mb-4">
        <button onClick={() => setShowAdd(true)} className="flex items-center gap-1.5 px-3 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors">
          <Plus className="w-4 h-4" />新增
        </button>
        <button onClick={() => setShowImport(true)} className="flex items-center gap-1.5 px-3 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 transition-colors">
          <Upload className="w-4 h-4" />匯入
        </button>
        <button onClick={handleExport} className="flex items-center gap-1.5 px-3 py-2 border border-border rounded-lg text-sm font-medium hover:bg-muted transition-colors">
          <Download className="w-4 h-4" />匯出 CSV
        </button>
        <button onClick={() => handleSync("students")} disabled={syncing !== null}
          className="flex items-center gap-1.5 px-3 py-2 bg-green-600 text-white rounded-lg text-sm font-medium hover:bg-green-700 transition-colors disabled:opacity-50">
          {syncing === "students" ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
          同步學員
        </button>
        <button onClick={() => handleSync("seminar")} disabled={syncing !== null}
          className="flex items-center gap-1.5 px-3 py-2 bg-orange-600 text-white rounded-lg text-sm font-medium hover:bg-orange-700 transition-colors disabled:opacity-50">
          {syncing === "seminar" ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
          同步說明會
        </button>
        <button onClick={handleSyncCourses} disabled={syncing !== null} title="幫每門課的付款學員貼上「學員：課程名稱」標籤"
          className="flex items-center gap-1.5 px-3 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 transition-colors disabled:opacity-50">
          {syncing === "courses" ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
          同步各課程學員
        </button>
      </div>

      <div className="flex flex-wrap gap-2 mb-4">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input
            value={search} onChange={(e) => setSearch(e.target.value)}
            placeholder="搜尋 Email 或名字..."
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-border bg-white text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
        </div>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 rounded-lg border border-border bg-white text-sm">
          <option value="">全部狀態</option>
          <option value="subscribed">已訂閱</option>
          <option value="unsubscribed">已退訂</option>
        </select>
        <select value={tagFilter} onChange={(e) => setTagFilter(e.target.value)}
          className="px-3 py-2 rounded-lg border border-border bg-white text-sm">
          <option value="">全部標籤</option>
          {allTags.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
      </div>

      {selectedIds.size > 0 && (
        <div className="flex items-center gap-2 mb-4 p-3 bg-blue-50 rounded-lg border border-blue-200">
          <span className="text-sm font-medium text-blue-700">已選取 {selectedIds.size} 位</span>
          <button onClick={() => handleBatchStatus("unsubscribed")} className="px-2 py-1 text-xs bg-yellow-100 text-yellow-700 rounded hover:bg-yellow-200">退訂</button>
          <button onClick={() => handleBatchStatus("subscribed")} className="px-2 py-1 text-xs bg-green-100 text-green-700 rounded hover:bg-green-200">重新訂閱</button>
          <button onClick={() => setShowBatchTag(true)} className="px-2 py-1 text-xs bg-purple-100 text-purple-700 rounded hover:bg-purple-200 flex items-center gap-1">
            <Tag className="w-3 h-3" />加標籤
          </button>
          <button onClick={handleBatchDelete} className="px-2 py-1 text-xs bg-red-100 text-red-700 rounded hover:bg-red-200 flex items-center gap-1">
            <Trash2 className="w-3 h-3" />刪除
          </button>
          <button onClick={() => setSelectedIds(new Set())} className="ml-auto text-xs text-blue-600 hover:underline">取消選取</button>
        </div>
      )}

      {loading ? (
        <div className="flex justify-center py-20"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>
      ) : (
        <div className="bg-white rounded-2xl border border-border shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/30 border-b border-border">
                <tr>
                  <th className="px-3 py-3 text-left w-10">
                    <button onClick={toggleAll}>
                      {selectedIds.size === subscribers.length && subscribers.length > 0 ? <CheckSquare className="w-4 h-4 text-primary" /> : <Square className="w-4 h-4 text-muted-foreground" />}
                    </button>
                  </th>
                  <th className="px-3 py-3 text-left font-semibold">Email</th>
                  <th className="px-3 py-3 text-left font-semibold">名字</th>
                  <th className="px-3 py-3 text-left font-semibold">標籤</th>
                  <th className="px-3 py-3 text-left font-semibold">狀態</th>
                  <th className="px-3 py-3 text-left font-semibold">來源</th>
                  <th className="px-3 py-3 text-left font-semibold">日期</th>
                  <th className="px-3 py-3 text-right font-semibold">操作</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50">
                {subscribers.map((sub) => (
                  <tr key={sub.id} className="hover:bg-muted/20 transition-colors">
                    <td className="px-3 py-3">
                      <button onClick={() => toggleSelect(sub.id)}>
                        {selectedIds.has(sub.id) ? <CheckSquare className="w-4 h-4 text-primary" /> : <Square className="w-4 h-4 text-muted-foreground" />}
                      </button>
                    </td>
                    <td className="px-3 py-3 font-medium">{sub.email}</td>
                    <td className="px-3 py-3">
                      {editingId === sub.id ? (
                        <input value={editForm.name} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                          className="px-2 py-1 border rounded text-sm w-24" />
                      ) : (
                        sub.name || <span className="text-muted-foreground">-</span>
                      )}
                    </td>
                    <td className="px-3 py-3">
                      {editingId === sub.id ? (
                        <input value={editForm.tags} onChange={(e) => setEditForm({ ...editForm, tags: e.target.value })}
                          placeholder="標籤1, 標籤2"
                          className="px-2 py-1 border rounded text-sm w-32" />
                      ) : (
                        <div className="flex gap-1 flex-wrap">
                          {(sub.tags || []).map((t) => (
                            <span key={t} className="px-1.5 py-0.5 bg-primary/10 text-primary text-xs rounded-full">{t}</span>
                          ))}
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-3">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                        sub.status === "subscribed" ? "bg-green-100 text-green-700" :
                        sub.status === "unsubscribed" ? "bg-gray-100 text-gray-600" :
                        "bg-red-100 text-red-600"
                      }`}>
                        {sub.status === "subscribed" ? "已訂閱" : sub.status === "unsubscribed" ? "已退訂" : "退信"}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-muted-foreground text-xs">{sub.source || "-"}</td>
                    <td className="px-3 py-3 text-muted-foreground text-xs">{new Date(sub.createdAt).toLocaleDateString()}</td>
                    <td className="px-3 py-3 text-right">
                      {editingId === sub.id ? (
                        <div className="flex gap-1 justify-end">
                          <button onClick={saveEdit} className="px-2 py-1 text-xs bg-primary text-white rounded">儲存</button>
                          <button onClick={() => setEditingId(null)} className="px-2 py-1 text-xs border rounded">取消</button>
                        </div>
                      ) : (
                        <div className="flex gap-1 justify-end">
                          <button onClick={() => startEdit(sub)} className="px-2 py-1 text-xs border rounded hover:bg-muted">編輯</button>
                          <button onClick={() => handleDelete(sub.id)} className="px-2 py-1 text-xs text-red-600 border border-red-200 rounded hover:bg-red-50">
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
                {subscribers.length === 0 && (
                  <tr><td colSpan={8} className="text-center py-12 text-muted-foreground">尚無訂閱者</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {showAdd && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl p-6 w-full max-w-md shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-lg">新增訂閱者</h3>
              <button onClick={() => setShowAdd(false)}><X className="w-5 h-5" /></button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="text-sm font-medium text-foreground block mb-1">Email *</label>
                <input value={addForm.email} onChange={(e) => setAddForm({ ...addForm, email: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg text-sm" placeholder="email@example.com" />
              </div>
              <div>
                <label className="text-sm font-medium text-foreground block mb-1">名字</label>
                <input value={addForm.name} onChange={(e) => setAddForm({ ...addForm, name: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg text-sm" placeholder="選填" />
              </div>
              <div>
                <label className="text-sm font-medium text-foreground block mb-1">標籤（逗號分隔）</label>
                <input value={addForm.tags} onChange={(e) => setAddForm({ ...addForm, tags: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg text-sm" placeholder="學員, VIP" />
              </div>
            </div>
            <div className="flex gap-2 mt-5">
              <button onClick={() => setShowAdd(false)} className="flex-1 px-4 py-2 border rounded-lg text-sm">取消</button>
              <button onClick={handleAdd} className="flex-1 px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium">新增</button>
            </div>
          </div>
        </div>
      )}

      {showImport && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl p-6 w-full max-w-lg shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-lg">批量匯入訂閱者</h3>
              <button onClick={() => setShowImport(false)}><X className="w-5 h-5" /></button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="text-sm font-medium text-foreground block mb-1">CSV 資料（每行一筆：Email, 名字）</label>
                <textarea value={importText} onChange={(e) => setImportText(e.target.value)}
                  rows={8}
                  className="w-full px-3 py-2 border rounded-lg text-sm font-mono"
                  placeholder={"john@example.com, John\njane@example.com, Jane\ntest@example.com"}
                />
              </div>
              <div>
                <label className="text-sm font-medium text-foreground block mb-1">為所有匯入的訂閱者加上標籤（逗號分隔）</label>
                <input value={importTags} onChange={(e) => setImportTags(e.target.value)}
                  className="w-full px-3 py-2 border rounded-lg text-sm" placeholder="例：未參加說明會" />
              </div>
              <p className="text-xs text-muted-foreground">已存在的 Email 會跳過但標籤會合併。</p>
            </div>
            <div className="flex gap-2 mt-5">
              <button onClick={() => setShowImport(false)} className="flex-1 px-4 py-2 border rounded-lg text-sm">取消</button>
              <button onClick={handleImport} className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium">開始匯入</button>
            </div>
          </div>
        </div>
      )}

      {showBatchTag && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl p-6 w-full max-w-md shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-lg">批量加標籤</h3>
              <button onClick={() => setShowBatchTag(false)}><X className="w-5 h-5" /></button>
            </div>
            <p className="text-sm text-muted-foreground mb-3">為選取的 {selectedIds.size} 位訂閱者加上標籤</p>
            <input value={batchTagInput} onChange={(e) => setBatchTagInput(e.target.value)}
              className="w-full px-3 py-2 border rounded-lg text-sm mb-4" placeholder="標籤1, 標籤2" />
            <div className="flex gap-2">
              <button onClick={() => setShowBatchTag(false)} className="flex-1 px-4 py-2 border rounded-lg text-sm">取消</button>
              <button onClick={handleBatchAddTags} className="flex-1 px-4 py-2 bg-purple-600 text-white rounded-lg text-sm font-medium">加上標籤</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
