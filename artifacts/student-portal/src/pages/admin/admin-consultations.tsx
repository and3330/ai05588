import React from "react";
import { Link } from "wouter";
import { useGetMe } from "@workspace/api-client-react";
import { ArrowLeft, Loader2, CalendarCheck, Search, Filter, Gift, Clock } from "lucide-react";
import { cn } from "@/lib/utils";

interface ConsultationBooking {
  id: number;
  userId: number;
  planType: string;
  amount: number;
  currency: string;
  status: string;
  stripeCheckoutSessionId: string | null;
  note: string | null;
  createdAt: string;
  updatedAt: string;
  userName: string | null;
  userEmail: string | null;
}

const planLabels: Record<string, string> = {
  free_30min: "免費 30 分鐘",
  single_hour: "單次 1 小時",
  package_3h: "小時包 A（3h）",
  package_5h: "小時包 B（5h）",
  package_10h: "小時包 C（10h）",
  monthly_retainer: "月費陪跑顧問",
};

const statusLabels: Record<string, string> = {
  pending: "待付款",
  paid: "已付款",
  confirmed: "已確認",
  completed: "已完成",
  cancelled: "已取消",
};

const statusColors: Record<string, string> = {
  pending: "bg-amber-100 text-amber-700",
  paid: "bg-green-100 text-green-700",
  confirmed: "bg-blue-100 text-blue-700",
  completed: "bg-purple-100 text-purple-700",
  cancelled: "bg-gray-100 text-gray-600",
};

