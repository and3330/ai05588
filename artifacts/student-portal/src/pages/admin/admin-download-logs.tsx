import React from "react";
import { Link } from "wouter";
import { useGetMe } from "@workspace/api-client-react";
import { ArrowLeft, Loader2, Download, Search, User, FileDown, Calendar, X } from "lucide-react";

interface DownloadLog {
  id: number;
  userId: number;
  userName: string;
  userEmail: string;
  resourceId: number;
  resourceTitle: string;
  ipAddress: string | null;
  createdAt: string;
}

export default function AdminDownloadLogs() {
  const { data: user } = useGetMe();
  const [logs, setLogs] = React.useState<DownloadLog[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [searchTerm, setSearchTerm] = React.useState("");
  const [filterUser, setFilterUser] = React.useState("");
  const [page, setPage] = React.useState(1);
  const [totalPages, setTotalPages] = React.useState(1);
  const [total, setTotal] = React.useState(0);

  const fetchLogs = async (p = 1) => {
    setLoading(true);
    try {
      const r = await fetch(`/api/admin/resource-download-logs?page=${p}&pageSize=200`, { credentials: "include" });
      if (r.ok) {
        const data = await r.json();
        if (p === 1) {
          setLogs(data.logs);
        } else {
          setLogs((prev) => [...prev, ...data.logs]);
        }
        setTotal(data.total);
        setTotalPages(data.totalPages);
        setPage(data.page);
      }
    } catch {}
    setLoading(false);
  };

  React.useEffect(() => { fetchLogs(); }, []);

  if (user?.role !== "admin") {
    return <div className="text-center py-20 text-muted-foreground">沒有權限</div>;
  }

  const filtered = logs.filter((log) => {
    const term = searchTerm.toLowerCase();
    const matchSearch = !term || log.userName?.toLowerCase().includes(term) || log.userEmail?.toLowerCase().includes(term) || log.resourceTitle?.toLowerCase().includes(term);
    const matchUser = !filterUser || log.userEmail === filterUser;
    return matchSearch && matchUser;
  });

  const uniqueUsers = Array.from(new Map(logs.map((l) => [l.userEmail, { email: l.userEmail, name: l.userName }])).values());
  const userDownloadCounts = logs.reduce<Record<string, number>>((acc, l) => {
    acc[l.userEmail] = (acc[l.userEmail] || 0) + 1;
    return acc;
  }, {});

  const resourceCounts = logs.reduce<Record<string, { title: string; count: number }>>((acc, l) => {
    if (!acc[l.resourceTitle]) acc[l.resourceTitle] = { title: l.resourceTitle, count: 0 };
    acc[l.resourceTitle].count++;
    return acc;
  }, {});
  const topResources = Object.values(resourceCounts).sort((a, b) => b.count - a.count).slice(0, 5);

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <div className="flex items-center gap-3 mb-6">
        <Link href="/admin/resources">
          <button className="p-2 rounded-lg hover:bg-muted transition-colors"><ArrowLeft className="w-5 h-5" /></button>
        </Link>
        <div className="flex-1">
          <h1 className="text-2xl font-display font-bold text-foreground">資源下載紀錄表</h1>
          <p className="text-sm text-muted-foreground mt-1">追蹤學員下載資源的完整紀錄，作為退費政策依據</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <div className="bg-white rounded-2xl border border-border shadow-sm p-4">
          <div className="flex items-center gap-2 mb-1">
            <Download className="w-4 h-4 text-primary" />
            <span className="text-sm font-medium text-muted-foreground">總下載次數</span>
          </div>
          <p className="text-2xl font-bold text-foreground">{total || logs.length}</p>
        </div>
        <div className="bg-white rounded-2xl border border-border shadow-sm p-4">
          <div className="flex items-center gap-2 mb-1">
            <User className="w-4 h-4 text-blue-600" />
            <span className="text-sm font-medium text-muted-foreground">已下載學員數</span>
          </div>
          <p className="text-2xl font-bold text-foreground">{uniqueUsers.length}</p>
        </div>
        <div className="bg-white rounded-2xl border border-border shadow-sm p-4">
          <div className="flex items-center gap-2 mb-1">
            <FileDown className="w-4 h-4 text-green-600" />
            <span className="text-sm font-medium text-muted-foreground">熱門資源 Top 1</span>
          </div>
          <p className="text-sm font-bold text-foreground truncate">{topResources[0]?.title || "—"}</p>
          {topResources[0] && <p className="text-xs text-muted-foreground">{topResources[0].count} 次下載</p>}
        </div>
      </div>

      <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 mb-6">
        <p className="text-sm text-amber-800">
          <strong>退費政策提醒：</strong>學員一旦下載任何資源，即視為已使用課程內容，依規定不得辦理退費。此表為完整紀錄，可作為退費爭議的佐證依據。
        </p>
      </div>

      <div className="flex gap-3 mb-4 flex-wrap">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="搜尋學員姓名、Email 或資源名稱..."
            className="w-full pl-9 pr-3 py-2 border rounded-lg text-sm"
          />
        </div>
        <div className="relative min-w-[200px]">
          <select
            value={filterUser}
            onChange={(e) => setFilterUser(e.target.value)}
            className="w-full px-3 py-2 border rounded-lg text-sm appearance-none bg-white"
          >
            <option value="">所有學員</option>
            {uniqueUsers.sort((a, b) => (userDownloadCounts[b.email] || 0) - (userDownloadCounts[a.email] || 0)).map((u) => (
              <option key={u.email} value={u.email}>{u.name || u.email}（{userDownloadCounts[u.email]} 次）</option>
            ))}
          </select>
        </div>
        {(searchTerm || filterUser) && (
          <button onClick={() => { setSearchTerm(""); setFilterUser(""); }} className="flex items-center gap-1 px-3 py-2 border rounded-lg text-sm text-muted-foreground hover:bg-muted">
            <X className="w-3.5 h-3.5" />清除篩選
          </button>
        )}
      </div>

      {loading ? (
        <div className="flex justify-center py-20"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-20 text-muted-foreground">
          <Download className="w-12 h-12 mx-auto mb-3 opacity-30" />
          <p className="text-lg mb-1">{logs.length === 0 ? "尚無下載紀錄" : "找不到符合條件的紀錄"}</p>
          {logs.length === 0 && <p className="text-sm">學員下載資源後會自動記錄在此</p>}
        </div>
      ) : (
        <>
          <p className="text-sm text-muted-foreground mb-2">共 {filtered.length} 筆紀錄{searchTerm || filterUser ? "（已篩選）" : ""}</p>
          <div className="bg-white rounded-2xl border border-border shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/30">
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground">時間</th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground">學員</th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground">Email</th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground">下載資源</th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground">IP 位址</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((log) => (
                    <tr key={log.id} className="border-b last:border-0 hover:bg-muted/20">
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                          <Calendar className="w-3 h-3" />
                          {new Date(log.createdAt).toLocaleString("zh-TW")}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className="font-medium text-foreground">{log.userName || "—"}</span>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">{log.userEmail}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5">
                          <FileDown className="w-3.5 h-3.5 text-primary flex-shrink-0" />
                          <span className="text-foreground">{log.resourceTitle}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground font-mono">{log.ipAddress || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          {page < totalPages && (
            <div className="text-center mt-4">
              <button onClick={() => fetchLogs(page + 1)} className="px-4 py-2 bg-primary text-white rounded-lg text-sm hover:bg-primary/90">
                載入更多紀錄（第 {page + 1}/{totalPages} 頁）
              </button>
            </div>
          )}
        </>
      )}

      {!loading && uniqueUsers.length > 0 && (
        <div className="mt-8">
          <h2 className="text-lg font-bold text-foreground mb-4 flex items-center gap-2">
            <User className="w-5 h-5 text-primary" />
            學員下載統計
          </h2>
          <div className="bg-white rounded-2xl border border-border shadow-sm overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/30">
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">學員</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">Email</th>
                  <th className="text-center px-4 py-3 font-medium text-muted-foreground">下載次數</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">首次下載</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">最近下載</th>
                </tr>
              </thead>
              <tbody>
                {uniqueUsers.sort((a, b) => (userDownloadCounts[b.email] || 0) - (userDownloadCounts[a.email] || 0)).map((u) => {
                  const userLogs = logs.filter((l) => l.userEmail === u.email);
                  const firstDownload = userLogs[userLogs.length - 1]?.createdAt;
                  const lastDownload = userLogs[0]?.createdAt;
                  return (
                    <tr key={u.email} className="border-b last:border-0 hover:bg-muted/20 cursor-pointer" onClick={() => { setFilterUser(u.email); window.scrollTo({ top: 0, behavior: "smooth" }); }}>
                      <td className="px-4 py-3 font-medium text-foreground">{u.name || "—"}</td>
                      <td className="px-4 py-3 text-muted-foreground">{u.email}</td>
                      <td className="px-4 py-3 text-center">
                        <span className="inline-flex items-center justify-center px-2.5 py-0.5 rounded-full bg-primary/10 text-primary font-bold text-xs">
                          {userDownloadCounts[u.email]}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">{firstDownload ? new Date(firstDownload).toLocaleDateString("zh-TW") : "—"}</td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">{lastDownload ? new Date(lastDownload).toLocaleDateString("zh-TW") : "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
