import React from "react";
import { Link } from "wouter";
import { useGetMe } from "@workspace/api-client-react";
import {
  ArrowLeft,
  Loader2,
  Search,
  Calendar,
  X,
  Eye,
  Film,
  ImageIcon,
} from "lucide-react";

interface GenRecord {
  id: number;
  userId: number;
  userEmail: string | null;
  userName: string | null;
  toolType: string;
  prompt: string;
  status: string;
  resultUrls: string[] | null;
  creditsUsed: number;
  errorMessage: string | null;
  createdAt: string;
}

const TOOL_LABELS: Record<string, string> = {
  "text-to-image": "文生圖",
  "text-to-multi-image": "文生多圖",
  "ref-image-to-image": "圖生圖",
  "image-expand-multi": "智能擴圖",
  "multi-image-fusion": "多圖融合",
  "text-image-to-video": "圖生影片",
};

const STATUS_LABELS: Record<string, { label: string; cls: string }> = {
  completed: { label: "完成", cls: "bg-green-100 text-green-700" },
  failed: { label: "失敗", cls: "bg-red-100 text-red-700" },
  processing: { label: "處理中", cls: "bg-amber-100 text-amber-700" },
  pending: { label: "等待中", cls: "bg-muted text-muted-foreground" },
};

function isVideoUrl(url: string) {
  return /\.(mp4|webm|mov)(\?|$)/i.test(url);
}

