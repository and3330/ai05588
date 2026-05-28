import React from "react";
import { Link } from "wouter";
import { useGetMe } from "@workspace/api-client-react";
import { ArrowLeft, Loader2, Banknote, Search, X, Check, XCircle, Clock, User, Calendar, FileText } from "lucide-react";

interface Withdrawal {
  id: number;
  user_id: number;
  user_name: string | null;
  user_email: string | null;
  amount: number;
  fee: number;
  bank_name: string | null;
  bank_account: string | null;
  status: "pending" | "approved" | "rejected";
  admin_note: string | null;
  processed_at: string | null;
  created_at: string;
}

const STATUS_LABEL: Record<string, string> = {
  pending: "待審核",
  approved: "已核准",
  rejected: "已退回",
};

const STATUS_STYLE: Record<string, string> = {
  pending: "bg-amber-100 text-amber-700",
  approved: "bg-emerald-100 text-emerald-700",
  rejected: "bg-rose-100 text-rose-700",
};

export default function AdminReferralWithdrawals() {
  const { data: user } = useGetMe();
  const [list, setList] = React.useState<Withdrawal[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [filterStatus, setFilterStatus] = React.useState<string>("");
  const [search, setSearch] = React.useState("");
  const [acting, setActing] = React.useState<number | null>(null);
  const [rejectingId, setRejectingId] = React.useState<number | null>(null);
  const [rejectNote, setRejectNote] = React.useState("");

  const fetchList = async () => {
    setLoading(true);
    try {
      const r = await fetch("/api/admin/referral/withdrawals", { credentials: "include" });
      if (r.ok) setList(await r.json());
    } catch {}
    setLoading(false);
  };

  React.useEffect(() => { fetchList(); }, []);

  if (user?.role !== "admin") {
    return <div className="text-center py-20 text-muted-foreground">沒有權限</div>;
  }

  const filtered = list.filter((w) => {
    if (filterStatus && w.status !== filterStatus) return false;
    if (search) {
      const t = search.toLowerCase();
      const hit = (w.user_name || "").toLowerCase().includes(t)
        || (w.user_email || "").toLowerCase().includes(t)
        || (w.bank_name || "").toLowerCase().includes(t)
        || (w.bank_account || "").toLowerCase().includes(t);
      if (!hit) return false;
    }
    return true;
  });

  const pendingCount = list.filter((w) => w.status === "pending").length;
  const pendingAmount = list.filter((w) => w.status === "pending").reduce((s, w) => s + w.amount, 0);
  const approvedAmount = list.filter((w) => w.status === "approved").reduce((s, w) => s + w.amount, 0);

  const approve = async (id: number) => {
    if (!confirm("確定核准此筆提領？核准後系統不會自動轉帳，請手動匯款後再標記。")) return;
    setActing(id);
    try {
      const r = await fetch(`/api/admin/referral/withdrawals/${id}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "approved" }),
      });
      if (r.ok) await fetchList();
      else alert("審核失敗");
    } catch {
      alert("審核失敗");
    }
    setActing(null);
  };

  const openReject = (id: number) => {
    setRejectingId(id);
    setRejectNote("");
  };

  const submitReject = async () => {
    if (!rejectingId) return;
    setActing(rejectingId);
    try {
      const r = await fetch(`/api/admin/referral/withdrawals/${rejectingId}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "rejected", adminNote: rejectNote || null }),
      });
      if (r.ok) {
        setRejectingId(null);
        setRejectNote("");
        await fetchList();
      } else alert("退回失敗");
    } catch {
      alert("退回失敗");
    }
    setActing(null);
  };

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <div className="flex items-center gap-3 mb-6">
        <Link href="/admin/orders">
          <button className="p-2 rounded-lg hover:bg-muted transition-colors"><ArrowLeft className="w-5 h-5" /></button>
        </Link>
        <div className="flex-1">
          <h1 className="text-2xl font-display font-bold text-foreground">推薦分潤提領申請</h1>
          <p className="text-sm text-muted-foreground mt-1">學員按「申請提領」後送進這裡，核准後請手動匯款；退回會自動退回學員餘額。</p>
        </div>
        <Link href="/admin/referral-commissions">
          <button className="px-3 py-2 text-sm border rounded-lg hover:bg-muted">分潤明細</button>
        </Link>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <div className="bg-white rounded-2xl border border-border shadow-sm p-4">
          <div className="flex items-center gap-2 mb-1">
            <Clock className="w-4 h-4 text-amber-600" />
            <span className="text-sm font-medium text-muted-foreground">待審核件數</span>
          </div>
          <p className="text-2xl font-bold text-foreground">{pendingCount}</p>
        </div>
        <div className="bg-white rounded-2xl border border-border shadow-sm p-4">
          <div className="flex items-center gap-2 mb-1">
            <Banknote className="w-4 h-4 text-amber-600" />
            <span className="text-sm font-medium text-muted-foreground">待審核總金額</span>
          </div>
          <p className="text-2xl font-bold text-foreground">NT$ {pendingAmount.toLocaleString()}</p>
        </div>
        <div className="bg-white rounded-2xl border border-border shadow-sm p-4">
          <div className="flex items-center gap-2 mb-1">
            <Check className="w-4 h-4 text-emerald-600" />
            <span className="text-sm font-medium text-muted-foreground">累計核准金額</span>
          </div>
          <p className="text-2xl font-bold text-foreground">NT$ {approvedAmount.toLocaleString()}</p>
        </div>
      </div>

      <div className="flex gap-3 mb-4 flex-wrap">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="搜尋學員姓名 / Email / 銀行 / 帳號..."
            className="w-full pl-9 pr-3 py-2 border rounded-lg text-sm"
          />
        </div>
        <select
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
          className="px-3 py-2 border rounded-lg text-sm bg-white"
        >
          <option value="">所有狀態</option>
          <option value="pending">待審核</option>
          <option value="approved">已核准</option>
          <option value="rejected">已退回</option>
        </select>
        {(search || filterStatus) && (
          <button onClick={() => { setSearch(""); setFilterStatus(""); }} className="flex items-center gap-1 px-3 py-2 border rounded-lg text-sm text-muted-foreground hover:bg-muted">
            <X className="w-3.5 h-3.5" />清除
          </button>
        )}
      </div>

      {loading ? (
        <div className="flex justify-center py-20"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-20 text-muted-foreground">
          <Banknote className="w-12 h-12 mx-auto mb-3 opacity-30" />
          <p className="text-lg">{list.length === 0 ? "目前沒有提領申請" : "找不到符合條件的紀錄"}</p>
        </div>
      ) : (
        <>
          <p className="text-sm text-muted-foreground mb-2">共 {filtered.length} 筆{search || filterStatus ? "（已篩選）" : ""}</p>
          <div className="bg-white rounded-2xl border border-border shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/30">
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground">申請時間</th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground">學員</th>
                    <th className="text-right px-4 py-3 font-medium text-muted-foreground">金額</th>
                    <th className="text-right px-4 py-3 font-medium text-muted-foreground">手續費</th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground">收款銀行 / 帳號</th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground">狀態</th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground">處理時間</th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground">備註</th>
                    <th className="text-right px-4 py-3 font-medium text-muted-foreground">操作</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((w) => (
                    <tr key={w.id} className="border-b last:border-0 hover:bg-muted/20 align-top">
                      <td className="px-4 py-3 whitespace-nowrap text-xs text-muted-foreground">
                        <div className="flex items-center gap-1.5">
                          <Calendar className="w-3 h-3" />
                          {new Date(w.created_at).toLocaleString("zh-TW")}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5">
                          <User className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />
                          <div>
                            <div className="font-medium text-foreground">{w.user_name || "—"}</div>
                            <div className="text-xs text-muted-foreground">{w.user_email || "—"}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right font-bold text-foreground whitespace-nowrap">NT$ {w.amount.toLocaleString()}</td>
                      <td className="px-4 py-3 text-right text-xs text-muted-foreground whitespace-nowrap">NT$ {w.fee}</td>
                      <td className="px-4 py-3 text-xs">
                        <div className="text-foreground">{w.bank_name || "—"}</div>
                        <div className="font-mono text-muted-foreground">{w.bank_account || "—"}</div>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`inline-block px-2 py-0.5 rounded text-xs font-medium ${STATUS_STYLE[w.status]}`}>
                          {STATUS_LABEL[w.status]}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap">
                        {w.processed_at ? new Date(w.processed_at).toLocaleString("zh-TW") : "—"}
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground max-w-[200px]">
                        {w.admin_note ? (
                          <div className="flex items-start gap-1">
                            <FileText className="w-3 h-3 mt-0.5 flex-shrink-0" />
                            <span>{w.admin_note}</span>
                          </div>
                        ) : "—"}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        {w.status === "pending" ? (
                          <div className="flex gap-2 justify-end">
                            <button
                              onClick={() => approve(w.id)}
                              disabled={acting === w.id}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-600 text-white text-xs hover:bg-emerald-700 disabled:opacity-50"
                            >
                              <Check className="w-3.5 h-3.5" /> 核准
                            </button>
                            <button
                              onClick={() => openReject(w.id)}
                              disabled={acting === w.id}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-rose-300 text-rose-600 text-xs hover:bg-rose-50 disabled:opacity-50"
                            >
                              <XCircle className="w-3.5 h-3.5" /> 退回
                            </button>
                          </div>
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {rejectingId !== null && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4" onClick={() => setRejectingId(null)}>
          <div className="bg-white rounded-2xl max-w-md w-full p-6" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-lg font-bold mb-2">退回提領申請</h3>
            <p className="text-sm text-muted-foreground mb-4">退回後系統會自動把金額退回學員餘額。請填寫退回原因，學員會看到。</p>
            <textarea
              value={rejectNote}
              onChange={(e) => setRejectNote(e.target.value)}
              rows={3}
              placeholder="例：銀行帳號錯誤、未達最低提領金額…"
              className="w-full border rounded-lg p-2 text-sm mb-4"
            />
            <div className="flex justify-end gap-2">
              <button onClick={() => setRejectingId(null)} className="px-3 py-2 border rounded-lg text-sm hover:bg-muted">取消</button>
              <button
                onClick={submitReject}
                disabled={acting === rejectingId}
                className="px-3 py-2 bg-rose-600 text-white rounded-lg text-sm hover:bg-rose-700 disabled:opacity-50"
              >
                確認退回
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
