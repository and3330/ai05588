import React from "react";
import { Link } from "wouter";
import { useGetMe } from "@workspace/api-client-react";
import { ArrowLeft, Loader2, Package, Search, Filter, ShoppingCart, Coins, Mail } from "lucide-react";

interface Order {
  id: number;
  orderNumber: string;
  productName: string;
  amount: number;
  status: string;
  paymentMethod: string | null;
  paymentGateway?: string | null;
  note: string | null;
  createdAt: string;
  updatedAt: string;
  userId: number;
  userName: string | null;
  userEmail: string | null;
  source?: "order" | "purchase";
}

const statusLabels: Record<string, string> = {
  pending: "待處理",
  paid: "已付款",
  failed: "失敗",
  refunded: "已退款",
  completed: "已完成",
};

const statusColors: Record<string, string> = {
  pending: "bg-amber-100 text-amber-700",
  paid: "bg-green-100 text-green-700",
  failed: "bg-red-100 text-red-700",
  refunded: "bg-gray-100 text-gray-600",
  completed: "bg-green-100 text-green-700",
};

export default function AdminOrders() {
  const { data: user } = useGetMe();
  const [orders, setOrders] = React.useState<Order[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState("all");
  const [sourceFilter, setSourceFilter] = React.useState("all");
  const [editingId, setEditingId] = React.useState<number | null>(null);
  const [editSource, setEditSource] = React.useState<string>("");
  const [editStatus, setEditStatus] = React.useState("");
  const [editNote, setEditNote] = React.useState("");
  const [resendingId, setResendingId] = React.useState<number | null>(null);
  const [resendMsg, setResendMsg] = React.useState<{ id: number; ok: boolean; text: string } | null>(null);

  const fetchOrders = React.useCallback(async () => {
    try {
      const res = await fetch(`/api/admin/orders`, { credentials: "include" });
      if (res.ok) {
        const data = await res.json();
        setOrders(data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  if (user?.role !== "admin") {
    return <div className="text-center py-20 text-muted-foreground">沒有權限</div>;
  }

  const purchaseCount = orders.filter((o) => o.source === "purchase").length;
  const topupCount = orders.filter((o) => o.source === "order").length;

  const filteredOrders = orders.filter((o) => {
    const matchSearch =
      !search ||
      o.orderNumber.toLowerCase().includes(search.toLowerCase()) ||
      o.userName?.toLowerCase().includes(search.toLowerCase()) ||
      o.userEmail?.toLowerCase().includes(search.toLowerCase()) ||
      o.productName.toLowerCase().includes(search.toLowerCase());
    const matchStatus = statusFilter === "all" || o.status === statusFilter;
    const matchSource = sourceFilter === "all" || o.source === sourceFilter;
    return matchSearch && matchStatus && matchSource;
  });

  const handleResendWelcome = async (id: number) => {
    setResendingId(id);
    setResendMsg(null);
    try {
      const res = await fetch(`/api/admin/purchases/${id}/resend-welcome`, {
        method: "POST",
        credentials: "include",
      });
      const data = await res.json();
      setResendMsg({ id, ok: res.ok, text: data.message });
    } catch {
      setResendMsg({ id, ok: false, text: "發送失敗" });
    }
    setResendingId(null);
  };

  const handleSaveOrder = async (id: number) => {
    try {
      const endpoint = editSource === "purchase"
        ? `/api/admin/purchases/${id}`
        : `/api/admin/orders/${id}`;
      const body = editSource === "purchase"
        ? { status: editStatus }
        : { status: editStatus, note: editNote };
      const res = await fetch(endpoint, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(body),
      });
      if (res.ok) {
        setEditingId(null);
        fetchOrders();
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
          <h1 className="text-2xl font-display font-bold text-foreground">訂單管理</h1>
          <p className="text-sm text-muted-foreground mt-1">查看並管理所有學員訂單</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-purple-50 border border-purple-100">
            <ShoppingCart className="w-4 h-4 text-purple-600" />
            <span className="font-bold text-purple-600 text-sm">{purchaseCount} 筆課程</span>
          </div>
          <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-blue-50 border border-blue-100">
            <Coins className="w-4 h-4 text-blue-600" />
            <span className="font-bold text-blue-600 text-sm">{topupCount} 筆充值</span>
          </div>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-3 mb-6">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="搜尋訂單編號、學員名稱..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-border bg-white text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
        </div>
        <div className="flex items-center gap-2">
          <Filter className="w-4 h-4 text-muted-foreground" />
          <select
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value)}
            className="px-3 py-2.5 rounded-xl border border-border bg-white text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
          >
            <option value="all">全部類型</option>
            <option value="purchase">課程購買</option>
            <option value="order">積分充值</option>
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2.5 rounded-xl border border-border bg-white text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
          >
            <option value="all">全部狀態</option>
            <option value="pending">待處理</option>
            <option value="paid">已付款</option>
            <option value="failed">失敗</option>
            <option value="refunded">已退款</option>
          </select>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="text-center py-20">
          <Package className="w-12 h-12 text-muted-foreground/40 mx-auto mb-3" />
          <p className="text-muted-foreground">目前沒有訂單資料</p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-border bg-white shadow-sm">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/30">
                <th className="text-left px-4 py-3 font-semibold text-foreground">類型</th>
                <th className="text-left px-4 py-3 font-semibold text-foreground">訂單編號</th>
                <th className="text-left px-4 py-3 font-semibold text-foreground">學員</th>
                <th className="text-left px-4 py-3 font-semibold text-foreground">商品</th>
                <th className="text-right px-4 py-3 font-semibold text-foreground">金額</th>
                <th className="text-center px-4 py-3 font-semibold text-foreground">狀態</th>
                <th className="text-left px-4 py-3 font-semibold text-foreground">時間</th>
                <th className="text-center px-4 py-3 font-semibold text-foreground">操作</th>
              </tr>
            </thead>
            <tbody>
              {filteredOrders.map((order) => {
                const isPurchase = order.source === "purchase";
                return (
                  <tr key={`${order.source}-${order.id}`} className="border-b border-border/50 hover:bg-muted/20 transition-colors">
                    <td className="px-4 py-3">
                      <div className="flex flex-col gap-1">
                        <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium ${isPurchase ? "bg-purple-100 text-purple-700" : "bg-blue-100 text-blue-700"}`}>
                          {isPurchase ? <ShoppingCart className="w-3 h-3" /> : <Coins className="w-3 h-3" />}
                          {isPurchase ? "課程" : "充值"}
                        </span>
                        {order.paymentGateway === "airwallex" && (
                          <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium bg-cyan-100 text-cyan-700">
                            Airwallex
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs">{order.orderNumber}</td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-foreground">{order.userName || "—"}</div>
                      <div className="text-xs text-muted-foreground">{order.userEmail}</div>
                    </td>
                    <td className="px-4 py-3 text-foreground">{order.productName}</td>
                    <td className="px-4 py-3 text-right font-bold text-foreground">
                      NT$ {order.amount.toLocaleString()}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className={`inline-block px-2.5 py-1 rounded-lg text-xs font-medium ${statusColors[order.status] || "bg-gray-100 text-gray-600"}`}>
                        {statusLabels[order.status] || order.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground text-xs">
                      {new Date(order.createdAt).toLocaleString("zh-TW")}
                    </td>
                    <td className="px-4 py-3 text-center">
                      {editingId === order.id ? (
                        <div className="flex flex-col gap-2 min-w-[160px]">
                          <select
                            value={editStatus}
                            onChange={(e) => setEditStatus(e.target.value)}
                            className="px-2 py-1 rounded-lg border border-border text-xs"
                          >
                            <option value="pending">待處理</option>
                            {isPurchase ? (
                              <option value="completed">已完成</option>
                            ) : (
                              <option value="paid">已付款</option>
                            )}
                            <option value="failed">失敗</option>
                            <option value="refunded">已退款</option>
                          </select>
                          {!isPurchase && (
                            <input
                              value={editNote}
                              onChange={(e) => setEditNote(e.target.value)}
                              placeholder="備註..."
                              className="px-2 py-1 rounded-lg border border-border text-xs"
                            />
                          )}
                          <div className="flex gap-1">
                            <button
                              onClick={() => handleSaveOrder(order.id)}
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
                      ) : (
                        <div className="flex flex-col items-center gap-1.5">
                          <button
                            onClick={() => {
                              setEditingId(order.id);
                              setEditSource(order.source || "order");
                              setEditStatus(order.status);
                              setEditNote(order.note || "");
                            }}
                            className="px-3 py-1.5 bg-muted hover:bg-muted/80 text-foreground rounded-lg text-xs font-medium transition-colors"
                          >
                            編輯
                          </button>
                          {isPurchase && (order.status === "completed" || order.status === "paid") && (
                            <>
                              <button
                                onClick={() => handleResendWelcome(order.id)}
                                disabled={resendingId === order.id}
                                className="inline-flex items-center gap-1 px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-lg text-xs font-medium transition-colors disabled:opacity-50"
                              >
                                {resendingId === order.id ? (
                                  <Loader2 className="w-3 h-3 animate-spin" />
                                ) : (
                                  <Mail className="w-3 h-3" />
                                )}
                                補發歡迎信
                              </button>
                              {resendMsg && resendMsg.id === order.id && (
                                <span className={`text-[11px] ${resendMsg.ok ? "text-green-600" : "text-red-600"}`}>
                                  {resendMsg.text}
                                </span>
                              )}
                            </>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