export default function AdminGenerations() {
  const { data: user } = useGetMe();
  const [items, setItems] = React.useState<GenRecord[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [searchTerm, setSearchTerm] = React.useState("");
  const [activeSearch, setActiveSearch] = React.useState("");
  const [toolType, setToolType] = React.useState("");
  const [status, setStatus] = React.useState("");
  const [page, setPage] = React.useState(1);
  const [totalPages, setTotalPages] = React.useState(1);
  const [total, setTotal] = React.useState(0);
  const [selected, setSelected] = React.useState<GenRecord | null>(null);

  const fetchItems = async (p = 1, search = activeSearch, tt = toolType, st = status) => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ page: String(p), pageSize: "50" });
      if (search) qs.set("search", search);
      if (tt) qs.set("toolType", tt);
      if (st) qs.set("status", st);
      const r = await fetch(`/api/admin/generations?${qs.toString()}`, { credentials: "include" });
      if (r.ok) {
        const data = await r.json();
        setItems((prev) => (p === 1 ? data.records : [...prev, ...data.records]));
        setTotal(data.total);
        setTotalPages(data.totalPages);
        setPage(data.page);
      } else {
        const data = await r.json().catch(() => ({}));
        alert(data.message || "載入失敗");
      }
    } catch {
      alert("載入失敗，請稍後再試");
    }
    setLoading(false);
  };

  React.useEffect(() => {
    fetchItems(1, "", "", "");
  }, []);

  const runSearch = () => {
    const s = searchTerm.trim();
    setActiveSearch(s);
    fetchItems(1, s);
  };

  const clearSearch = () => {
    setSearchTerm("");
    setActiveSearch("");
    fetchItems(1, "");
  };

  const changeToolType = (v: string) => {
    setToolType(v);
    fetchItems(1, activeSearch, v, status);
  };

  const changeStatus = (v: string) => {
    setStatus(v);
    fetchItems(1, activeSearch, toolType, v);
  };

  if (user?.role !== "admin" && user?.role !== "sub_admin") {
    return <div className="text-center py-20 text-muted-foreground">沒有權限</div>;
  }

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <div className="flex items-center gap-3 mb-6">
        <Link href="/admin/users">
          <button className="p-2 rounded-lg hover:bg-muted transition-colors">
            <ArrowLeft className="w-5 h-5" />
          </button>
        </Link>
        <div className="flex-1">
          <h1 className="text-2xl font-display font-bold text-foreground flex items-center gap-2">
            <ImageIcon className="w-6 h-6 text-primary" />
            全站生成紀錄
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            所有學員的文生圖、圖生圖、圖生影片生成紀錄，可查看內容與結果。
          </p>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-border shadow-sm p-4 mb-6">
        <div className="flex items-center gap-2">
          <Film className="w-4 h-4 text-primary" />
          <span className="text-sm font-medium text-muted-foreground">總紀錄數</span>
          <span className="text-2xl font-bold text-foreground ml-auto">{total}</span>
        </div>
      </div>

      <div className="flex gap-3 mb-4 flex-wrap">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && runSearch()}
            placeholder="搜尋提示詞 / 學員 Email / 姓名..."
            className="w-full pl-9 pr-3 py-2 border rounded-lg text-sm"
          />
        </div>
        <select
          value={toolType}
          onChange={(e) => changeToolType(e.target.value)}
          className="px-3 py-2 border rounded-lg text-sm bg-white"
        >
          <option value="">全部工具</option>
          {Object.entries(TOOL_LABELS).map(([k, v]) => (
            <option key={k} value={k}>{v}</option>
          ))}
        </select>
        <select
          value={status}
          onChange={(e) => changeStatus(e.target.value)}
          className="px-3 py-2 border rounded-lg text-sm bg-white"
        >
          <option value="">全部狀態</option>
          <option value="completed">完成</option>
          <option value="failed">失敗</option>
          <option value="processing">處理中</option>
          <option value="pending">等待中</option>
        </select>
        <button
          onClick={runSearch}
          className="px-4 py-2 bg-primary text-white rounded-lg text-sm hover:bg-primary/90"
        >
          搜尋
        </button>
        {activeSearch && (
          <button
            onClick={clearSearch}
            className="flex items-center gap-1 px-3 py-2 border rounded-lg text-sm text-muted-foreground hover:bg-muted"
          >
            <X className="w-3.5 h-3.5" />
            清除
          </button>
        )}
      </div>

      {loading && items.length === 0 ? (
        <div className="flex justify-center py-20">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      ) : items.length === 0 ? (
        <div className="text-center py-20 text-muted-foreground">
          <ImageIcon className="w-12 h-12 mx-auto mb-3 opacity-30" />
          <p className="text-lg mb-1">{activeSearch || toolType || status ? "找不到符合條件的紀錄" : "尚無紀錄"}</p>
        </div>
      ) : (
        <>
          <p className="text-sm text-muted-foreground mb-2">
            共 {total} 筆紀錄{activeSearch ? `（搜尋：${activeSearch}）` : ""}
          </p>
          <div className="bg-white rounded-2xl border border-border shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/30">
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground whitespace-nowrap">時間</th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground whitespace-nowrap">學員</th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground whitespace-nowrap">工具</th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground">提示詞</th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground whitespace-nowrap">狀態</th>
                    <th className="text-right px-4 py-3 font-medium text-muted-foreground whitespace-nowrap">點數</th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground whitespace-nowrap">結果</th>
                    <th className="text-right px-4 py-3 font-medium text-muted-foreground whitespace-nowrap">操作</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((r) => {
                    const st = STATUS_LABELS[r.status] || STATUS_LABELS.pending;
                    const urls = Array.isArray(r.resultUrls) ? r.resultUrls : [];
                    return (
                      <tr key={r.id} className="border-b last:border-0 hover:bg-muted/20 align-top">
                        <td className="px-4 py-3 whitespace-nowrap">
                          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                            <Calendar className="w-3 h-3" />
                            {new Date(r.createdAt).toLocaleString("zh-TW")}
                          </div>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <div className="text-foreground">{r.userName || "—"}</div>
                          <div className="text-xs text-muted-foreground">{r.userEmail || `ID ${r.userId}`}</div>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-muted-foreground">
                          {TOOL_LABELS[r.toolType] || r.toolType}
                        </td>
                        <td className="px-4 py-3 max-w-xs">
                          <p className="text-foreground line-clamp-2 break-words">{r.prompt}</p>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span className={`px-2 py-0.5 rounded-full text-xs ${st.cls}`}>{st.label}</span>
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap text-muted-foreground">
                          {r.creditsUsed}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex gap-1.5">
                            {urls.slice(0, 3).map((u, i) =>
                              isVideoUrl(u) ? (
                                <a key={i} href={u} target="_blank" rel="noopener noreferrer"
                                  className="w-12 h-12 rounded-lg border bg-muted flex items-center justify-center hover:bg-muted/70">
                                  <Film className="w-5 h-5 text-muted-foreground" />
                                </a>
                              ) : (
                                <a key={i} href={u} target="_blank" rel="noopener noreferrer">
                                  <img src={u} alt="" loading="lazy"
                                    className="w-12 h-12 rounded-lg border object-cover hover:opacity-80" />
                                </a>
                              )
                            )}
                            {urls.length > 3 && (
                              <span className="text-xs text-muted-foreground self-center">+{urls.length - 3}</span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <button
                            onClick={() => setSelected(r)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 border rounded-lg text-xs text-muted-foreground hover:bg-muted"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            詳情
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
          {page < totalPages && (
            <div className="flex justify-center mt-4">
              <button
                onClick={() => fetchItems(page + 1)}
                disabled={loading}
                className="px-4 py-2 border rounded-lg text-sm text-muted-foreground hover:bg-muted disabled:opacity-50"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin inline" /> : "載入更多"}
              </button>
            </div>
          )}
        </>
      )}

      {selected && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          onClick={() => setSelected(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-2xl w-full max-h-[85vh] overflow-y-auto p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between mb-4">
              <div>
                <h2 className="text-lg font-bold text-foreground">
                  {TOOL_LABELS[selected.toolType] || selected.toolType}
                </h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {selected.userName || ""} {selected.userEmail || `ID ${selected.userId}`} ·{" "}
                  {new Date(selected.createdAt).toLocaleString("zh-TW")} · 消耗 {selected.creditsUsed} 點
                </p>
              </div>
              <button onClick={() => setSelected(null)} className="p-1.5 rounded-lg hover:bg-muted">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="mb-4">
              <p className="text-xs font-medium text-muted-foreground mb-1">提示詞</p>
              <p className="text-sm text-foreground whitespace-pre-wrap break-words bg-muted/30 rounded-lg p-3">
                {selected.prompt}
              </p>
            </div>
            {selected.errorMessage && (
              <div className="mb-4">
                <p className="text-xs font-medium text-red-600 mb-1">錯誤訊息</p>
                <p className="text-sm text-red-700 bg-red-50 rounded-lg p-3 break-words">{selected.errorMessage}</p>
              </div>
            )}
            {Array.isArray(selected.resultUrls) && selected.resultUrls.length > 0 && (
              <div>
                <p className="text-xs font-medium text-muted-foreground mb-2">生成結果</p>
                <div className="grid grid-cols-2 gap-3">
                  {selected.resultUrls.map((u, i) =>
                    isVideoUrl(u) ? (
                      <video key={i} src={u} controls className="w-full rounded-lg border" />
                    ) : (
                      <a key={i} href={u} target="_blank" rel="noopener noreferrer">
                        <img src={u} alt="" className="w-full rounded-lg border object-cover" />
                      </a>
                    )
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
