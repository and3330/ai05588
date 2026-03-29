import { useState, useEffect } from "react";
import { Loader2, FileCheck, Search, Download } from "lucide-react";

interface Agreement {
  id: number;
  userId: number;
  contractVersion: string;
  agreedAt: string;
  ipAddress: string | null;
  stripeCheckoutSessionId: string | null;
  createdAt: string;
  userName: string | null;
  userEmail: string | null;
}

export default function AdminAgreements() {
  const [agreements, setAgreements] = useState<Agreement[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  useEffect(() => {
    fetch("/api/admin/agreements", { credentials: "include" })
      .then((r) => r.json())
      .then((data) => setAgreements(data))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const filtered = agreements.filter((a) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return (
      (a.userName?.toLowerCase().includes(q)) ||
      (a.userEmail?.toLowerCase().includes(q)) ||
      a.contractVersion.toLowerCase().includes(q) ||
      (a.ipAddress?.includes(q))
    );
  });

  const handleExportCSV = () => {
    const headers = ["ID", "學員姓名", "Email", "合約版本", "同意時間", "IP 位址", "Stripe Session"];
    const rows = filtered.map((a) => [
      a.id,
      a.userName || "",
      a.userEmail || "",
      a.contractVersion,
      new Date(a.agreedAt).toLocaleString("zh-TW"),
      a.ipAddress || "",
      a.stripeCheckoutSessionId || "",
    ]);
    const csv = [headers.join(","), ...rows.map((r) => r.map((c) => `"${c}"`).join(","))].join("\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `合約記錄_${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
            <FileCheck className="w-7 h-7 text-primary" />
            合約記錄管理
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            查看所有學員的購課合約同意記錄（共 {agreements.length} 筆）
          </p>
        </div>
        <button
          onClick={handleExportCSV}
          disabled={filtered.length === 0}
          className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-xl text-sm font-medium hover:bg-primary/90 transition-colors disabled:opacity-50"
        >
          <Download className="w-4 h-4" />
          匯出 CSV
        </button>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="搜尋學員姓名、Email、合約版本、IP..."
          className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-border bg-white text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
        />
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-20">
          <FileCheck className="w-12 h-12 text-muted-foreground/40 mx-auto mb-3" />
          <p className="text-muted-foreground">目前沒有合約記錄</p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-border bg-white shadow-sm">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/30">
                <th className="text-left px-4 py-3 font-semibold text-foreground">ID</th>
                <th className="text-left px-4 py-3 font-semibold text-foreground">學員</th>
                <th className="text-center px-4 py-3 font-semibold text-foreground">合約版本</th>
                <th className="text-left px-4 py-3 font-semibold text-foreground">同意時間</th>
                <th className="text-left px-4 py-3 font-semibold text-foreground">IP 位址</th>
                <th className="text-left px-4 py-3 font-semibold text-foreground">付款方式</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((a) => (
                <tr key={a.id} className="border-b border-border/50 hover:bg-muted/20 transition-colors">
                  <td className="px-4 py-3 font-mono text-xs text-muted-foreground">#{a.id}</td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-foreground">{a.userName || "—"}</div>
                    <div className="text-xs text-muted-foreground">{a.userEmail}</div>
                  </td>
                  <td className="px-4 py-3 text-center">
                    <span className="inline-block px-2.5 py-1 rounded-lg text-xs font-medium bg-blue-100 text-blue-700">
                      {a.contractVersion}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground text-xs">
                    {new Date(a.agreedAt).toLocaleString("zh-TW")}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-muted-foreground">
                    {a.ipAddress || "—"}
                  </td>
                  <td className="px-4 py-3">
                    {a.stripeCheckoutSessionId ? (
                      <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium bg-green-100 text-green-700">
                        信用卡
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium bg-orange-100 text-orange-700">
                        預購單 / 分期
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
