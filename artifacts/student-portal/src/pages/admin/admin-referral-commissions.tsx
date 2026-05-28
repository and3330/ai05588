import React from "react";
import { Link } from "wouter";
import { useGetMe } from "@workspace/api-client-react";
import { ArrowLeft, Loader2, Coins, Search, X, User, Calendar, TrendingUp, Users } from "lucide-react";

interface Commission {
  id: number;
  referrer_id: number;
  referee_id: number;
  referrer_name: string | null;
  referrer_email: string | null;
  referee_name: string | null;
  referee_email: string | null;
  order_type: string;
  order_id: number | null;
  order_amount: number;
  commission_amount: number;
  description: string | null;
  status: "pending" | "confirmed" | "cancelled";
  confirmed_at: string | null;
  created_at: string;
}

const STATUS_LABEL: Record<string, string> = {
  pending: "待確認",
  confirmed: "已確認",
  cancelled: "已取消",
};

const STATUS_STYLE: Record<string, string> = {
  pending: "bg-amber-100 text-amber-700",
  confirmed: "bg-emerald-100 text-emerald-700",
  cancelled: "bg-gray-200 text-gray-600",
};

export default function AdminReferralCommissions() {
  const { data: user } = useGetMe();
  const [list, setList] = React.useState<Commission[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [filterStatus, setFilterStatus] = React.useState("");
  const [search, setSearch] = React.useState("");

  const fetchList = async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (filterStatus) qs.set("status", filterStatus);
      if (search.trim()) qs.set("search", search.trim());
      const r = await fetch(`/api/admin/referral/commissions?${qs.toString()}`, { credentials: "include" });
      if (r.ok) setList(await r.json());
    } catch {}
    setLoading(false);
  };

  React.useEffect(() => { fetchList(); }, []);

  React.useEffect(() => {
    const t = setTimeout(() => fetchList(), 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filterStatus, search]);

  if (user?.role !== "admin") {
    return <div className="text-center py-20 text-muted-foreground">沒有權限</div>;
  }

  const totalConfirmed = list.filter((c) => c.status === "confirmed").reduce((s, c) => s + c.commission_amount, 0);
  const totalPending = list.filter((c) => c.status === "pending").reduce((s, c) => s + c.commission_amount, 0);
  const uniqueReferrers = new Set(list.map((c) => c.referrer_id)).size;

  const byReferrer = new Map<number, { name: string; email: string; total: number; pending: number; count: number }>();
  for (const c of list) {
    const cur = byReferrer.get(c.referrer_id) || { name: c.referrer_name || "—", email: c.referrer_email || "", total: 0, pending: 0, count: 0 };
    cur.total += c.commission_amount;
    if (c.status === "pending") cur.pending += c.commission_amount;
    cur.count += 1;
    byReferrer.set(c.referrer_id, cur);
  }
  const referrerRanking = Array.from(byReferrer.entries())
    .map(([id, v]) => ({ id, ...v }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 10);

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <div className="flex items-center gap-3 mb-6">
        <Link href="/admin/orders">
          <button className="p-2 rounded-lg hover:bg-muted transition-colors"><ArrowLeft className="w-5 h-5" /></button>
        </Link>
        <div className="flex-1">
          <h1 className="text-2xl font-display font-bold text-foreground">推薦分潤明細</h1>
          <p className="text-sm text-muted-foreground mt-1">所有學員推薦帶來的抽成紀錄；最新 500 筆。</p>
        </div>
        <Link href="/admin/referral-withdrawals">
          <button className="px-3 py-2 text-sm border rounded-lg hover:bg-muted">提領申請</button>
        </Link>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
        <div className="bg-white rounded-2xl border border-border shadow-sm p-4">
          <div className="flex items-center gap-2 mb-1">
            <Coins className="w-4 h-4 text-emerald-600" />
            <span className="text-sm font-medium text-muted-foreground">已確認分潤</span>
          </div>
          <p className="text-2xl font-bold text-foreground">NT$ {totalConfirmed.toLocaleString()}</p>
        </div>
        <div className="bg-white rounded-2xl border border-border shadow-sm p-4">
          <div className="flex items-center gap-2 mb-1">
            <Coins className="w-4 h-4 text-amber-600" />
            <span className="text-sm font-medium text-muted-foreground">待確認分潤</span>
          </div>
          <p className="text-2xl font-bold text-foreground">NT$ {totalPending.toLocaleString()}</p>
        </div>
        <div className="bg-white rounded-2xl border border-border shadow-sm p-4">
          <div className="flex items-center gap-2 mb-1">
            <Users className="w-4 h-4 text-blue-600" />
            <span className="text-sm font-medium text-muted-foreground">推薦人數</span>
          </div>
          <p className="text-2xl font-bold text-foreground">{uniqueReferrers}</p>
        </div>
        <div className="bg-white rounded-2xl border border-border shadow-sm p-4">
          <div className="flex items-center gap-2 mb-1">
            <TrendingUp className="w-4 h-4 text-primary" />
            <span className="text-sm font-medium text-muted-foreground">紀錄筆數</span>
          </div>
          <p className="text-2xl font-bold text-foreground">{list.length}</p>
        </div>
      </div>

      <div className="flex gap-3 mb-4 flex-wrap">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="搜尋推薦人 / 被推薦人 姓名或 Email..."
            className="w-full pl-9 pr-3 py-2 border rounded-lg text-sm"
          />
        </div>
        <select
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
          className="px-3 py-2 border rounded-lg text-sm bg-white"
        >
          <option value="">所有狀態</option>
          <option value="pending">待確認</option>
          <option value="confirmed">已確認</option>
          <option value="cancelled">已取消</option>
        </select>
        {(search || filterStatus) && (
          <button onClick={() => { setSearch(""); setFilterStatus(""); }} className="flex items-center gap-1 px-3 py-2 border rounded-lg text-sm text-muted-foreground hover:bg-muted">
            <X className="w-3.5 h-3.5" />清除
          </button>
        )}
      </div>

      {loading ? (
        <div className="flex justify-center py-20"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>
      ) : list.length === 0 ? (
        <div className="text-center py-20 text-muted-foreground">
          <Coins className="w-12 h-12 mx-auto mb-3 opacity-30" />
          <p className="text-lg">目前沒有分潤紀錄</p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-border shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/30">
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">時間</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">推薦人</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">被推薦人</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">訂單</th>
                  <th className="text-right px-4 py-3 font-medium text-muted-foreground">訂單金額</th>
                  <th className="text-right px-4 py-3 font-medium text-muted-foreground">分潤金額</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">狀態</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">說明</th>
                </tr>
              </thead>
              <tbody>
                {list.map((c) => (
                  <tr key={c.id} className="border-b last:border-0 hover:bg-muted/20">
                    <td className="px-4 py-3 whitespace-nowrap text-xs text-muted-foreground">
                      <div className="flex items-center gap-1.5">
                        <Calendar className="w-3 h-3" />
                        {new Date(c.created_at).toLocaleString("zh-TW")}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        <User className="w-3.5 h-3.5 text-emerald-600 flex-shrink-0" />
                        <div>
                          <div className="font-medium text-foreground">{c.referrer_name || "—"}</div>
                          <div className="text-xs text-muted-foreground">{c.referrer_email || "—"}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        <User className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />
                        <div>
                          <div className="text-foreground">{c.referee_name || "—"}</div>
                          <div className="text-xs text-muted-foreground">{c.referee_email || "—"}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap">
                      {c.order_type}{c.order_id ? ` #${c.order_id}` : ""}
                    </td>
                    <td className="px-4 py-3 text-right text-muted-foreground whitespace-nowrap">NT$ {c.order_amount.toLocaleString()}</td>
                    <td className="px-4 py-3 text-right font-bold text-emerald-700 whitespace-nowrap">+NT$ {c.commission_amount.toLocaleString()}</td>
                    <td className="px-4 py-3">
                      <span className={`inline-block px-2 py-0.5 rounded text-xs font-medium ${STATUS_STYLE[c.status]}`}>
                        {STATUS_LABEL[c.status]}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground max-w-[200px] truncate" title={c.description || ""}>
                      {c.description || "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {!loading && referrerRanking.length > 0 && (
        <div className="mt-8">
          <h2 className="text-lg font-bold text-foreground mb-4 flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-primary" />
            推薦人排行（前 10 名）
          </h2>
          <div className="bg-white rounded-2xl border border-border shadow-sm overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/30">
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground w-12">#</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">推薦人</th>
                  <th className="text-center px-4 py-3 font-medium text-muted-foreground">筆數</th>
                  <th className="text-right px-4 py-3 font-medium text-muted-foreground">待確認</th>
                  <th className="text-right px-4 py-3 font-medium text-muted-foreground">累計分潤</th>
                </tr>
              </thead>
              <tbody>
                {referrerRanking.map((r, idx) => (
                  <tr key={r.id} className="border-b last:border-0 hover:bg-muted/20">
                    <td className="px-4 py-3 text-muted-foreground font-bold">{idx + 1}</td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-foreground">{r.name}</div>
                      <div className="text-xs text-muted-foreground">{r.email}</div>
                    </td>
                    <td className="px-4 py-3 text-center">{r.count}</td>
                    <td className="px-4 py-3 text-right text-amber-700">NT$ {r.pending.toLocaleString()}</td>
                    <td className="px-4 py-3 text-right font-bold text-emerald-700">NT$ {r.total.toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