export default function AdminConsultations() {
  const { data: user } = useGetMe();
  const [bookings, setBookings] = React.useState<ConsultationBooking[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState("all");
  const [editingId, setEditingId] = React.useState<number | null>(null);
  const [editStatus, setEditStatus] = React.useState("");
  const [editNote, setEditNote] = React.useState("");

  const fetchBookings = React.useCallback(async () => {
    try {
      const res = await fetch("/api/admin/consultations", { credentials: "include" });
      if (res.ok) {
        const data = await res.json();
        setBookings(data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    fetchBookings();
  }, [fetchBookings]);

  if (user?.role !== "admin") {
    return <div className="text-center py-20 text-muted-foreground">沒有權限</div>;
  }

  const freeCount = bookings.filter((b) => b.planType === "free_30min").length;
  const paidCount = bookings.filter((b) => b.planType !== "free_30min").length;
  const pendingFreeCount = bookings.filter((b) => b.planType === "free_30min" && b.status === "pending").length;

  const filtered = bookings.filter((b) => {
    const matchSearch =
      !search ||
      b.userName?.toLowerCase().includes(search.toLowerCase()) ||
      b.userEmail?.toLowerCase().includes(search.toLowerCase());
    const matchStatus = statusFilter === "all" || b.status === statusFilter;
    return matchSearch && matchStatus;
  });

  const handleQuickConfirm = async (id: number) => {
    try {
      const res = await fetch(`/api/admin/consultations/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ status: "confirmed" }),
      });
      if (res.ok) {
        fetchBookings();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleQuickCancel = async (id: number) => {
    if (!confirm("確定要取消此免費諮詢嗎？取消後學員可重新申請。")) return;
    try {
      const res = await fetch(`/api/admin/consultations/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ status: "cancelled" }),
      });
      if (res.ok) {
        fetchBookings();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleSave = async (id: number) => {
    try {
      const res = await fetch(`/api/admin/consultations/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ status: editStatus, note: editNote }),
      });
      if (res.ok) {
        setEditingId(null);
        fetchBookings();
      }
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div>
      <div className="flex items-center gap-4 mb-6">
        <Link href="/admin/lessons">
          <span className="p-2 rounded-xl hover:bg-muted transition-colors cursor-pointer">
            <ArrowLeft className="w-5 h-5 text-muted-foreground" />
          </span>
        </Link>
        <div className="flex-1">
          <h1 className="text-2xl font-display font-bold text-foreground">諮詢管理</h1>
          <p className="text-sm text-muted-foreground mt-1">查看所有學員的一對一諮詢記錄</p>
        </div>
        <div className="flex items-center gap-3 flex-wrap">
          {pendingFreeCount > 0 && (
            <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-amber-50 border border-amber-200">
              <Clock className="w-4 h-4 text-amber-600" />
              <span className="font-bold text-amber-600 text-sm">{pendingFreeCount} 筆待確認</span>
            </div>
          )}
          <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-green-50 border border-green-100">
            <Gift className="w-4 h-4 text-green-600" />
            <span className="font-bold text-green-600 text-sm">{freeCount} 筆免費</span>
          </div>
          <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-purple-50 border border-purple-100">
            <Clock className="w-4 h-4 text-purple-600" />
            <span className="font-bold text-purple-600 text-sm">{paidCount} 筆付費</span>
          </div>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-3 mb-6">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="搜尋學員名稱或 Email..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-border bg-white text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
        </div>
        <div className="flex items-center gap-2">
          <Filter className="w-4 h-4 text-muted-foreground" />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2.5 rounded-xl border border-border bg-white text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
          >
            <option value="all">全部狀態</option>
            <option value="pending">待付款</option>
            <option value="paid">已付款</option>
            <option value="confirmed">已確認</option>
            <option value="completed">已完成</option>
            <option value="cancelled">已取消</option>
          </select>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-20">
          <CalendarCheck className="w-12 h-12 text-muted-foreground/40 mx-auto mb-3" />
          <p className="text-muted-foreground">目前沒有諮詢記錄</p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-border bg-white shadow-sm">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/30">
                <th className="text-left px-4 py-3 font-semibold">學員</th>
                <th className="text-left px-4 py-3 font-semibold">方案</th>
                <th className="text-right px-4 py-3 font-semibold">金額</th>
                <th className="text-center px-4 py-3 font-semibold">狀態</th>
                <th className="text-left px-4 py-3 font-semibold">時間</th>
                <th className="text-left px-4 py-3 font-semibold">備註</th>
                <th className="text-center px-4 py-3 font-semibold">操作</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((b) => (
                <tr key={b.id} className="border-b border-border/50 hover:bg-muted/20 transition-colors">
                  <td className="px-4 py-3">
                    <div className="font-medium text-foreground">{b.userName || "—"}</div>
                    <div className="text-xs text-muted-foreground">{b.userEmail}</div>
                  </td>
                  <td className="px-4 py-3">
                    <span className={cn(
                      "inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium",
                      b.planType === "free_30min" ? "bg-green-100 text-green-700" : "bg-purple-100 text-purple-700"
                    )}>
                      {b.planType === "free_30min" ? <Gift className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
                      {planLabels[b.planType] || b.planType}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right font-bold">
                    {b.amount === 0 ? "免費" : `NT$ ${b.amount.toLocaleString()}`}
                  </td>
                  <td className="px-4 py-3 text-center">
                    <span className={cn("inline-block px-2.5 py-1 rounded-lg text-xs font-medium", statusColors[b.status] || "bg-gray-100 text-gray-600")}>
                      {b.planType === "free_30min" && b.status === "pending" ? "待確認" : (statusLabels[b.status] || b.status)}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground text-xs">
                    {new Date(b.createdAt).toLocaleString("zh-TW")}
                  </td>
                  <td className="px-4 py-3 text-xs text-muted-foreground max-w-[120px] truncate">
                    {b.note || "—"}
                  </td>
                  <td className="px-4 py-3 text-center">
                    {editingId === b.id ? (
                      <div className="flex flex-col gap-2 min-w-[160px]">
                        <select
                          value={editStatus}
                          onChange={(e) => setEditStatus(e.target.value)}
                          className="px-2 py-1 rounded-lg border border-border text-xs"
                        >
                          <option value="pending">待付款</option>
                          <option value="paid">已付款</option>
                          <option value="confirmed">已確認</option>
                          <option value="completed">已完成</option>
                          <option value="cancelled">已取消</option>
                        </select>
                        <input
                          value={editNote}
                          onChange={(e) => setEditNote(e.target.value)}
                          placeholder="備註..."
                          className="px-2 py-1 rounded-lg border border-border text-xs"
                        />
                        <div className="flex gap-1">
                          <button
                            onClick={() => handleSave(b.id)}
                            className="flex-1 px-2 py-1 bg-primary text-white rounded-lg text-xs font-medium"
                          >
                            儲存
                          </button>
                          <button
                            onClick={() => setEditingId(null)}
                            className="flex-1 px-2 py-1 bg-muted text-muted-foreground rounded-lg text-xs"
                          >
                            取消
                          </button>
                        </div>
                      </div>
                    ) : b.planType === "free_30min" && b.status === "pending" ? (
                      <div className="flex gap-1">
                        <button
                          onClick={() => handleQuickConfirm(b.id)}
                          className="px-3 py-1.5 bg-green-600 hover:bg-green-700 text-white rounded-lg text-xs font-medium transition-colors"
                        >
                          確認
                        </button>
                        <button
                          onClick={() => handleQuickCancel(b.id)}
                          className="px-3 py-1.5 bg-red-100 hover:bg-red-200 text-red-700 rounded-lg text-xs font-medium transition-colors"
                        >
                          拒絕
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => {
                          setEditingId(b.id);
                          setEditStatus(b.status);
                          setEditNote(b.note || "");
                        }}
                        className="px-3 py-1.5 bg-muted hover:bg-muted/80 text-foreground rounded-lg text-xs font-medium transition-colors"
                      >
                        編輯
                      </button>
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
