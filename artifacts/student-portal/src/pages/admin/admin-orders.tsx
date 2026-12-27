import React from "react";
import { Link } from "wouter";
import { useGetMe } from "@workspace/api-client-react";
import { ArrowLeft, Loader2, Package, Search, Filter, ShoppingCart, Coins, Mail, CheckSquare, Square, Receipt, FileText, Columns3, Eye, EyeOff, Trash2, Archive, ArchiveRestore, Bell, User, Phone, X, Globe, ChevronDown, ChevronUp, MapPin, FileDown, Check } from "lucide-react";
import { HkInvoice } from "./hk-invoice";
import { NotificationEmailDialog } from "@/components/notification-email-dialog";

interface Order {
  archivedAt?: string | null;
  id: number;
  orderNumber: string;
  gatewayTradeNo?: string | null;
  productName: string;
  amount: number;
  amountTWD?: number;
  currency?: string;
  status: string;
  paymentMethod: string | null;
  paymentGateway?: string | null;
  paymentChannel?: string | null;
  paymentChannelLabel?: string | null;
  channelFeeRate?: string | null;
  channelFeeAmount?: number;
  invoiceRequired?: boolean;
  taxAmount?: number;
  netAmount?: number;
  note: string | null;
  createdAt: string;
  updatedAt: string;
  invoiceSentAt?: string | null;
  ecpayInvoiceNo?: string | null;
  ecpayInvoiceDate?: string | null;
  ecpayInvoicedAt?: string | null;
  customerIdentifier?: string | null;
  planCode?: string | null;
  userId: number;
  userName: string | null;
  userEmail: string | null;
  userPhone: string | null;
  userCourseTier?: string | null;
  source?: "order" | "purchase";
  grantStatus?:
    | { state: "granted"; grantedAt: string; revokedAt: string | null; courseSlugs: string[] }
    | { state: "revoked"; revokedAt: string; courseSlugs: string[] }
    | { state: "none" };
  /** Course orders: whether the course, 500 credits, welcome letter and class vouchers were delivered. */
  fulfillment?: {
    coursesOpened: boolean;
    bonusCredits: boolean;
    welcomeEmail: string | null;
    vouchers: { issued: number; redeemed: number; available: number; expired: number; revoked: number };
  } | null;
  /** Single purchases by existing members: the queued welcome letter's status. */
  welcomeEmail?: string | null;
  /** A course order marked paid by hand whose courses were never opened: offer 補開通. */
  needsFulfillment?: boolean;
}

const AUTO_INVOICE_GATEWAYS = ["ecpay", "newebpay"];
const WELCOME_LABELS: Record<string, { label: string; cls: string }> = {
  sent: { label: "歡迎信已寄", cls: "bg-emerald-100 text-emerald-700" },
  pending: { label: "歡迎信待寄", cls: "bg-amber-100 text-amber-700" },
  processing: { label: "歡迎信寄送中", cls: "bg-amber-100 text-amber-700" },
  retry: { label: "歡迎信重試中", cls: "bg-amber-100 text-amber-700" },
  failed: { label: "歡迎信失敗", cls: "bg-rose-100 text-rose-700" },
  needs_review: { label: "歡迎信待確認", cls: "bg-rose-100 text-rose-700" },
};

function WelcomeBadge({ status }: { status: string | null | undefined }) {
  if (!status) return null;
  const w = WELCOME_LABELS[status] ?? { label: `歡迎信：${status}`, cls: "bg-gray-100 text-gray-600" };
  return <span className={`inline-block px-2 py-0.5 rounded text-[11px] font-medium ${w.cls}`}>{w.label}</span>;
}

/** 組合／班級訂單：課程是否開通、選課券發了幾張用了幾張、積分與歡迎信。 */
function OrderFulfillmentCell({ fulfillment }: { fulfillment: NonNullable<Order["fulfillment"]> }) {
  const v = fulfillment.vouchers;
  return (
    <div className="flex flex-col items-center gap-1" data-testid="order-fulfillment">
      <span className={`inline-block px-2 py-0.5 rounded text-xs font-medium ${fulfillment.coursesOpened ? "bg-violet-100 text-violet-700" : "bg-rose-100 text-rose-700"}`}>
        {fulfillment.coursesOpened ? "課程已開通" : "課程未開通"}
      </span>
      {v.issued > 0 ? (
        <span
          className={`inline-block px-2 py-0.5 rounded text-[11px] font-medium ${v.available > 0 ? "bg-amber-100 text-amber-800" : "bg-emerald-100 text-emerald-700"}`}
          title={`已發 ${v.issued}｜已選課 ${v.redeemed}｜未使用 ${v.available}${v.expired ? `｜過期 ${v.expired}` : ""}${v.revoked ? `｜已收回 ${v.revoked}` : ""}`}
        >
          選課券 發{v.issued}／用{v.redeemed}／剩{v.available}
        </span>
      ) : (
        <span className="text-[11px] text-muted-foreground">無選課券</span>
      )}
      {fulfillment.bonusCredits && <span className="inline-block px-2 py-0.5 rounded text-[11px] font-medium bg-sky-100 text-sky-700">500 積分已送</span>}
      <WelcomeBadge status={fulfillment.welcomeEmail} />
    </div>
  );
}

function GrantStatusBadge({ grantStatus }: { grantStatus: Order["grantStatus"] }) {
  if (!grantStatus || grantStatus.state === "none") {
    return (
      <span className="inline-block px-2 py-0.5 rounded text-xs font-medium bg-gray-100 text-gray-600">
        未發課
      </span>
    );
  }
  if (grantStatus.state === "granted") {
    const date = new Date(grantStatus.grantedAt).toLocaleDateString("zh-TW");
    return (
      <span
        className="inline-block px-2 py-0.5 rounded text-xs font-medium bg-violet-100 text-violet-700"
        title={`課程：${grantStatus.courseSlugs.join("、") || "-"}`}
      >
        已發課 · {date}
      </span>
    );
  }
  const date = new Date(grantStatus.revokedAt).toLocaleDateString("zh-TW");
  return (
    <span
      className="inline-block px-2 py-0.5 rounded text-xs font-medium bg-rose-100 text-rose-700"
      title={`課程：${grantStatus.courseSlugs.join("、") || "-"}`}
    >
      已收回 · {date}
    </span>
  );
}

const CURRENCY_SYMBOLS: Record<string, string> = {
  TWD: "NT$",
  USD: "US$",
  MYR: "RM",
  SGD: "S$",
  HKD: "HK$",
};

function getCurrencyLabel(currency?: string): string {
  const cur = (currency || "TWD").toUpperCase();
  return CURRENCY_SYMBOLS[cur] || cur;
}

function formatAmount(amount: number, currency?: string): string {
  const label = getCurrencyLabel(currency);
  return `${label} ${amount.toLocaleString()}`;
}

function isTWD(currency?: string): boolean {
  return !currency || currency.toUpperCase() === "TWD";
}

import { inferCourse, isCourseOrder, type ResolvedCourse } from "../../lib/adminOrderCourse";
import { canIssueInvoice, NO_INVOICE_LABEL } from "@/lib/adminOrderInvoice";

import { ListPagination } from "../../components/admin/list-pagination";

const COURSE_BADGE: Record<Exclude<ResolvedCourse, null>, { label: string; cls: string }> = {
  "ai-staff-gorkbot": { label: "AI 超級員工", cls: "bg-blue-100 text-blue-700 border-blue-200" },
  vibecoding: { label: "AI創業家", cls: "bg-violet-100 text-violet-700 border-violet-200" },
  "ai-video": { label: "AI商業影音實戰", cls: "bg-orange-100 text-orange-700 border-orange-200" },
  "ai-starter": { label: "AI大學幼幼班", cls: "bg-emerald-100 text-emerald-700 border-emerald-200" },
  "ai-middle": { label: "AI大學中學班", cls: "bg-cyan-100 text-cyan-700 border-cyan-200" },
};

interface RegionStat {
  prefix: string;
  label: string;
  flag: string;
  count: number;
}

interface RegionStats {
  regions: RegionStat[];
  totalUsers: number;
  totalWithPhone: number;
  noPhoneCount: number;
  unknownCount: number;
  regionCount: number;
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

const channelOptions = [
  { value: "", label: "未指定" },
  { value: "stripe", label: "Stripe（6%）" },
  { value: "airwallex", label: "Airwallex（10NTD+3.6%）" },
  { value: "pay4u", label: "無卡分期（2.5%）" },
  { value: "zhongzu", label: "中租分期（2.6%）" },
  { value: "credit_installment", label: "信用卡分期（2.5%+1NTD）" },
  { value: "wechat", label: "微信支付（0%）" },
  { value: "alipay", label: "支付寶（0%）" },
  { value: "bank_transfer", label: "銀行轉帳（0%）" },
];

const channelLabels: Record<string, string> = {
  stripe: "Stripe",
  airwallex: "Airwallex",
  lwallet: "Airwallex",
  pay4u: "無卡分期",
  zhongzu: "中租分期",
  credit_installment: "信用卡分期",
  wechat: "微信支付",
  alipay: "支付寶",
  bank_transfer: "銀行轉帳",
};

function toDateTimeLocalValue(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function ManualOrderModal({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: () => void;
}) {
  const [users, setUsers] = React.useState<Array<{ id: number; name: string; email: string }>>([]);
  const [userSearch, setUserSearch] = React.useState("");
  const [selectedUserId, setSelectedUserId] = React.useState<number | null>(null);
  const [planOptions, setPlanOptions] = React.useState<Array<{ code: string; title: string; campaignTitle: string | null }>>([]);
  const [planCode, setPlanCode] = React.useState("");
  const [productName, setProductName] = React.useState("");
  const [amount, setAmount] = React.useState(0);
  const [paymentChannel, setPaymentChannel] = React.useState("bank_transfer");
  const [invoiceRequired, setInvoiceRequired] = React.useState(false);
  const [purchaseDate, setPurchaseDate] = React.useState<string>(() => toDateTimeLocalValue(new Date().toISOString()));
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    let alive = true;
    fetch(`/api/admin/users`, { credentials: "include" })
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => {
        if (!alive || !Array.isArray(data)) return;
        setUsers(
          data
            .filter((u: any) => u.role === "student")
            .map((u: any) => ({ id: u.id, name: u.name || "", email: u.email || "" })),
        );
      })
      .catch(() => {});
    fetch(`/api/admin/products/plans-list`, { credentials: "include" })
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => { if (alive && Array.isArray(data)) setPlanOptions(data); })
      .catch(() => {});
    return () => { alive = false; };
  }, []);

  const filteredUsers = React.useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return users.slice(0, 50);
    return users
      .filter((u) => u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q))
      .slice(0, 50);
  }, [users, userSearch]);

  const selectedUser = users.find((u) => u.id === selectedUserId) || null;

  const settlement = React.useMemo(() => {
    const amt = amount;
    if (amt <= 0) return null;
    let fee = 0;
    switch (paymentChannel) {
      case "stripe": fee = Math.round(amt * 0.06 * 100) / 100; break;
      case "airwallex":
      case "lwallet": fee = Math.round((10 + amt * 0.036) * 100) / 100; break;
      case "pay4u": fee = Math.round(amt * 0.025 * 100) / 100; break;
      case "zhongzu": fee = Math.round(amt * 0.026 * 100) / 100; break;
      case "credit_installment": fee = Math.round((amt * 0.025 + 1) * 100) / 100; break;
      default: fee = 0;
    }
    const tax = invoiceRequired ? Math.round(amt * 0.05 * 100) / 100 : 0;
    const net = Math.round((amt - fee - tax) * 100) / 100;
    return { fee, tax, net };
  }, [amount, paymentChannel, invoiceRequired]);

  async function handleSubmit() {
    setError(null);
    if (!selectedUserId) { setError("請先選擇學員"); return; }
    if (amount <= 0) { setError("請輸入金額"); return; }
    if (!paymentChannel) { setError("請選擇付款通路"); return; }
    setSaving(true);
    try {
      const body: Record<string, any> = {
        userId: selectedUserId,
        amount,
        paymentChannel: paymentChannel || null,
        invoiceRequired,
      };
      if (planCode) body.planCode = planCode;
      if (productName.trim()) body.productName = productName.trim();
      if (purchaseDate) body.purchaseDate = new Date(purchaseDate).toISOString();
      const res = await fetch(`/api/admin/purchases/manual`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.message || "建立失敗");
        setSaving(false);
        return;
      }
      onCreated();
      onClose();
    } catch (err) {
      console.error(err);
      setError("網路錯誤");
    }
    setSaving(false);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center p-4 overflow-y-auto">
      <div className="fixed inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div className="relative my-auto bg-white rounded-2xl shadow-xl w-full max-w-lg p-6 space-y-4 animate-in fade-in zoom-in-95 duration-200">
        <h3 className="text-lg font-bold text-foreground">新增手動訂單</h3>
        <p className="text-xs text-muted-foreground">
          為已存在的學員建立一筆訂單（用於現金、銀行轉帳等線下收款）。系統會寫入訂單並依方案代碼自動開通對應課程。
        </p>

        <div>
          <label className="block text-sm font-medium text-foreground mb-1.5">學員</label>
          {selectedUser ? (
            <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-primary bg-primary/5 text-sm">
              <div>
                <div className="font-medium text-foreground">{selectedUser.name || "（無姓名）"}</div>
                <div className="text-xs text-muted-foreground">{selectedUser.email}</div>
              </div>
              <button
                type="button"
                onClick={() => { setSelectedUserId(null); setUserSearch(""); }}
                className="text-xs text-primary hover:underline"
              >
                重選
              </button>
            </div>
          ) : (
            <>
              <input
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="輸入姓名或 email 搜尋..."
                className="w-full px-3 py-2 rounded-xl border border-border text-sm mb-2"
              />
              <div className="max-h-48 overflow-y-auto border border-border rounded-xl divide-y divide-border">
                {filteredUsers.length === 0 ? (
                  <div className="px-3 py-2 text-xs text-muted-foreground">找不到符合的學員</div>
                ) : filteredUsers.map((u) => (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => setSelectedUserId(u.id)}
                    className="w-full text-left px-3 py-2 hover:bg-muted/50 text-sm"
                  >
                    <div className="font-medium text-foreground">{u.name || "（無姓名）"}</div>
                    <div className="text-xs text-muted-foreground">{u.email}</div>
                  </button>
                ))}
              </div>
            </>
          )}
        </div>

        <div>
          <label className="block text-sm font-medium text-foreground mb-1.5">
            課程方案 <span className="text-xs text-muted-foreground">（決定要開通哪些課程）</span>
          </label>
          <select
            value={planCode}
            onChange={(e) => setPlanCode(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-border text-sm"
          >
            <option value="">未指定（不自動開通）</option>
            {planOptions.map((p) => (
              <option key={p.code} value={p.code}>
                {p.campaignTitle ? `${p.campaignTitle} · ` : ""}{p.title} ({p.code})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-foreground mb-1.5">
            商品名稱 <span className="text-xs text-muted-foreground">（留空則用方案名稱）</span>
          </label>
          <input
            value={productName}
            onChange={(e) => setProductName(e.target.value)}
            placeholder="例：AI創業家｜用AI打造你的第一個賺錢系統"
            className="w-full px-3 py-2 rounded-xl border border-border text-sm"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-sm font-medium text-foreground mb-1.5">金額（NT$）</label>
            <input
              type="number"
              value={amount}
              onChange={(e) => setAmount(Number(e.target.value))}
              min={0}
              step={1}
              className="w-full px-3 py-2 rounded-xl border border-border text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-foreground mb-1.5">收款日期</label>
            <input
              type="datetime-local"
              value={purchaseDate}
              onChange={(e) => setPurchaseDate(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-border text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-foreground mb-1.5">付款通路</label>
          <select
            value={paymentChannel}
            onChange={(e) => setPaymentChannel(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-border text-sm"
          >
            {channelOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>{opt.label}</option>
            ))}
          </select>
        </div>

        <label className="flex items-center gap-2.5 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={invoiceRequired}
            onChange={(e) => setInvoiceRequired(e.target.checked)}
            className="w-4 h-4 rounded border-border text-primary focus:ring-primary/20"
          />
          <span className="text-sm text-foreground">需要開發票（扣 5% 營業稅）</span>
        </label>

        {settlement && (
          <div className="bg-gray-50 rounded-xl p-3 space-y-1.5 text-sm border border-border">
            <div className="flex justify-between">
              <span className="text-muted-foreground">通路手續費</span>
              <span className="text-red-600">-NT$ {settlement.fee.toLocaleString()}</span>
            </div>
            {invoiceRequired && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">營業稅 5%</span>
                <span className="text-red-600">-NT$ {settlement.tax.toLocaleString()}</span>
              </div>
            )}
            <div className="border-t border-border pt-1.5 flex justify-between font-bold">
              <span>淨收入</span>
              <span className="text-green-700">NT$ {settlement.net.toLocaleString()}</span>
            </div>
          </div>
        )}

        {error && (
          <div className="text-sm px-4 py-2.5 rounded-xl bg-red-50 text-red-600">{error}</div>
        )}

        <div className="flex gap-3 pt-2">
          <button
            onClick={onClose}
            className="flex-1 px-4 py-2.5 rounded-xl border border-border text-sm font-medium text-muted-foreground hover:bg-muted/50 transition-colors"
          >
            取消
          </button>
          <button
            onClick={handleSubmit}
            disabled={saving || !selectedUserId || amount <= 0}
            className="flex-1 px-4 py-2.5 rounded-xl bg-primary text-white text-sm font-medium hover:bg-primary/90 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
            建立訂單
          </button>
        </div>
      </div>
    </div>
  );
}

type PartySummary = {
  paymentStatus: string; revokedAt: string | null;
  buyer: { name: string; email: string; seat: string };
  companions: { name: string; email: string; userId: number | null; created: boolean; invitedAt: string | null; seat: string }[];
};
const SEAT_LABEL: Record<string, string> = { available: "券未使用", redeemed: "已選日期", revoked: "已收回", none: "無券" };

/**
 * A party order (三人同行): who it covered, whether they were emailed, where each class voucher
 * stands, and, for a refund, one button that takes the course and unused vouchers back from all.
 */
function PartyPanel({ orderId }: { orderId: number }) {
  const [party, setParty] = React.useState<PartySummary | null>(null);
  const [reason, setReason] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [message, setMessage] = React.useState("");
  const load = React.useCallback(() => {
    fetch(`/api/admin/orders/${orderId}/party`, { credentials: "include" })
      .then((res) => (res.ok ? res.json() : { party: null }))
      .then((data) => setParty(data.party ?? null))
      .catch(() => setParty(null));
  }, [orderId]);
  React.useEffect(load, [load]);
  if (!party) return null;
  const paid = party.paymentStatus === "paid";
  const revoke = async () => {
    if (!reason.trim()) { setMessage("請先填收回原因"); return; }
    if (!window.confirm(`確定收回購買人和 ${party.companions.length} 位同行者的課程與未使用的選課券？已選日期的券不會動，需到梯次名單處理。此動作不會退款。`)) return;
    setBusy(true); setMessage("");
    try {
      const res = await fetch(`/api/admin/orders/${orderId}/party/revoke`, { method: "POST", credentials: "include",
        headers: { "Content-Type": "application/json" }, body: JSON.stringify({ reason: reason.trim() }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || "收回失敗");
      setMessage(`已收回 ${data.people} 人的課程、${data.revokedSeats} 張選課券${data.redeemedSeats ? `；${data.redeemedSeats} 張已選日期，請到梯次名單處理` : ""}。`);
      load();
    } catch (error) { setMessage(error instanceof Error ? error.message : "收回失敗"); }
    finally { setBusy(false); }
  };
  return (
    <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm space-y-2" data-testid="party-panel">
      <p className="font-bold text-amber-950">同行方案（{party.companions.length + 1} 人）</p>
      <ul className="space-y-1 text-xs text-amber-950">
        <li>購買人：{party.buyer.name}（{party.buyer.email}）・{SEAT_LABEL[party.buyer.seat] ?? party.buyer.seat}</li>
        {party.companions.map((member) => (
          <li key={member.email}>
            同行者：{member.name}（{member.email}）
            {paid ? `・${member.created ? "新帳號" : "既有帳號"}・${member.invitedAt ? "已寄通知" : "通知未寄"}・${SEAT_LABEL[member.seat] ?? member.seat}` : "・尚未付款"}
          </li>
        ))}
      </ul>
      {party.revokedAt && <p className="text-xs font-bold text-red-700">已於 {new Date(party.revokedAt).toLocaleString("zh-TW")} 收回</p>}
      {paid && !party.revokedAt && (
        <div className="space-y-1.5 border-t border-amber-200 pt-2">
          <p className="text-xs text-amber-900">退款時用：收回三人的課程和未使用的選課券（不會自動退款，也不會改訂單狀態）。</p>
          <div className="flex gap-2">
            <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="收回原因，例：全額退款" className="min-w-0 flex-1 rounded-lg border border-amber-300 bg-white px-2 py-1.5 text-xs" />
            <button type="button" disabled={busy} onClick={revoke} className="shrink-0 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-bold text-white disabled:opacity-50" data-testid="party-revoke">收回全部</button>
          </div>
        </div>
      )}
      {message && <p className="text-xs text-amber-950">{message}</p>}
    </div>
  );
}

function EditOrderModal({
  order,
  onClose,
  onSaved,
}: {
  order: Order;
  onClose: () => void;
  onSaved: () => void;
}) {
  const isPurchase = order.source === "purchase";
  const [status, setStatus] = React.useState(order.status);
  const [note, setNote] = React.useState(order.note || "");
  const [amount, setAmount] = React.useState(order.amount);
  const [paymentChannel, setPaymentChannel] = React.useState(order.paymentChannel || "");
  const [invoiceRequired, setInvoiceRequired] = React.useState(order.invoiceRequired || false);
  const [purchaseDate, setPurchaseDate] = React.useState<string>(() => toDateTimeLocalValue(order.createdAt));
  const initialPurchaseDate = React.useRef<string>(toDateTimeLocalValue(order.createdAt));
  const [courseTier, setCourseTier] = React.useState<string>(order.userCourseTier || "none");
  const initialTier = React.useRef<string>(order.userCourseTier || "none");
  const [planCode, setPlanCode] = React.useState<string>(order.planCode || "");
  const [productName, setProductName] = React.useState<string>(order.productName || "");
  const [planOptions, setPlanOptions] = React.useState<Array<{ code: string; title: string; campaignTitle: string | null }>>([]);
  const [saving, setSaving] = React.useState(false);
  const [tierMsg, setTierMsg] = React.useState<string | null>(null);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  React.useEffect(() => {
    let alive = true;
    fetch(`/api/admin/products/plans-list`, { credentials: "include" })
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => { if (alive && Array.isArray(data)) setPlanOptions(data); })
      .catch(() => {});
    return () => { alive = false; };
  }, []);

  const settlement = React.useMemo(() => {
    const amt = amount;
    if (amt <= 0) return null;
    let fee = 0;
    switch (paymentChannel) {
      case "stripe": fee = Math.round(amt * 0.06 * 100) / 100; break;
      case "airwallex":
      case "lwallet": fee = Math.round((10 + amt * 0.036) * 100) / 100; break;
      case "pay4u": fee = Math.round(amt * 0.025 * 100) / 100; break;
      case "zhongzu": fee = Math.round(amt * 0.026 * 100) / 100; break;
      case "credit_installment": fee = Math.round((amt * 0.025 + 1) * 100) / 100; break;
      case "wechat": fee = 0; break;
      case "alipay": fee = 0; break;
      case "bank_transfer": fee = 0; break;
    }
    const tax = invoiceRequired ? Math.round(amt * 0.05 * 100) / 100 : 0;
    const net = Math.round((amt - fee - tax) * 100) / 100;
    return { fee, tax, net };
  }, [amount, paymentChannel, invoiceRequired]);

  async function handleSave() {
    setSaving(true);
    setTierMsg(null);
    setErrorMsg(null);
    try {
      if (courseTier !== initialTier.current && order.userId) {
        const tierRes = await fetch(`/api/admin/users/${order.userId}/course-tier`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ courseTier }),
        });
        if (!tierRes.ok) {
          if (tierRes.status === 401 || tierRes.status === 403) {
            setTierMsg("登入已過期或權限不足，請重新登入後再試。");
          } else {
            const data = await tierRes.json().catch(() => ({}));
            setTierMsg(data.message || "課程身分更新失敗");
          }
          setSaving(false);
          return;
        }
        initialTier.current = courseTier;
      }

      const endpoint = isPurchase
        ? `/api/admin/purchases/${order.id}`
        : `/api/admin/orders/${order.id}`;
      const body: Record<string, any> = {};
      if (isPurchase) {
        const statusMap: Record<string, string> = { paid: "completed" };
        body.status = statusMap[status] || status;
        body.paymentChannel = paymentChannel || null;
        body.invoiceRequired = invoiceRequired;
        if (amount !== order.amount) body.amount = amount;
      } else {
        body.status = status;
        body.note = note;
        if (amount !== order.amount) body.amount = amount;
      }
      if (planCode !== (order.planCode || "")) {
        body.planCode = planCode || null;
      }
      if (isPurchase && productName.trim() && productName.trim() !== (order.productName || "")) {
        body.productName = productName.trim();
      }
      if (isPurchase && purchaseDate && purchaseDate !== initialPurchaseDate.current) {
        body.purchaseDate = new Date(purchaseDate).toISOString();
      }
      const res = await fetch(endpoint, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        if (res.status === 401 || res.status === 403) {
          setErrorMsg("登入已過期或權限不足，請重新登入後再試。");
        } else {
          const data = await res.json().catch(() => ({}));
          setErrorMsg(data.message || `儲存失敗（${res.status}），請稍後再試。`);
        }
        setSaving(false);
        return;
      }

      onSaved();
      onClose();
    } catch (err) {
      console.error(err);
      setErrorMsg("儲存失敗，請檢查網路連線後再試。");
    }
    setSaving(false);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center p-4 overflow-y-auto">
      <div className="fixed inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div className="relative my-auto bg-white rounded-2xl shadow-xl w-full max-w-md p-6 space-y-4 animate-in fade-in zoom-in-95 duration-200">
        <h3 className="text-lg font-bold text-foreground">編輯訂單 {order.orderNumber}</h3>
        <div className="text-sm text-muted-foreground">
          {order.userName} · {order.userEmail}
        </div>
        {!isPurchase && <PartyPanel orderId={order.id} />}

        {isPurchase && (
          <div>
            <label className="block text-sm font-medium text-foreground mb-1.5">
              商品名稱
              <span className="ml-2 text-xs font-normal text-muted-foreground">（顯示在訂單列表）</span>
            </label>
            <input
              value={productName}
              onChange={(e) => setProductName(e.target.value)}
              placeholder="例：AI創業家｜用AI打造你的第一個賺錢系統"
              className="w-full px-3 py-2 rounded-xl border border-border text-sm"
            />
          </div>
        )}

        <div>
          <label className="block text-sm font-medium text-foreground mb-1.5">付款金額 ({getCurrencyLabel(order.currency)})</label>
          <input
            type="number"
            value={amount}
            onChange={(e) => setAmount(Number(e.target.value))}
            min={0}
            step={1}
            className="w-full px-3 py-2 rounded-xl border border-border text-sm"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-foreground mb-1.5">狀態</label>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-border text-sm"
          >
            <option value="pending">待處理</option>
            {isPurchase ? (
              <>
                <option value="paid">已付款</option>
                <option value="completed">已完成</option>
              </>
            ) : (
              <option value="paid">已付款</option>
            )}
            <option value="failed">失敗</option>
            <option value="refunded">已退款</option>
          </select>
        </div>

        {isPurchase && (
          <>
            <div>
              <label className="block text-sm font-medium text-foreground mb-1.5">付款通路</label>
              <select
                value={paymentChannel}
                onChange={(e) => setPaymentChannel(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-border text-sm"
              >
                {channelOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
            </div>

            <label className="flex items-center gap-2.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={invoiceRequired}
                onChange={(e) => setInvoiceRequired(e.target.checked)}
                className="w-4 h-4 rounded border-border text-primary focus:ring-primary/20"
              />
              <span className="text-sm text-foreground">需要開發票（扣 5% 營業稅）</span>
            </label>

            {settlement && (
              <div className="bg-gray-50 rounded-xl p-3 space-y-1.5 text-sm border border-border">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">通路手續費</span>
                  <span className="text-red-600">-{formatAmount(settlement.fee, order.currency)}</span>
                </div>
                {invoiceRequired && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">營業稅 5%</span>
                    <span className="text-red-600">-{formatAmount(settlement.tax, order.currency)}</span>
                  </div>
                )}
                <div className="border-t border-border pt-1.5 flex justify-between font-bold">
                  <span>淨收入</span>
                  <span className="text-green-700">{formatAmount(settlement.net, order.currency)}</span>
                </div>
              </div>
            )}
          </>
        )}

        {isPurchase && (
          <div>
            <label className="block text-sm font-medium text-foreground mb-1.5">
              收款日期
              <span className="ml-2 text-xs font-normal text-muted-foreground">（影響營收歸屬期間）</span>
            </label>
            <input
              type="datetime-local"
              value={purchaseDate}
              onChange={(e) => setPurchaseDate(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-border text-sm"
            />
          </div>
        )}

        {!isPurchase && (
          <div>
            <label className="block text-sm font-medium text-foreground mb-1.5">備註</label>
            <input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="備註..."
              className="w-full px-3 py-2 rounded-xl border border-border text-sm"
            />
          </div>
        )}

        <div>
          <label className="block text-sm font-medium text-foreground mb-1.5">
            歸屬課程方案
            <span className="ml-2 text-xs font-normal text-muted-foreground">
              （用於按課程營收與損益統計）
            </span>
          </label>
          <select
            value={planCode}
            onChange={(e) => setPlanCode(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-border text-sm"
          >
            <option value="">未指定</option>
            {planOptions.map((p) => (
              <option key={p.code} value={p.code}>
                {p.campaignTitle ? `${p.campaignTitle} · ` : ""}{p.title} ({p.code})
              </option>
            ))}
          </select>
        </div>

        {order.userId ? (
          <div className="border-t border-border pt-4">
            <label className="block text-sm font-medium text-foreground mb-1.5">
              用戶課程身分
              <span className="ml-2 text-xs font-normal text-muted-foreground">
                （控制學員可看到的課程內容）
              </span>
            </label>
            <select
              value={courseTier}
              onChange={(e) => setCourseTier(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-border text-sm"
            >
              <option value="none">未開通（無法觀看課程）</option>
              <option value="starter">Starter（入門版）</option>
              <option value="full">Full（完整版）</option>
            </select>
            {courseTier !== initialTier.current && (
              <div className="mt-1.5 text-xs text-amber-700">
                將同步更新 {order.userName || order.userEmail} 的課程身分
              </div>
            )}
            {tierMsg && (
              <div className="mt-1.5 text-xs text-red-600">{tierMsg}</div>
            )}
          </div>
        ) : null}

        {errorMsg && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {errorMsg}
          </div>
        )}

        <div className="flex gap-3 pt-2">
          <button
            onClick={onClose}
            className="flex-1 px-4 py-2.5 rounded-xl border border-border text-sm font-medium text-muted-foreground hover:bg-muted/50 transition-colors"
          >
            取消
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            className="flex-1 px-4 py-2.5 rounded-xl bg-primary text-white text-sm font-medium hover:bg-primary/90 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
            儲存
          </button>
        </div>
      </div>
    </div>
  );
}

function BatchModal({
  selectedIds,
  onClose,
  onDone,
}: {
  selectedIds: number[];
  onClose: () => void;
  onDone: () => void;
}) {
  const [paymentChannel, setPaymentChannel] = React.useState<string | undefined>(undefined);
  const [invoiceRequired, setInvoiceRequired] = React.useState<boolean | undefined>(undefined);
  const [status, setStatus] = React.useState<string>("");
  const [saving, setSaving] = React.useState(false);
  const [result, setResult] = React.useState<string | null>(null);

  async function handleApply() {
    setSaving(true);
    setResult(null);
    try {
      const body: Record<string, any> = { ids: selectedIds };
      if (paymentChannel !== undefined) body.paymentChannel = paymentChannel;
      if (invoiceRequired !== undefined) body.invoiceRequired = invoiceRequired;
      if (status) body.status = status;

      const res = await fetch(`/api/admin/purchases/batch`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (res.ok) {
        setResult(`成功更新 ${data.updated} 筆訂單`);
        setTimeout(() => {
          onDone();
          onClose();
        }, 1200);
      } else {
        setResult(data.message || "更新失敗");
      }
    } catch {
      setResult("網路錯誤");
    }
    setSaving(false);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-white rounded-2xl shadow-xl w-full max-w-md p-6 space-y-4 animate-in fade-in zoom-in-95 duration-200">
        <h3 className="text-lg font-bold text-foreground">批量編輯（{selectedIds.length} 筆）</h3>

        <div>
          <label className="block text-sm font-medium text-foreground mb-1.5">付款通路（留空不變更）</label>
          <select
            value={paymentChannel ?? "___keep___"}
            onChange={(e) => setPaymentChannel(e.target.value === "___keep___" ? undefined : e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-border text-sm"
          >
            <option value="___keep___">— 不變更 —</option>
            {channelOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>{opt.label}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-foreground mb-1.5">開發票（留空不變更）</label>
          <select
            value={invoiceRequired === undefined ? "___keep___" : invoiceRequired ? "yes" : "no"}
            onChange={(e) => {
              if (e.target.value === "___keep___") setInvoiceRequired(undefined);
              else setInvoiceRequired(e.target.value === "yes");
            }}
            className="w-full px-3 py-2 rounded-xl border border-border text-sm"
          >
            <option value="___keep___">— 不變更 —</option>
            <option value="yes">需要開發票</option>
            <option value="no">不需開發票</option>
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-foreground mb-1.5">狀態（留空不變更）</label>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-border text-sm"
          >
            <option value="">— 不變更 —</option>
            <option value="pending">待處理</option>
            <option value="completed">已完成</option>
            <option value="failed">失敗</option>
            <option value="refunded">已退款</option>
          </select>
        </div>

        {result && (
          <div className={`text-sm px-4 py-2.5 rounded-xl ${result.startsWith("成功") ? "bg-green-50 text-green-700" : "bg-red-50 text-red-600"}`}>
            {result}
          </div>
        )}

        <div className="flex gap-3 pt-2">
          <button
            onClick={onClose}
            className="flex-1 px-4 py-2.5 rounded-xl border border-border text-sm font-medium text-muted-foreground hover:bg-muted/50 transition-colors"
          >
            取消
          </button>
          <button
            onClick={handleApply}
            disabled={saving || (paymentChannel === undefined && invoiceRequired === undefined && !status)}
            className="flex-1 px-4 py-2.5 rounded-xl bg-primary text-white text-sm font-medium hover:bg-primary/90 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
            套用
          </button>
        </div>
      </div>
    </div>
  );
}

type DupRow = {
  source: "purchase" | "order";
  id: number;
  productName: string | null;
  planCode: string | null;
  amount: number;
  status: string;
  createdAt: string | null;
};

type DupGroup = {
  userId: number;
  userName: string | null;
  userEmail: string | null;
  planKey: string;
  keep: DupRow;
  remove: DupRow[];
};

function dupStatusLabel(s: string): string {
  if (s === "completed" || s === "paid") return "已付款";
  if (s === "pending") return "待付款";
  if (s === "failed") return "失敗";
  if (s === "refunded") return "已退款";
  return s;
}

function DuplicatesModal({ isAdmin, onClose, onCleaned }: {
  isAdmin: boolean;
  onClose: () => void;
  onCleaned: () => void;
}) {
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [groups, setGroups] = React.useState<DupGroup[]>([]);
  const [totalRemovable, setTotalRemovable] = React.useState(0);
  const [cleaning, setCleaning] = React.useState(false);
  const [result, setResult] = React.useState<{ ok: boolean; text: string } | null>(null);

  React.useEffect(() => {
    let alive = true;
    fetch(`/api/admin/orders/duplicates`, { credentials: "include" })
      .then(async (r) => {
        const data = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(data.message || `HTTP ${r.status}`);
        return data;
      })
      .then((data) => {
        if (!alive) return;
        setGroups(data.groups || []);
        setTotalRemovable(data.totalRemovable || 0);
        setLoading(false);
      })
      .catch((e) => {
        if (!alive) return;
        setError(e instanceof Error ? e.message : "讀取失敗");
        setLoading(false);
      });
    return () => { alive = false; };
  }, []);

  async function handleClean() {
    if (!window.confirm(`確定要封存 ${totalRemovable} 筆未付款重複訂單？\n只會從一般列表隱藏，可至「已封存」還原。付款、發票、報名及學員權益全部保留，不會退款或取消報名。`)) return;
    setCleaning(true);
    setResult(null);
    try {
      const r = await fetch(`/api/admin/orders/duplicates/clean`, {
        method: "POST",
        credentials: "include",
      });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) {
        setResult({ ok: false, text: data.message || `封存失敗 (${r.status})` });
      } else {
        setResult({ ok: true, text: data.message || "已封存" });
        setGroups([]);
        setTotalRemovable(0);
        onCleaned();
      }
    } catch (e) {
      setResult({ ok: false, text: e instanceof Error ? e.message : "封存失敗" });
    } finally {
      setCleaning(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl max-h-[85vh] flex flex-col" onClick={(e) => e.stopPropagation()}>
        <div className="px-6 pt-6 pb-3">
          <h3 className="text-lg font-bold text-foreground">封存重複訂單</h3>
          <p className="text-sm text-muted-foreground mt-1">
            同一位學員 + 同一方案有多筆紀錄時視為重複。有已付款就保留已付款那筆，否則保留最新一筆待付款；只封存多餘的「待付款 / 失敗」紀錄，不刪除資料，可至「已封存」還原。
          </p>
        </div>
        <div className="flex-1 overflow-y-auto px-6 pb-3">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-6 h-6 animate-spin text-primary" />
            </div>
          ) : error ? (
            <div className="text-sm text-red-600 bg-red-50 rounded-xl px-4 py-3">{error}</div>
          ) : groups.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground text-sm">
              {result?.ok ? result.text : "目前沒有重複訂單，不需要清理。"}
            </div>
          ) : (
            <div className="space-y-4">
              {groups.map((g, i) => (
                <div key={i} className="border border-border rounded-xl p-4">
                  <div className="text-sm font-semibold text-foreground">
                    {g.userName || "（未命名）"} <span className="text-muted-foreground font-normal">{g.userEmail}</span>
                  </div>
                  <div className="text-xs text-muted-foreground mb-2">方案：{g.keep.planCode || g.keep.productName || g.planKey}</div>
                  <div className="text-xs bg-green-50 text-green-700 rounded-lg px-3 py-2 mb-1.5">
                    保留：#{g.keep.id}（{dupStatusLabel(g.keep.status)}・NT$ {(g.keep.amount / 100).toLocaleString()}・{g.keep.createdAt ? new Date(g.keep.createdAt).toLocaleString("zh-TW") : "—"}）
                  </div>
                  {g.remove.map((r) => (
                    <div key={`${r.source}-${r.id}`} className="text-xs bg-red-50 text-red-600 rounded-lg px-3 py-2 mb-1.5">
                      封存：#{r.id}（{dupStatusLabel(r.status)}・NT$ {(r.amount / 100).toLocaleString()}・{r.createdAt ? new Date(r.createdAt).toLocaleString("zh-TW") : "—"}）
                    </div>
                  ))}
                </div>
              ))}
            </div>
          )}
        </div>
        {result && groups.length > 0 && (
          <div className={`mx-6 mb-2 text-sm px-4 py-2.5 rounded-xl ${result.ok ? "bg-green-50 text-green-700" : "bg-red-50 text-red-600"}`}>
            {result.text}
          </div>
        )}
        <div className="flex gap-3 px-6 pb-6 pt-2">
          <button
            onClick={onClose}
            className="flex-1 px-4 py-2.5 rounded-xl border border-border text-sm font-medium text-muted-foreground hover:bg-muted/50 transition-colors"
          >
            關閉
          </button>
          {groups.length > 0 && (
            <button
              onClick={handleClean}
              disabled={cleaning || !isAdmin}
              title={isAdmin ? undefined : "僅主管理員可執行批次封存"}
              className="flex-1 px-4 py-2.5 rounded-xl bg-red-600 text-white text-sm font-medium hover:bg-red-700 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {cleaning ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
              確認封存 {totalRemovable} 筆
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

type ColumnKey = "type" | "orderNumber" | "student" | "product" | "amount" | "channel" | "fee" | "invoice" | "net" | "status" | "grant" | "time";

const ALL_COLUMNS: { key: ColumnKey; label: string }[] = [
  { key: "type", label: "類型" },
  { key: "orderNumber", label: "訂單編號" },
  { key: "student", label: "學員" },
  { key: "product", label: "商品" },
  { key: "amount", label: "金額" },
  { key: "channel", label: "通路" },
  { key: "fee", label: "手續費" },
  { key: "invoice", label: "發票" },
  { key: "net", label: "淨收入" },
  { key: "status", label: "狀態" },
  { key: "grant", label: "發課狀態" },
  { key: "time", label: "時間" },
];

const DEFAULT_VISIBLE: ColumnKey[] = ["type", "orderNumber", "student", "amount", "status", "grant", "time"];

const STORAGE_KEY = "admin-orders-visible-columns";

function loadVisibleColumns(): Set<ColumnKey> {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const arr = JSON.parse(saved) as ColumnKey[];
      if (Array.isArray(arr) && arr.length > 0) return new Set(arr);
    }
  } catch {}
  return new Set(DEFAULT_VISIBLE);
}

function ColumnToggleDropdown({
  visibleColumns,
  onToggle,
  onReset,
}: {
  visibleColumns: Set<ColumnKey>;
  onToggle: (key: ColumnKey) => void;
  onReset: () => void;
}) {
  const [open, setOpen] = React.useState(false);
  const ref = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    if (open) document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [open]);

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen(!open)}
        className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl border border-border bg-white text-sm font-medium text-foreground hover:bg-muted/50 transition-colors"
      >
        <Columns3 className="w-4 h-4 text-muted-foreground" />
        欄位
        <span className="ml-0.5 px-1.5 py-0.5 rounded-md bg-primary/10 text-primary text-xs font-bold">{visibleColumns.size}</span>
      </button>
      {open && (
        <div className="absolute right-0 top-full mt-2 w-52 bg-white rounded-xl border border-border shadow-lg z-50 py-2 animate-in fade-in slide-in-from-top-2 duration-150">
          <div className="px-3 py-1.5 flex items-center justify-between border-b border-border mb-1">
            <span className="text-xs font-semibold text-muted-foreground">顯示欄位</span>
            <button onClick={onReset} className="text-xs text-primary hover:underline">重設</button>
          </div>
          {ALL_COLUMNS.map((col) => (
            <button
              key={col.key}
              onClick={() => onToggle(col.key)}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-sm hover:bg-muted/50 transition-colors"
            >
              {visibleColumns.has(col.key) ? (
                <Eye className="w-3.5 h-3.5 text-primary flex-shrink-0" />
              ) : (
                <EyeOff className="w-3.5 h-3.5 text-muted-foreground/40 flex-shrink-0" />
              )}
              <span className={visibleColumns.has(col.key) ? "text-foreground font-medium" : "text-muted-foreground"}>
                {col.label}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function EcpayInvoiceModal({ order, onClose, onIssued }: {
  order: Order;
  onClose: () => void;
  onIssued: (invoiceNo: string, invoiceDate: string) => void;
}) {
  const [customerIdentifier, setCustomerIdentifier] = React.useState("");
  const [customerName, setCustomerName] = React.useState(order.userName || "");
  const [customerEmail, setCustomerEmail] = React.useState(order.userEmail || "");
  const [customerPhone, setCustomerPhone] = React.useState(order.userPhone || "");
  const [customerAddr, setCustomerAddr] = React.useState("");
  const [carrierType, setCarrierType] = React.useState("");
  const [carrierNum, setCarrierNum] = React.useState("");
  const [donation, setDonation] = React.useState(false);
  const [loveCode, setLoveCode] = React.useState("");
  const [issuing, setIssuing] = React.useState(false);
  const [error, setError] = React.useState("");

  const hasIdentifier = customerIdentifier.trim().length === 8;
  const needPrint = hasIdentifier;

  async function handleIssue() {
    setError("");
    if (customerIdentifier.trim() && customerIdentifier.trim().length !== 8) {
      setError("統一編號必須為 8 碼");
      return;
    }
    if (donation && !loveCode.trim()) {
      setError("捐贈發票需填寫愛心碼");
      return;
    }
    if (needPrint && !customerName.trim()) {
      setError("有統編時必須填寫買受人名稱");
      return;
    }
    if (hasIdentifier && !customerAddr.trim()) {
      setError("開立公司統編發票需填寫發票地址（紙本列印與寄送用）");
      return;
    }

    setIssuing(true);
    try {
      const res = await fetch("/api/admin/ecpay-invoice/issue", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          ...(order.source === "purchase" ? { purchaseId: order.id } : { orderId: order.id }),
          customerIdentifier: customerIdentifier.trim() || undefined,
          customerName: customerName.trim() || undefined,
          customerAddr: customerAddr.trim() || undefined,
          customerPhone: customerPhone.trim() || undefined,
          customerEmail: customerEmail.trim() || undefined,
          carrierType: carrierType || undefined,
          carrierNum: carrierNum.trim() || undefined,
          donation,
          loveCode: loveCode.trim() || undefined,
          print: needPrint,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || "開立發票失敗");
        return;
      }
      onIssued(data.invoiceNo, data.invoiceDate);
    } catch {
      setError("網路錯誤，請稍後再試");
    } finally {
      setIssuing(false);
    }
  }

  const amountDisplay = isTWD(order.currency)
    ? `NT$ ${order.amount.toLocaleString()}`
    : `${getCurrencyLabel(order.currency)} ${order.amount.toLocaleString()} (≈NT$ ${(order.amountTWD || order.amount).toLocaleString()})`;

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div className="bg-card rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between p-5 border-b border-border">
          <h3 className="text-lg font-bold text-foreground flex items-center gap-2">
            <Receipt className="w-5 h-5 text-green-600" />
            開立電子發票
          </h3>
          <button onClick={onClose} className="p-1 hover:bg-muted rounded-lg transition-colors">
            <X className="w-5 h-5 text-muted-foreground" />
          </button>
        </div>
        <div className="p-5 space-y-4">
          <div className="bg-muted/50 rounded-xl p-3 text-sm space-y-1">
            {order.gatewayTradeNo && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">金流交易序號</span>
                <span className="font-medium text-primary font-mono text-xs">{order.gatewayTradeNo}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-muted-foreground">訂單編號</span>
              <span className="font-medium text-foreground">{order.orderNumber}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">金額</span>
              <span className="font-medium text-foreground">{amountDisplay}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">學員</span>
              <span className="font-medium text-foreground">{order.userName} ({order.userEmail})</span>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-foreground mb-1">統一編號（選填）</label>
            <input
              type="text"
              maxLength={8}
              value={customerIdentifier}
              onChange={(e) => setCustomerIdentifier(e.target.value.replace(/\D/g, ""))}
              placeholder="8 碼統一編號（個人免填）"
              className="w-full px-3 py-2 border border-border rounded-lg text-sm bg-background text-foreground"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-foreground mb-1">買受人名稱{hasIdentifier && <span className="text-red-500 ml-1">*</span>}</label>
            <input
              type="text"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="公司名稱或個人姓名"
              className="w-full px-3 py-2 border border-border rounded-lg text-sm bg-background text-foreground"
            />
          </div>

          {hasIdentifier && (
            <div>
              <label className="block text-sm font-medium text-foreground mb-1">地址（列印發票用）<span className="text-red-500 ml-1">*</span></label>
              <input
                type="text"
                value={customerAddr}
                onChange={(e) => setCustomerAddr(e.target.value)}
                placeholder="公司統編發票必填，供紙本列印寄送"
                className="w-full px-3 py-2 border border-border rounded-lg text-sm bg-background text-foreground"
              />
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-foreground mb-1">Email</label>
              <input
                type="email"
                value={customerEmail}
                onChange={(e) => setCustomerEmail(e.target.value)}
                className="w-full px-3 py-2 border border-border rounded-lg text-sm bg-background text-foreground"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-foreground mb-1">電話</label>
              <input
                type="text"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                className="w-full px-3 py-2 border border-border rounded-lg text-sm bg-background text-foreground"
              />
            </div>
          </div>

          {!hasIdentifier && !donation && (
            <div>
              <label className="block text-sm font-medium text-foreground mb-1">載具類型</label>
              <select
                value={carrierType}
                onChange={(e) => { setCarrierType(e.target.value); setCarrierNum(""); }}
                className="w-full px-3 py-2 border border-border rounded-lg text-sm bg-background text-foreground"
              >
                <option value="">不使用載具</option>
                <option value="3">手機條碼</option>
                <option value="2">自然人憑證</option>
                <option value="1">綠界會員載具</option>
              </select>
              {(carrierType === "3" || carrierType === "2") && (
                <input
                  type="text"
                  value={carrierNum}
                  onChange={(e) => setCarrierNum(e.target.value)}
                  placeholder={carrierType === "3" ? "/ 開頭的手機條碼" : "自然人憑證號碼"}
                  className="w-full mt-2 px-3 py-2 border border-border rounded-lg text-sm bg-background text-foreground"
                />
              )}
            </div>
          )}

          {!hasIdentifier && (
            <div>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={donation}
                  onChange={(e) => { setDonation(e.target.checked); if (!e.target.checked) setLoveCode(""); }}
                  className="rounded border-border"
                />
                <span className="text-sm text-foreground">捐贈發票</span>
              </label>
              {donation && (
                <input
                  type="text"
                  value={loveCode}
                  onChange={(e) => setLoveCode(e.target.value)}
                  placeholder="愛心碼（3-7 碼）"
                  className="w-full mt-2 px-3 py-2 border border-border rounded-lg text-sm bg-background text-foreground"
                />
              )}
            </div>
          )}

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 px-3 py-2 rounded-lg text-sm">{error}</div>
          )}

          <div className="flex gap-3 pt-2">
            <button
              onClick={onClose}
              className="flex-1 px-4 py-2.5 bg-muted hover:bg-muted/80 text-foreground rounded-xl text-sm font-medium transition-colors"
            >
              取消
            </button>
            <button
              onClick={handleIssue}
              disabled={issuing}
              className="flex-1 px-4 py-2.5 bg-green-600 hover:bg-green-700 text-white rounded-xl text-sm font-medium transition-colors disabled:opacity-50 inline-flex items-center justify-center gap-2"
            >
              {issuing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Receipt className="w-4 h-4" />}
              {issuing ? "開立中..." : "確認開立"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function AdminOrders() {
  const { data: user } = useGetMe();
  const [orders, setOrders] = React.useState<Order[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [search, setSearch] = React.useState("");
  const [page,setPage]=React.useState(1);
  const [total,setTotal]=React.useState(0);
  const [paidTotal,setPaidTotal]=React.useState<number|null>(null);
  const [loadError,setLoadError]=React.useState<string|null>(null);
  const requestId=React.useRef(0);
  const [statusFilter, setStatusFilter] = React.useState("all");
  const [courseFilter, setCourseFilter] = React.useState<"all" | Exclude<ResolvedCourse, null> | "unknown">("all");
  const [sourceFilter, setSourceFilter] = React.useState("all");
  const [invoiceFilter, setInvoiceFilter] = React.useState("all");
  const [archiveFilter, setArchiveFilter] = React.useState("active");
  const [archiveNotice, setArchiveNotice] = React.useState("");
  const [archiveError, setArchiveError] = React.useState("");
  const [editOrder, setEditOrder] = React.useState<Order | null>(null);
  const [invoiceOrder, setInvoiceOrder] = React.useState<Order | null>(null);
  const [ecpayInvoiceOrder, setEcpayInvoiceOrder] = React.useState<Order | null>(null);
  const [resendingId, setResendingId] = React.useState<string | null>(null);
  const [resendMsg, setResendMsg] = React.useState<{ id: string; ok: boolean; text: string } | null>(null);
  const [selectedIds, setSelectedIds] = React.useState<Set<number>>(new Set());
  const [voidingId, setVoidingId] = React.useState<number | null>(null);
  const [batchOpen, setBatchOpen] = React.useState(false);
  const [manualOrderOpen, setManualOrderOpen] = React.useState(false);
  const [dupOpen, setDupOpen] = React.useState(false);
  const [bulkRemindSending, setBulkRemindSending] = React.useState(false);
  const [bulkRemindMsg, setBulkRemindMsg] = React.useState<{ ok: boolean; text: string } | null>(null);
  const [visibleColumns, setVisibleColumns] = React.useState<Set<ColumnKey>>(loadVisibleColumns);
  const [regionStats, setRegionStats] = React.useState<RegionStats | null>(null);
  const [regionOpen, setRegionOpen] = React.useState(false);
  const [enrollmentsOpenId, setEnrollmentsOpenId] = React.useState<number | null>(null);
  const [enrollmentsData, setEnrollmentsData] = React.useState<Record<number, {
    loading: boolean;
    error: string | null;
    enrollments: Array<{ id: number; courseSlug: string | null; courseTitle: string | null; grantSource: string | null; grantReason: string | null; tier: string | null; enrolledAt: string | null }>;
    events: Array<{ id: number; eventType: string; grantSource: string | null; grantReason: string | null; courseSlug: string | null; createdAt: string; actor: { name: string } | null }>;
  }>>({});
  const [pagePlanOptions, setPagePlanOptions] = React.useState<Array<{ code: string; title: string; campaignTitle: string | null }>>([]);
  const [grantPlanByOrder, setGrantPlanByOrder] = React.useState<Record<number, string>>({});
  const [grantingByPlanId, setGrantingByPlanId] = React.useState<number | null>(null);
  const [grantMsg, setGrantMsg] = React.useState<{ id: number; ok: boolean; text: string } | null>(null);

  React.useEffect(() => {
    let alive = true;
    fetch(`/api/admin/products/plans-list`, { credentials: "include" })
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => { if (alive && Array.isArray(data)) setPagePlanOptions(data); })
      .catch(() => {});
    return () => { alive = false; };
  }, []);

  const loadEnrollments = React.useCallback(async (purchaseId: number) => {
    setEnrollmentsData((prev) => ({
      ...prev,
      [purchaseId]: { loading: true, error: null, enrollments: [], events: [] },
    }));
    try {
      const res = await fetch(`/api/admin/orders/${purchaseId}/enrollments`, { credentials: "include" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setEnrollmentsData((prev) => ({
        ...prev,
        [purchaseId]: {
          loading: false,
          error: null,
          enrollments: data.enrollments ?? [],
          events: data.events ?? [],
        },
      }));
    } catch (err) {
      setEnrollmentsData((prev) => ({
        ...prev,
        [purchaseId]: {
          loading: false,
          error: err instanceof Error ? err.message : "讀取失敗",
          enrollments: [],
          events: [],
        },
      }));
    }
  }, []);

  const toggleEnrollments = React.useCallback((purchaseId: number) => {
    setEnrollmentsOpenId((cur) => {
      if (cur === purchaseId) return null;
      if (!enrollmentsData[purchaseId]) {
        void loadEnrollments(purchaseId);
      }
      return purchaseId;
    });
  }, [enrollmentsData, loadEnrollments]);

  const handleGrantByPlan = React.useCallback(async (order: Order) => {
    const code = (grantPlanByOrder[order.id] || order.planCode || "").trim();
    if (!code) {
      setGrantMsg({ id: order.id, ok: false, text: "請先選擇方案" });
      return;
    }
    setGrantingByPlanId(order.id);
    setGrantMsg(null);
    try {
      const res = await fetch(`/api/admin/orders/${order.id}/grant-by-plan`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planCode: code, updatePurchasePlan: true }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setGrantMsg({ id: order.id, ok: false, text: data.message || `發課失敗 (${res.status})` });
      } else {
        setGrantMsg({ id: order.id, ok: true, text: data.message || "已發課" });
        await loadEnrollments(order.id);
      }
    } catch (err) {
      setGrantMsg({ id: order.id, ok: false, text: err instanceof Error ? err.message : "發課失敗" });
    } finally {
      setGrantingByPlanId(null);
    }
  }, [grantPlanByOrder, loadEnrollments]);

  const toggleColumn = React.useCallback((key: ColumnKey) => {
    setVisibleColumns((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        if (next.size > 1) next.delete(key);
      } else {
        next.add(key);
      }
      localStorage.setItem(STORAGE_KEY, JSON.stringify([...next]));
      return next;
    });
  }, []);

  const resetColumns = React.useCallback(() => {
    const def = new Set(DEFAULT_VISIBLE);
    setVisibleColumns(def);
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...def]));
  }, []);

  const col = React.useCallback((key: ColumnKey) => visibleColumns.has(key), [visibleColumns]);

  const fetchOrders = React.useCallback(async () => {
    const request=++requestId.current;
    try {
      setLoading(true);setLoadError(null);
      const params=new URLSearchParams({page:String(page),search,status:statusFilter,course:courseFilter,source:sourceFilter,invoice:invoiceFilter,archive:archiveFilter});
      const res = await fetch(`/api/admin/orders?${params}`, { credentials: "include" });
      if(!res.ok)throw new Error(`訂單載入失敗（${res.status}）`);
      {
        const data = await res.json();
        if(request!==requestId.current)return;
        setTotal(Number(res.headers.get("X-Total-Count")??0));
        const paidHeader=res.headers.get("X-Paid-Count");
        setPaidTotal(paidHeader===null?null:Number(paidHeader));
        setPage(Number(res.headers.get("X-Page")??page));
        setOrders(data);
      }
    } catch (err) {
      if(request!==requestId.current)return;
      setLoadError(err instanceof Error?err.message:"訂單載入失敗");
      setOrders([]);
      console.error(err);
    } finally {
      if(request===requestId.current)setLoading(false);
    }
  }, [page,search,statusFilter,courseFilter,sourceFilter,invoiceFilter,archiveFilter]);

  React.useEffect(()=>{setPage(1);setSelectedIds(new Set());},[search,statusFilter,courseFilter,sourceFilter,invoiceFilter,archiveFilter]);
  React.useEffect(()=>{setSelectedIds(new Set());},[page]);

  const fetchRegionStats = React.useCallback(async () => {
    try {
      const res = await fetch(`/api/admin/orders/region-stats`, { credentials: "include" });
      if (res.ok) setRegionStats(await res.json());
    } catch (err) {
      console.error("Failed to fetch region stats:", err);
    }
  }, []);

  React.useEffect(() => {
    const timer=setTimeout(()=>void fetchOrders(),250);
    return ()=>{clearTimeout(timer);requestId.current++;};
  }, [fetchOrders]);
  React.useEffect(()=>{void fetchRegionStats();},[fetchRegionStats]);

  if (user?.role !== "admin" && user?.role !== "sub_admin") {
    return <div className="text-center py-20 text-muted-foreground">沒有權限</div>;
  }

  const purchaseCount = orders.filter(isCourseOrder).length;
  const topupCount = orders.filter((o) => !isCourseOrder(o)).length;

  const filteredOrders = orders; // Search and filters cover all records on the server.

  const purchaseOrders = filteredOrders.filter((o) => o.source === "purchase");

  const paidOrders = purchaseOrders.filter((o) => o.status === "completed" || o.status === "paid");
  const foreignPaid = paidOrders.filter((o) => !isTWD(o.currency));
  const getAmtTWD = (o: Order) => o.amountTWD ?? o.amount;
  const totalAmount = paidOrders.reduce((s, o) => s + getAmtTWD(o), 0);
  const totalFee = paidOrders.reduce((s, o) => s + (o.channelFeeAmount || 0), 0);
  const totalTax = paidOrders.reduce((s, o) => s + (o.taxAmount || 0), 0);
  const totalNet = totalAmount - totalFee - totalTax;

  const foreignByCurrency = foreignPaid.reduce<Record<string, { count: number; total: number; totalTWD: number }>>((acc, o) => {
    const cur = (o.currency || "").toUpperCase();
    if (!acc[cur]) acc[cur] = { count: 0, total: 0, totalTWD: 0 };
    acc[cur].count++;
    acc[cur].total += o.amount;
    acc[cur].totalTWD += getAmtTWD(o);
    return acc;
  }, {});

  const invoiceOrders = paidOrders.filter((o) => o.invoiceRequired);
  const totalInvoiceAmount = invoiceOrders.reduce((s, o) => s + getAmtTWD(o), 0);
  const invoiceCount = invoiceOrders.length;

  const manualOrders = filteredOrders.filter((o) => o.source === "order" && (o.status === "completed" || o.status === "paid"));
  const totalManualAmount = manualOrders.reduce((s, o) => s + o.amount, 0);

  const [deletingId, setDeletingId] = React.useState<string | null>(null);
  const archiveBusy = React.useRef(false);

  const handleDelete = async (order: Order) => {
    if (archiveBusy.current) return;
    const archived = !order.archivedAt;
    if (!window.confirm(archived
      ? `確定封存訂單 ${order.orderNumber}？\n一般列表將隱藏，可至「已封存」還原。付款、發票、合約、報名與學員權益均保留；不退款、不取消報名。`
      : `將訂單 ${order.orderNumber} 還原至一般列表？\n此操作不會重新收款、寄信或發課。`)) return;
    archiveBusy.current = true;
    setArchiveNotice(""); setArchiveError("");
    setDeletingId(`${order.source}:${order.id}`);
    try {
      const source = order.source === "purchase" ? "purchase" : "order";
      const res = await fetch(`/api/admin/orders/${order.id}/archive`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ source, archived }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || `封存狀態更新失敗（${res.status}）`);
      if (data.id !== order.id || data.source !== source || data.archived !== archived) throw new Error("伺服器回應不符，請重新整理確認訂單狀態");
      setSelectedIds(new Set());
      setArchiveNotice(archived ? "訂單已封存，所有付款與學員權益紀錄均保留。" : "訂單已還原至一般列表。");
      await fetchOrders();
    } catch (error) {
      setArchiveError(error instanceof Error ? error.message : "封存狀態更新失敗");
    } finally { archiveBusy.current = false; setDeletingId(null); }
  };

  const handleExportCsv = () => {
    const csvEscape = (val: string | number | null | undefined): string => {
      let s = val === null || val === undefined ? "" : String(val);
      // 防止試算表公式注入：開頭為 = + - @ 或 tab/換行時加上單引號前綴
      if (/^[=+\-@\t\r\n]/.test(s)) s = `'${s}`;
      if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
      return s;
    };
    const grantStateLabel = (gs: Order["grantStatus"]): string => {
      if (!gs || gs.state === "none") return "未發課";
      if (gs.state === "granted") return `已發課 ${new Date(gs.grantedAt).toLocaleDateString("zh-TW")}`;
      return `已收回 ${new Date(gs.revokedAt).toLocaleDateString("zh-TW")}`;
    };
    const headers = [
      "訂單編號", "來源", "學員姓名", "Email", "電話", "課程", "商品名稱", "方案代碼",
      "金額", "幣別", "折台幣", "狀態", "付款通路", "手續費", "營業稅", "淨收入",
      "需開發票", "發票號碼", "發課狀態", "建立時間",
    ];
    const rows = filteredOrders.map((o) => {
      const resolved = inferCourse(o.productName, o.planCode);
      const courseLabel = resolved ? COURSE_BADGE[resolved].label : "";
      const channel = o.paymentChannelLabel
        || (o.paymentChannel ? (channelLabels[o.paymentChannel] || o.paymentChannel) : "");
      return [
        o.orderNumber,
        isCourseOrder(o) ? "課程" : "充值",
        o.userName || "",
        o.userEmail || "",
        o.userPhone || "",
        courseLabel,
        o.productName,
        o.planCode || "",
        o.amount,
        (o.currency || "TWD").toUpperCase(),
        o.amountTWD ?? o.amount,
        statusLabels[o.status] || o.status,
        channel,
        o.channelFeeAmount ?? "",
        o.taxAmount ?? "",
        o.netAmount ?? "",
        o.invoiceRequired ? "是" : "否",
        o.ecpayInvoiceNo || "",
        grantStateLabel(o.grantStatus),
        new Date(o.createdAt).toLocaleString("zh-TW"),
      ];
    });
    const csv = [headers, ...rows]
      .map((row) => row.map(csvEscape).join(","))
      .join("\r\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    const stamp = new Date().toISOString().slice(0, 10);
    a.download = `訂單_${stamp}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const [remindingId, setRemindingId] = React.useState<number | null>(null);
  const [remindMsg, setRemindMsg] = React.useState<{ id: number; ok: boolean; text: string } | null>(null);
  const [memberDetailId, setMemberDetailId] = React.useState<string | null>(null);

  const handleVoidInvoice = async (order: Order) => {
    if (!order.ecpayInvoiceNo || !order.ecpayInvoiceDate) return;
    const reason = prompt(`確定要作廢發票 ${order.ecpayInvoiceNo} 嗎？\n請輸入作廢原因：`);
    if (reason === null) return;
    setVoidingId(order.id);
    try {
      const res = await fetch("/api/admin/ecpay-invoice/void", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          ...(order.source === "purchase" ? { purchaseId: order.id } : { orderId: order.id }),
          invoiceNo: order.ecpayInvoiceNo,
          invoiceDate: order.ecpayInvoiceDate.split("+")[0].split(" ")[0],
          reason: reason || "管理員作廢",
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setOrders((prev) => prev.map((o) => o.id === order.id && o.source === order.source ? { ...o, ecpayInvoiceNo: null, ecpayInvoiceDate: null, ecpayInvoicedAt: null } : o));
        alert("發票已成功作廢");
      } else {
        alert(data.message || "作廢失敗");
      }
    } catch {
      alert("作廢發票時發生錯誤");
    } finally {
      setVoidingId(null);
    }
  };

  const handleSendReminder = async (order: Order) => {
    setRemindingId(order.id);
    setRemindMsg(null);
    try {
      const res = await fetch(`/api/admin/purchases/${order.id}/send-payment-reminder`, {
        method: "POST",
        credentials: "include",
      });
      const data = await res.json();
      setRemindMsg({ id: order.id, ok: res.ok, text: data.message });
    } catch {
      setRemindMsg({ id: order.id, ok: false, text: "發送失敗" });
    }
    setRemindingId(null);
  };

  // An order marked paid by hand before that opened anything: open its courses and vouchers now.
  const handleFulfillPaid = async (order: Order) => {
    if (!window.confirm(`補開通訂單 ${order.orderNumber}？\n會開通這筆訂單買的全部課程、發上課券、送 500 積分並寄歡迎信。已經給過的不會重複給。`)) return;
    const key = `${order.source}-${order.id}`;
    setResendingId(key);
    setResendMsg(null);
    try {
      const res = await fetch(`/api/admin/orders/${order.id}/fulfill-paid`, { method: "POST", credentials: "include" });
      const data = await res.json().catch(() => ({}));
      setResendMsg({ id: key, ok: res.ok, text: res.ok
        ? (data.settlement?.needsReview ? "已開通；保留的梯次名額已過期，請到梯次管理確認座位" : "已開通全部課程與上課券")
        : (data.message || `開通失敗（${res.status}）`) });
      if (res.ok) await fetchOrders();
    } catch {
      setResendMsg({ id: key, ok: false, text: "開通失敗，請檢查網路後再試" });
    }
    setResendingId(null);
  };

  const handleResendWelcome = async (order: Order) => {
    if (!window.confirm(`補寄歡迎信至 ${order.userEmail || "此學員的登入信箱"}？此操作不會重複發課。`)) return;
    const id = order.id;
    const key = `${order.source}-${id}`;
    setResendingId(key);
    setResendMsg(null);
    try {
      const res = await fetch(`/api/admin/${order.source === "purchase" ? "purchases" : "orders"}/${id}/resend-welcome`, {
        method: "POST",
        credentials: "include",
      });
      const data = await res.json();
      setResendMsg({ id: key, ok: res.ok, text: data.message });
    } catch {
      setResendMsg({ id: key, ok: false, text: "發送失敗" });
    }
    setResendingId(null);
  };

  const handleBulkReminder = async () => {
    // Only pending purchase orders may receive a payment reminder.
    const pendingIds = orders
      .filter((o) => o.source === "purchase" && o.status === "pending" && selectedIds.has(o.id))
      .map((o) => o.id);
    const excluded = selectedIds.size - pendingIds.length;
    if (!pendingIds.length) {
      setBulkRemindMsg({ ok: false, text: "選取的訂單中沒有「待付款」訂單，不需寄送" });
      return;
    }
    if (!window.confirm(`確定要向 ${pendingIds.length} 筆「待付款」訂單寄送催付款通知？${excluded > 0 ? `\n（已自動排除 ${excluded} 筆非待付款訂單）` : ""}`)) return;
    setBulkRemindSending(true);
    setBulkRemindMsg(null);
    let sent = 0;
    let skipped = excluded;
    let failedCount = 0;
    try {
      const CHUNK = 20;
      for (let i = 0; i < pendingIds.length; i += CHUNK) {
        const chunk = pendingIds.slice(i, i + CHUNK);
        setBulkRemindMsg({ ok: true, text: `寄送中… ${Math.min(i + CHUNK, pendingIds.length)}/${pendingIds.length}` });
        const res = await fetch(`/api/admin/purchases/bulk-payment-reminder`, {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ids: chunk }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          setBulkRemindMsg({ ok: false, text: data.message || `寄送失敗 (${res.status})，已寄出 ${sent} 封` });
          setBulkRemindSending(false);
          return;
        }
        sent += data.sent || 0;
        skipped += data.skipped || 0;
        failedCount += data.failed || 0;
      }
      setBulkRemindMsg({
        ok: failedCount === 0,
        text: `已寄出 ${sent} 封${skipped ? `，略過 ${skipped} 筆` : ""}${failedCount ? `，失敗 ${failedCount} 筆` : ""}`,
      });
    } catch (e) {
      setBulkRemindMsg({ ok: false, text: e instanceof Error ? e.message : "寄送失敗" });
    } finally {
      setBulkRemindSending(false);
    }
  };

  const toggleSelect = (id: number) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    const purchaseIds = filteredOrders.filter((o) => o.source === "purchase").map((o) => o.id);
    const allSelected = purchaseIds.every((id) => selectedIds.has(id));
    if (allSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(purchaseIds));
    }
  };

  return (
    <div>
      <div className="flex items-center gap-4 mb-6">
        {user?.role === "admin" && (
          <Link href="/admin/courses" aria-label="返回課程中心">
            <span className="p-2 rounded-xl hover:bg-muted transition-colors cursor-pointer">
              <ArrowLeft className="w-5 h-5 text-muted-foreground" />
            </span>
          </Link>
        )}
        <div className="flex-1">
          <h1 className="text-2xl font-display font-bold text-foreground">訂單中心</h1>
          <NotificationEmailDialog />
          <p className="text-sm text-muted-foreground mt-1">查看並管理所有學員訂單</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-green-50 border border-green-100" data-testid="text-orders-filter-total">
            <Package className="w-4 h-4 text-green-700" />
            <span className="font-bold text-green-700 text-sm">符合條件共 {total} 筆{paidTotal!==null && `，已付款 ${paidTotal} 筆`}</span>
          </div>
          <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-purple-50 border border-purple-100">
            <ShoppingCart className="w-4 h-4 text-purple-600" />
            <span className="font-bold text-purple-600 text-sm">本頁 {purchaseCount} 筆課程</span>
          </div>
          <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-blue-50 border border-blue-100">
            <Coins className="w-4 h-4 text-blue-600" />
            <span className="font-bold text-blue-600 text-sm">本頁 {topupCount} 筆充值</span>
          </div>
          <button
            onClick={() => setDupOpen(true)}
            className="px-3 py-2 rounded-xl border border-red-200 bg-white text-sm font-medium text-red-600 hover:bg-red-50 transition-colors flex items-center gap-2"
            title="找出並封存同一學員同一方案的重複訂單"
          >
            <Trash2 className="w-4 h-4" />
            封存重複訂單
          </button>
          <button
            onClick={handleExportCsv}
            disabled={filteredOrders.length === 0}
            className="px-3 py-2 rounded-xl border border-border bg-white text-sm font-medium text-foreground hover:bg-muted/50 transition-colors flex items-center gap-2 disabled:opacity-50"
            title="匯出本頁訂單為 CSV"
          >
            <FileDown className="w-4 h-4" />
            匯出本頁 CSV
          </button>
          <button
            onClick={() => setManualOrderOpen(true)}
            className="px-3 py-2 rounded-xl bg-primary text-white text-sm font-medium hover:bg-primary/90 transition-colors flex items-center gap-2"
          >
            <ShoppingCart className="w-4 h-4" />
            新增手動訂單
          </button>
        </div>
      </div>

      {paidOrders.length > 0 && (
        <div className="space-y-3 mb-6">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-white rounded-xl border border-border p-3">
              <div className="text-xs text-muted-foreground mb-1">本頁線上收款</div>
              <div className="text-lg font-bold text-foreground">NT$ {totalAmount.toLocaleString()}</div>
              <div className="text-xs text-muted-foreground">{paidOrders.length} 筆已完成</div>
              {Object.keys(foreignByCurrency).length > 0 && (
                <div className="text-[10px] text-blue-600 mt-1">
                  含外幣換算：{Object.entries(foreignByCurrency).map(([cur, data]) => `${getCurrencyLabel(cur)}${data.total.toLocaleString()}≈NT$${data.totalTWD.toLocaleString()}`).join("、")}
                </div>
              )}
            </div>
            {totalManualAmount > 0 && (
              <div className="bg-white rounded-xl border border-border p-3">
                <div className="text-xs text-muted-foreground mb-1">手動紀錄收款</div>
                <div className="text-lg font-bold text-foreground">NT$ {totalManualAmount.toLocaleString()}</div>
                <div className="text-xs text-muted-foreground">{manualOrders.length} 筆已完成</div>
              </div>
            )}
            <div className="bg-white rounded-xl border border-border p-3">
              <div className="text-xs text-muted-foreground mb-1">通路手續費</div>
              <div className="text-lg font-bold text-red-600">-NT$ {totalFee.toLocaleString()}</div>
            </div>
            <div className="bg-white rounded-xl border border-border p-3">
              <div className="text-xs text-muted-foreground mb-1">營業稅</div>
              <div className="text-lg font-bold text-red-600">-NT$ {totalTax.toLocaleString()}</div>
            </div>
            <div className="bg-white rounded-xl border border-border p-3">
              <div className="text-xs text-muted-foreground mb-1">淨收入</div>
              <div className="text-lg font-bold text-green-700">NT$ {totalNet.toLocaleString()}</div>
            </div>
          </div>
          {invoiceCount > 0 && (
            <div className="bg-amber-50 rounded-xl border border-amber-200 p-3 flex items-center gap-3">
              <Receipt className="w-5 h-5 text-amber-600 flex-shrink-0" />
              <div>
                <div className="text-xs text-amber-700 mb-0.5">本頁需開發票金額</div>
                <div className="text-lg font-bold text-amber-700">NT$ {totalInvoiceAmount.toLocaleString()}</div>
              </div>
              <div className="text-xs text-amber-600 ml-auto">{invoiceCount} 筆需開發票</div>
            </div>
          )}
        </div>
      )}

      {regionStats && regionStats.regions.length > 0 && (
        <div className="bg-white rounded-2xl border border-border/50 shadow-sm mb-6 overflow-hidden">
          <button
            onClick={() => setRegionOpen(!regionOpen)}
            className="w-full flex items-center justify-between px-5 py-3.5 hover:bg-muted/30 transition-colors"
          >
            <div className="flex items-center gap-3">
              <Globe className="w-5 h-5 text-primary" />
              <span className="font-bold text-foreground">學員地區分析</span>
              <span className="text-xs bg-primary/10 text-primary px-2 py-0.5 rounded-full font-medium">
                {regionStats.regionCount} 個地區
              </span>
            </div>
            {regionOpen ? (
              <ChevronUp className="w-4 h-4 text-muted-foreground" />
            ) : (
              <ChevronDown className="w-4 h-4 text-muted-foreground" />
            )}
          </button>
          {regionOpen && (
            <div className="px-5 pb-5 border-t border-border/30">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4 mb-4">
                <div className="bg-blue-50 rounded-xl p-3 border border-blue-100">
                  <div className="text-xs text-blue-600 mb-1">總學員數</div>
                  <div className="text-xl font-bold text-blue-700">{regionStats.totalUsers}</div>
                </div>
                <div className="bg-green-50 rounded-xl p-3 border border-green-100">
                  <div className="text-xs text-green-600 mb-1">已填號碼</div>
                  <div className="text-xl font-bold text-green-700">{regionStats.totalWithPhone}</div>
                </div>
                <div className="bg-purple-50 rounded-xl p-3 border border-purple-100">
                  <div className="text-xs text-purple-600 mb-1">覆蓋地區</div>
                  <div className="text-xl font-bold text-purple-700">{regionStats.regionCount}</div>
                </div>
                <div className="bg-gray-50 rounded-xl p-3 border border-gray-200">
                  <div className="text-xs text-gray-500 mb-1">未填號碼</div>
                  <div className="text-xl font-bold text-gray-600">{regionStats.noPhoneCount}</div>
                </div>
              </div>
              <div className="space-y-2">
                {regionStats.regions.map((r) => {
                  const pct = regionStats.totalWithPhone > 0 ? (r.count / regionStats.totalWithPhone) * 100 : 0;
                  return (
                    <div key={r.prefix} className="flex items-center gap-3">
                      <span className="text-lg w-8 text-center">{r.flag}</span>
                      <div className="w-24 sm:w-32 text-sm font-medium text-foreground truncate">{r.label}</div>
                      <div className="flex-1 h-7 bg-muted/30 rounded-full overflow-hidden relative">
                        <div
                          className="absolute inset-y-0 left-0 bg-gradient-to-r from-primary/70 to-primary rounded-full transition-all duration-500"
                          style={{ width: `${Math.max(pct, 2)}%` }}
                        />
                        <div className="absolute inset-0 flex items-center px-3">
                          <span className="text-xs font-bold text-white drop-shadow-sm"
                            style={{ opacity: pct > 10 ? 1 : 0 }}
                          >
                            {r.count} 人
                          </span>
                        </div>
                      </div>
                      <div className="w-16 text-right">
                        <span className="text-sm font-bold text-foreground">{r.count}</span>
                        <span className="text-xs text-muted-foreground ml-1">({pct.toFixed(1)}%)</span>
                      </div>
                    </div>
                  );
                })}
                {regionStats.unknownCount > 0 && (
                  <div className="flex items-center gap-3">
                    <span className="text-lg w-8 text-center">❓</span>
                    <div className="w-24 sm:w-32 text-sm font-medium text-muted-foreground">其他/未識別</div>
                    <div className="flex-1 h-7 bg-muted/30 rounded-full overflow-hidden relative">
                      <div
                        className="absolute inset-y-0 left-0 bg-gray-300 rounded-full"
                        style={{ width: `${Math.max((regionStats.unknownCount / regionStats.totalWithPhone) * 100, 2)}%` }}
                      />
                    </div>
                    <div className="w-16 text-right">
                      <span className="text-sm font-bold text-gray-500">{regionStats.unknownCount}</span>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      <ListPagination page={page} total={total} loading={loading} onPage={setPage}/>
      <p className="text-xs text-muted-foreground mb-3">搜尋與篩選涵蓋全部訂單，上方「符合條件」的筆數是全部分頁加總；列表、金額小計、CSV 與批次勾選為本頁資料。整體收支請至財務報表查看。</p>
      {loadError && <div role="alert" className="text-red-600">{loadError}<button onClick={()=>void fetchOrders()} className="ml-3 underline">重新載入</button></div>}
      <div className="flex flex-col sm:flex-row gap-3 mb-4">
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
          <select
            value={courseFilter}
            onChange={(e) => setCourseFilter(e.target.value as typeof courseFilter)}
            className="px-3 py-2.5 rounded-xl border border-border bg-white text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
          >
            <option value="all">全部課程</option>
            <option value="vibecoding">AI創業家</option>
            <option value="ai-video">AI商業影音實戰</option>
            <option value="ai-staff-gorkbot">AI 超級員工</option>
            <option value="ai-starter">AI大學幼幼班</option>
            <option value="ai-middle">AI大學中學班</option>
            <option value="unknown">未分類</option>
          </select>
          <select
            value={invoiceFilter}
            onChange={(e) => setInvoiceFilter(e.target.value)}
            className="px-3 py-2.5 rounded-xl border border-border bg-white text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
          >
            <option value="all">全部發票</option>
            <option value="yes">要開發票</option>
            <option value="no">不開發票</option>
          </select>
          <select aria-label="訂單封存狀態" data-testid="select-order-archive" value={archiveFilter} onChange={e => setArchiveFilter(e.target.value)}
            className="px-3 py-2.5 rounded-xl border border-border bg-white text-sm focus:outline-none focus:ring-2 focus:ring-primary/40">
            <option value="active">未封存</option>
            <option value="archived">已封存</option>
            <option value="all">全部含封存</option>
          </select>
          <ColumnToggleDropdown
            visibleColumns={visibleColumns}
            onToggle={toggleColumn}
            onReset={resetColumns}
          />
        </div>
      </div>

      {archiveNotice && <p role="status" className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{archiveNotice}</p>}
      {archiveError && <p role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{archiveError}</p>}
      <p className="mb-4 text-xs text-muted-foreground">封存僅隱藏訂單，可篩選「已封存」還原；付款、發票、合約、報名及學員權益均保留。財務報表仍計入原紀錄。</p>

      {selectedIds.size > 0 && (
        <div className="flex items-center gap-3 mb-4 px-4 py-3 bg-purple-50 border border-purple-200 rounded-xl">
          <span className="text-sm font-medium text-purple-700">已選 {selectedIds.size} 筆課程訂單</span>
          <button
            onClick={() => setBatchOpen(true)}
            className="px-3 py-1.5 bg-primary text-white rounded-lg text-xs font-medium hover:bg-primary/90 transition-colors"
          >
            批量編輯
          </button>
          <button
            onClick={handleBulkReminder}
            disabled={bulkRemindSending}
            className="px-3 py-1.5 bg-amber-500 text-white rounded-lg text-xs font-medium hover:bg-amber-600 transition-colors disabled:opacity-50 flex items-center gap-1.5"
          >
            {bulkRemindSending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
            批量寄送催付款
          </button>
          {bulkRemindMsg && (
            <span className={`text-xs ${bulkRemindMsg.ok ? "text-green-700" : "text-red-600"}`}>{bulkRemindMsg.text}</span>
          )}
          <button
            onClick={() => setSelectedIds(new Set())}
            className="px-3 py-1.5 bg-white border border-border text-muted-foreground rounded-lg text-xs font-medium hover:bg-muted/50 transition-colors"
          >
            取消選取
          </button>
        </div>
      )}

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
                <th className="text-center px-3 py-3 w-10">
                  <button onClick={toggleSelectAll} className="text-muted-foreground hover:text-foreground">
                    {filteredOrders.filter((o) => o.source === "purchase").every((o) => selectedIds.has(o.id)) && filteredOrders.some((o) => o.source === "purchase")
                      ? <CheckSquare className="w-4 h-4" />
                      : <Square className="w-4 h-4" />}
                  </button>
                </th>
                {col("type") && <th className="text-left px-3 py-3 font-semibold text-foreground">類型</th>}
                {col("orderNumber") && <th className="text-left px-3 py-3 font-semibold text-foreground">訂單編號</th>}
                {col("student") && <th className="text-left px-3 py-3 font-semibold text-foreground">學員</th>}
                {col("product") && <th className="text-left px-3 py-3 font-semibold text-foreground">商品</th>}
                <th className="text-left px-3 py-3 font-semibold text-foreground">方案/地區</th>
                {col("amount") && <th className="text-right px-3 py-3 font-semibold text-foreground">金額</th>}
                {col("channel") && <th className="text-left px-3 py-3 font-semibold text-foreground">通路</th>}
                {col("fee") && <th className="text-right px-3 py-3 font-semibold text-foreground">手續費</th>}
                {col("invoice") && <th className="text-center px-3 py-3 font-semibold text-foreground">發票</th>}
                {col("net") && <th className="text-right px-3 py-3 font-semibold text-foreground">淨收入</th>}
                {col("status") && <th className="text-center px-3 py-3 font-semibold text-foreground">狀態</th>}
                {col("grant") && <th className="text-center px-3 py-3 font-semibold text-foreground">發課狀態</th>}
                {col("time") && <th className="text-left px-3 py-3 font-semibold text-foreground">時間</th>}
                <th className="text-center px-3 py-3 font-semibold text-foreground">操作</th>
              </tr>
            </thead>
            <tbody>
              {filteredOrders.map((order) => {
                const isPurchase = order.source === "purchase";
                const courseOrder = isCourseOrder(order);
                const course = inferCourse(order.productName, order.planCode);
                return (
                  <React.Fragment key={`${order.source}-${order.id}`}>
                  <tr className="border-b border-border/50 hover:bg-muted/20 transition-colors">
                    <td className="px-3 py-3 text-center">
                      {isPurchase ? (
                        <button onClick={() => toggleSelect(order.id)} className="text-muted-foreground hover:text-foreground">
                          {selectedIds.has(order.id) ? <CheckSquare className="w-4 h-4 text-primary" /> : <Square className="w-4 h-4" />}
                        </button>
                      ) : (
                        <span className="w-4 h-4 inline-block" />
                      )}
                    </td>
                    {col("type") && (
                    <td className="px-3 py-3">
                      <div className="flex flex-col gap-1">
                        <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium ${courseOrder ? "bg-purple-100 text-purple-700" : "bg-blue-100 text-blue-700"}`}>
                          {courseOrder ? <ShoppingCart className="w-3 h-3" /> : <Coins className="w-3 h-3" />}
                          {courseOrder ? "課程" : "充值"}
                        </span>
                        {(() => {
                          const ch = order.paymentChannel || order.paymentGateway;
                          if (!ch) return null;
                          const map: Record<string, { label: string; bg: string; text: string }> = {
                            stripe: { label: "Stripe", bg: "bg-indigo-100", text: "text-indigo-700" },
                            airwallex: { label: "Airwallex", bg: "bg-cyan-100", text: "text-cyan-700" },
                            lwallet: { label: "Airwallex", bg: "bg-cyan-100", text: "text-cyan-700" },
                            zhongzu: { label: "中租", bg: "bg-amber-100", text: "text-amber-700" },
                            credit_installment: { label: "分期", bg: "bg-orange-100", text: "text-orange-700" },
                            wechat: { label: "WeChat", bg: "bg-green-100", text: "text-green-700" },
                            alipay: { label: "Alipay", bg: "bg-blue-100", text: "text-blue-700" },
                            bank_transfer: { label: "銀行轉帳", bg: "bg-gray-100", text: "text-gray-700" },
                            ecpay: { label: "綠界", bg: "bg-emerald-100", text: "text-emerald-700" },
                            newebpay: { label: "藍新", bg: "bg-sky-100", text: "text-sky-700" },
                            newebpay_credit: { label: "藍新", bg: "bg-sky-100", text: "text-sky-700" },
                            newebpay_cvs: { label: "藍新超商", bg: "bg-sky-100", text: "text-sky-700" },
                            pay4u: { label: "無卡分期", bg: "bg-amber-100", text: "text-amber-700" },
                            manual: { label: "手動", bg: "bg-gray-100", text: "text-gray-700" },
                          };
                          const info = map[ch]
                            ?? (ch.startsWith("ecpay_installment_") ? { label: "綠界分期", bg: "bg-emerald-100", text: "text-emerald-700" } : undefined);
                          if (!info) return null;
                          return (
                            <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium ${info.bg} ${info.text}`}>
                              {info.label}
                            </span>
                          );
                        })()}
                      </div>
                    </td>
                    )}
                    {col("orderNumber") && (
                      <td className="px-3 py-3 font-mono text-xs">
                        {order.gatewayTradeNo && (
                          <div
                            className="text-[10px] text-primary mb-0.5"
                            title="金流交易序號（對帳用）"
                          >
                            {order.gatewayTradeNo}
                          </div>
                        )}
                        {order.orderNumber}
                      </td>
                    )}
                    {col("student") && (
                    <td className="px-3 py-3 relative">
                      <button
                        onClick={() => setMemberDetailId(memberDetailId === `${order.source}-${order.id}` ? null : `${order.source}-${order.id}`)}
                        className="text-left hover:bg-primary/5 rounded-lg px-1.5 py-1 -mx-1.5 -my-1 transition-colors group"
                      >
                        <div className="font-medium text-foreground group-hover:text-primary transition-colors">{order.userName || "—"}</div>
                        <div className="text-xs text-muted-foreground">{order.userEmail}</div>
                        {(() => {
                          const t = order.userCourseTier;
                          if (t === "full") return <span className="mt-1 inline-block px-1.5 py-0.5 rounded text-[10px] font-medium bg-amber-100 text-amber-700">身分：Full</span>;
                          if (t === "starter") return <span className="mt-1 inline-block px-1.5 py-0.5 rounded text-[10px] font-medium bg-sky-100 text-sky-700">身分：Starter</span>;
                          if (t === "none") return <span className="mt-1 inline-block px-1.5 py-0.5 rounded text-[10px] font-medium bg-gray-100 text-gray-500">身分：未開通</span>;
                          return null;
                        })()}
                      </button>
                      {memberDetailId === `${order.source}-${order.id}` && (
                        <div className="absolute z-30 mt-1 bg-white rounded-xl shadow-xl border border-border p-4 w-72 animate-in fade-in zoom-in-95 duration-150">
                          <div className="flex items-center justify-between mb-3">
                            <span className="text-sm font-bold text-foreground">會員資料</span>
                            <button onClick={() => setMemberDetailId(null)} className="p-1 hover:bg-muted rounded-lg transition-colors">
                              <X className="w-3.5 h-3.5 text-muted-foreground" />
                            </button>
                          </div>
                          <div className="space-y-2.5">
                            <div className="flex items-center gap-2.5">
                              <User className="w-4 h-4 text-muted-foreground shrink-0" />
                              <span className="text-sm text-foreground">{order.userName || "未填寫"}</span>
                            </div>
                            <div className="flex items-center gap-2.5">
                              <Mail className="w-4 h-4 text-muted-foreground shrink-0" />
                              <a href={`mailto:${order.userEmail}`} className="text-sm text-primary hover:underline break-all">{order.userEmail || "未填寫"}</a>
                            </div>
                            <div className="flex items-center gap-2.5">
                              <Phone className="w-4 h-4 text-muted-foreground shrink-0" />
                              {order.userPhone ? (
                                <a href={`tel:${order.userPhone}`} className="text-sm text-primary hover:underline">{order.userPhone}</a>
                              ) : (
                                <span className="text-sm text-muted-foreground">未填寫</span>
                              )}
                            </div>
                          </div>
                        </div>
                      )}
                    </td>
                    )}
                    {col("product") && (
                      <td className="min-w-64 max-w-md px-3 py-3 text-foreground break-words">
                        <div>{order.productName}</div>
                        {(() => {
                          const resolved = inferCourse(order.productName, order.planCode);
                          if (!resolved) return null;
                          const badge = COURSE_BADGE[resolved];
                          return (
                            <div className={`mt-1 inline-flex items-center gap-1 text-[10px] font-medium px-1.5 py-0.5 rounded-full border ${badge.cls}`}>
                              {badge.label}
                            </div>
                          );
                        })()}
                        {order.planCode && (
                          <div className="mt-1 ml-1 inline-flex items-center gap-1 text-[10px] font-mono text-primary bg-primary/10 px-1.5 py-0.5 rounded">
                            {order.planCode}
                          </div>
                        )}
                      </td>
                    )}
                    <td className="min-w-64 max-w-md px-3 py-3">
                      <div className="flex flex-col gap-0.5">
                        {course && <span className={`inline-block w-fit rounded border px-1.5 py-0.5 text-xs ${COURSE_BADGE[course].cls}`}>{COURSE_BADGE[course].label}</span>}
                        {courseOrder && !col("product") && <span className="max-w-64 text-xs leading-relaxed text-muted-foreground">{order.productName}</span>}
                        {(() => {
                          const t = (order as { tier?: string | null }).tier;
                          if (t === "full") return <span className="inline-block px-1.5 py-0.5 rounded text-[10px] font-medium bg-amber-100 text-amber-700 w-fit">Full</span>;
                          if (t === "starter") return <span className="inline-block px-1.5 py-0.5 rounded text-[10px] font-medium bg-sky-100 text-sky-700 w-fit">Starter</span>;
                          if (t === "upgrade") return <span className="inline-block px-1.5 py-0.5 rounded text-[10px] font-medium bg-purple-100 text-purple-700 w-fit">Upgrade</span>;
                          return null;
                        })()}
                        {(() => {
                          const r = (order as { region?: string | null }).region;
                          if (!r) return null;
                          return <span className="text-[10px] text-muted-foreground">{r === "global" ? "🌐 Global" : r === "tw" ? "🇹🇼 TW" : r}</span>;
                        })()}
                        <span className="text-[10px] text-muted-foreground font-mono">{(order.currency || "TWD").toUpperCase()}</span>
                      </div>
                    </td>
                    {col("amount") && (
                    <td className="px-3 py-3 text-right font-bold text-foreground">
                      <span>{formatAmount(order.amount, order.currency)}</span>
                      {!isTWD(order.currency) && (
                        <div className="text-[10px] text-blue-600 font-normal">≈NT$ {(order.amountTWD || 0).toLocaleString()}</div>
                      )}
                    </td>
                    )}
                    {col("channel") && (
                    <td className="px-3 py-3">
                      {order.paymentChannelLabel ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-lg text-xs bg-gray-100 text-gray-700 font-medium">
                          {order.paymentChannelLabel}
                        </span>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </td>
                    )}
                    {col("fee") && (
                    <td className="px-3 py-3 text-right text-xs">
                      {isPurchase && (order.channelFeeAmount || 0) > 0 ? (
                        <div>
                          <span className="text-red-600 font-medium">-{order.channelFeeAmount?.toLocaleString()}</span>
                          {order.channelFeeRate && (
                            <div className="text-muted-foreground text-[10px]">{order.channelFeeRate}</div>
                          )}
                        </div>
                      ) : isPurchase ? (
                        <span className="text-muted-foreground">—</span>
                      ) : null}
                    </td>
                    )}
                    {col("invoice") && (
                    <td className="px-3 py-3 text-center">
                      {order.ecpayInvoiceNo ? <span className="text-xs text-primary">
                        {order.ecpayInvoiceNo.startsWith("ISSUING-") ? "開票結果待確認" : order.ecpayInvoiceNo}
                      </span> : !canIssueInvoice(order) ? (
                        <span className="text-xs text-muted-foreground">{NO_INVOICE_LABEL}</span>
                      ) : isPurchase ? (
                        order.invoiceRequired ? (
                          <div className="flex flex-col items-center">
                            <Receipt className="w-3.5 h-3.5 text-amber-600" />
                            <span className="text-[10px] text-red-600 font-medium">-{order.taxAmount?.toLocaleString()}</span>
                          </div>
                        ) : order.status === "paid" && AUTO_INVOICE_GATEWAYS.includes(order.paymentGateway || "") ? (
                          <span className="text-xs font-medium text-rose-600">發票未開</span>
                        ) : (
                          <span className="text-xs text-muted-foreground">否</span>
                        )
                      ) : courseOrder ? (
                        order.status === "paid" && AUTO_INVOICE_GATEWAYS.includes(order.paymentGateway || "")
                          ? <span className="text-xs font-medium text-rose-600">發票未開</span>
                          : <span className="text-xs text-muted-foreground">尚未開票</span>
                      ) : null}
                    </td>
                    )}
                    {col("net") && (
                    <td className="px-3 py-3 text-right">
                      {isPurchase && (order.netAmount || 0) > 0 ? (
                        <span className="font-bold text-green-700 text-xs">{formatAmount(order.netAmount || 0, order.currency)}</span>
                      ) : isPurchase ? (
                        <span className="text-xs text-muted-foreground">—</span>
                      ) : null}
                    </td>
                    )}
                    {col("status") && (
                    <td className="px-3 py-3 text-center">
                      <span className={`inline-block px-2.5 py-1 rounded-lg text-xs font-medium ${statusColors[order.status] || "bg-gray-100 text-gray-600"}`}>
                        {statusLabels[order.status] || order.status}
                      </span>
                    </td>
                    )}
                    {col("grant") && (
                    <td className="px-3 py-3 text-center">
                      {isPurchase ? (
                        <button
                          type="button"
                          onClick={() => toggleEnrollments(order.id)}
                          className="inline-flex items-center gap-1 hover:opacity-80"
                          title={enrollmentsOpenId === order.id ? "收合" : "查看發課明細"}
                        >
                          <GrantStatusBadge grantStatus={order.grantStatus} />
                          {order.welcomeEmail && <WelcomeBadge status={order.welcomeEmail} />}
                        </button>
                      ) : order.needsFulfillment ? (
                        <div className="flex flex-col items-center gap-1" data-testid="order-needs-fulfillment">
                          <span className="inline-block px-2 py-0.5 rounded text-xs font-medium bg-rose-100 text-rose-700">已付款，尚未開通</span>
                          <button type="button" onClick={() => handleFulfillPaid(order)} disabled={resendingId === `${order.source}-${order.id}`}
                            className="px-2 py-1 rounded text-xs font-semibold bg-primary text-primary-foreground hover:opacity-90 disabled:opacity-50" data-testid="button-fulfill-paid">
                            {resendingId === `${order.source}-${order.id}` ? "開通中…" : "補開通"}
                          </button>
                          {resendMsg && resendMsg.id === `${order.source}-${order.id}` && (
                            <span role="status" className={`text-[11px] ${resendMsg.ok ? "text-green-600" : "text-red-600"}`}>{resendMsg.text}</span>
                          )}
                        </div>
                      ) : order.fulfillment ? (
                        <OrderFulfillmentCell fulfillment={order.fulfillment} />
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </td>
                    )}
                    {col("time") && (
                    <td className="px-3 py-3 text-muted-foreground text-xs whitespace-nowrap">
                      {new Date(order.createdAt).toLocaleString("zh-TW")}
                    </td>
                    )}
                    <td className="px-3 py-3 text-center">
                      <div className="flex flex-col items-center gap-1.5">
                        <button
                          onClick={() => setEditOrder(order)}
                          className="px-3 py-1.5 bg-muted hover:bg-muted/80 text-foreground rounded-lg text-xs font-medium transition-colors"
                        >
                          編輯
                        </button>
                        {(isPurchase || courseOrder) && (order.status === "completed" || order.status === "paid") && (
                          <>
                            <button
                              onClick={() => handleResendWelcome(order)}
                              disabled={resendingId !== null}
                              className="inline-flex items-center gap-1 px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-lg text-xs font-medium transition-colors disabled:opacity-50"
                            >
                              {resendingId === `${order.source}-${order.id}` ? (
                                <Loader2 className="w-3 h-3 animate-spin" />
                              ) : (
                                <Mail className="w-3 h-3" />
                              )}
                              補發歡迎信
                            </button>
                            {isPurchase && <button
                              onClick={() => setInvoiceOrder(order)}
                              className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                                order.invoiceSentAt
                                  ? "bg-green-50 hover:bg-green-100 text-green-700"
                                  : "bg-purple-50 hover:bg-purple-100 text-purple-700"
                              }`}
                            >
                              {order.invoiceSentAt ? (
                                <>
                                  <Check className="w-3 h-3" />
                                  Invoice 已寄出
                                </>
                              ) : (
                                <>
                                  <FileDown className="w-3 h-3" />
                                  HK Invoice
                                </>
                              )}
                            </button>}
                            {!canIssueInvoice(order) && (
                              <span title="海外收款的數位商品寄 HK Invoice，不開台灣發票" className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium bg-muted text-muted-foreground">
                                <Receipt className="w-3 h-3" />
                                {NO_INVOICE_LABEL}
                              </span>
                            )}
                            {(isPurchase || courseOrder) && canIssueInvoice(order) && (
                              <>
                                <button
                                  onClick={() => setEcpayInvoiceOrder(order)}
                                  disabled={!!order.ecpayInvoiceNo}
                                  title={order.ecpayInvoiceNo?.startsWith("ISSUING-") ? "開票結果待確認，請先核對綠界紀錄" : undefined}
                                  className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                                    order.ecpayInvoiceNo
                                      ? "bg-emerald-50 hover:bg-emerald-100 text-emerald-700"
                                      : "bg-orange-50 hover:bg-orange-100 text-orange-700"
                                  }`}
                                >
                                  {order.ecpayInvoiceNo ? (
                                    <>
                                      <Check className="w-3 h-3" />
                                      {order.ecpayInvoiceNo.startsWith("ISSUING-") ? "開票結果待確認" : order.ecpayInvoiceNo}
                                    </>
                                  ) : (
                                    <>
                                      <Receipt className="w-3 h-3" />
                                      開發票
                                    </>
                                  )}
                                </button>
                                {order.ecpayInvoiceNo && !order.ecpayInvoiceNo.startsWith("ISSUING-") && (
                                  <button
                                    onClick={() => handleVoidInvoice(order)}
                                    disabled={voidingId === order.id}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-red-50 hover:bg-red-100 text-red-600 rounded-lg text-xs font-medium transition-colors disabled:opacity-50"
                                  >
                                    {voidingId === order.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <Trash2 className="w-3 h-3" />}
                                    作廢
                                  </button>
                                )}
                              </>
                            )}
                            {resendMsg && resendMsg.id === `${order.source}-${order.id}` && (
                              <span role="status" className={`text-[11px] ${resendMsg.ok ? "text-green-600" : "text-red-600"}`}>
                                {resendMsg.text}
                              </span>
                            )}
                          </>
                        )}
                        {isPurchase && order.status !== "completed" && order.status !== "paid" && (
                          <>
                            <button
                              onClick={() => handleSendReminder(order)}
                              disabled={remindingId === order.id}
                              className="inline-flex items-center gap-1 px-3 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-700 rounded-lg text-xs font-medium transition-colors disabled:opacity-50"
                            >
                              {remindingId === order.id ? (
                                <Loader2 className="w-3 h-3 animate-spin" />
                              ) : (
                                <Bell className="w-3 h-3" />
                              )}
                              催付款提醒
                            </button>
                            {remindMsg && remindMsg.id === order.id && (
                              <span className={`text-[11px] ${remindMsg.ok ? "text-green-600" : "text-red-600"}`}>
                                {remindMsg.text}
                              </span>
                            )}
                          </>
                        )}
                        <button
                          onClick={() => handleDelete(order)}
                          disabled={deletingId !== null}
                          data-testid={`button-archive-${order.source}-${order.id}`}
                          className="inline-flex items-center gap-1 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-medium transition-colors disabled:opacity-50 focus-visible:ring-2 focus-visible:ring-primary"
                        >
                          {deletingId === `${order.source}:${order.id}` ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            order.archivedAt ? <ArchiveRestore className="w-3 h-3" /> : <Archive className="w-3 h-3" />
                          )}
                          {order.archivedAt ? "還原" : "封存"}
                        </button>
                      </div>
                    </td>
                  </tr>
                  {isPurchase && enrollmentsOpenId === order.id && (
                    <tr className="border-b border-border/50 bg-muted/10">
                      <td colSpan={visibleColumns.size + 2} className="px-6 py-3">
                        {(() => {
                          const d = enrollmentsData[order.id];
                          const selectedCode = grantPlanByOrder[order.id] ?? order.planCode ?? "";
                          const planPicker = (
                            <div className="flex flex-col gap-1 p-2 rounded border border-dashed border-purple-200 bg-purple-50/40">
                              <div className="text-[11px] font-semibold text-purple-900">手動選擇產品方案開通課程</div>
                              <div className="flex flex-wrap items-center gap-2">
                                <select
                                  value={selectedCode}
                                  onChange={(e) => setGrantPlanByOrder((prev) => ({ ...prev, [order.id]: e.target.value }))}
                                  className="text-xs px-2 py-1 rounded border border-border bg-white min-w-[220px]"
                                >
                                  <option value="">選擇方案 ...</option>
                                  {pagePlanOptions.map((p) => (
                                    <option key={p.code} value={p.code}>
                                      {p.campaignTitle ? `${p.campaignTitle} - ${p.title}` : p.title}（{p.code}）
                                    </option>
                                  ))}
                                </select>
                                <button
                                  onClick={() => handleGrantByPlan(order)}
                                  disabled={grantingByPlanId === order.id || !selectedCode}
                                  className="inline-flex items-center gap-1 px-3 py-1 bg-purple-600 hover:bg-purple-700 text-white rounded text-xs font-medium transition-colors disabled:opacity-50"
                                >
                                  {grantingByPlanId === order.id ? <Loader2 className="w-3 h-3 animate-spin" /> : null}
                                  立即發課
                                </button>
                                {grantMsg && grantMsg.id === order.id && (
                                  <span className={`text-[11px] ${grantMsg.ok ? "text-green-600" : "text-red-600"}`}>
                                    {grantMsg.text}
                                  </span>
                                )}
                              </div>
                              <div className="text-[10px] text-muted-foreground">
                                {order.planCode
                                  ? <>目前訂單記載方案：<span className="font-mono">{order.planCode}</span>。重新發課可校正記錄或補上方案。</>
                                  : <>此訂單尚未綁定方案，選擇後會同步寫入 planCode 以利損益報表追蹤。</>}
                              </div>
                            </div>
                          );

                          if (!d || d.loading) {
                            return (
                              <div className="flex flex-col gap-2">
                                {planPicker}
                                <div className="text-xs text-muted-foreground flex items-center gap-2"><Loader2 className="w-3 h-3 animate-spin" />讀取發課明細...</div>
                              </div>
                            );
                          }
                          if (d.error) {
                            return (
                              <div className="flex flex-col gap-2">
                                {planPicker}
                                <div className="text-xs text-red-600">讀取失敗：{d.error}</div>
                              </div>
                            );
                          }
                          return (
                            <div className="flex flex-col gap-2 text-xs">
                              {planPicker}
                              {!d.enrollments.length && !d.events.length && (
                                <div className="text-xs text-muted-foreground">此訂單尚無發課紀錄</div>
                              )}
                              {d.enrollments.length > 0 && (
                                <div>
                                  <div className="font-semibold text-foreground mb-1">目前生效課程</div>
                                  <ul className="flex flex-wrap gap-2">
                                    {d.enrollments.map((e) => (
                                      <li key={e.id} className="inline-flex items-center gap-1.5 px-2 py-1 rounded bg-green-50 text-green-800 border border-green-200">
                                        <span className="font-medium">{e.courseTitle ?? e.courseSlug ?? `#${e.id}`}</span>
                                        {e.tier && <span className="text-[10px] px-1 py-0.5 bg-green-100 rounded">{e.tier}</span>}
                                        {e.grantSource && <span className="text-[10px] px-1 py-0.5 bg-white rounded border border-green-200">{e.grantSource}</span>}
                                      </li>
                                    ))}
                                  </ul>
                                </div>
                              )}
                              {d.events.length > 0 && (
                                <div>
                                  <div className="font-semibold text-foreground mb-1">發課歷程</div>
                                  <ul className="flex flex-col gap-1">
                                    {d.events.map((ev) => (
                                      <li key={ev.id} className="flex items-center gap-2 text-muted-foreground">
                                        <span className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${ev.eventType === "grant" ? "bg-blue-100 text-blue-700" : "bg-amber-100 text-amber-700"}`}>
                                          {ev.eventType === "grant" ? "發課" : "收回"}
                                        </span>
                                        <span className="text-foreground">{ev.courseSlug ?? "—"}</span>
                                        {ev.grantSource && <span className="text-[10px] px-1 py-0.5 bg-slate-100 rounded">{ev.grantSource}</span>}
                                        <span className="tabular-nums">{new Date(ev.createdAt).toLocaleString("zh-TW")}</span>
                                        {ev.actor && <span>by {ev.actor.name}</span>}
                                        {ev.grantReason && <span className="italic truncate max-w-[280px]" title={ev.grantReason}>{ev.grantReason}</span>}
                                      </li>
                                    ))}
                                  </ul>
                                </div>
                              )}
                            </div>
                          );
                        })()}
                      </td>
                    </tr>
                  )}
                </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {editOrder && (
        <EditOrderModal
          order={editOrder}
          onClose={() => setEditOrder(null)}
          onSaved={() => {
            fetchOrders();
            setSelectedIds(new Set());
          }}
        />
      )}

      {batchOpen && (
        <BatchModal
          selectedIds={Array.from(selectedIds)}
          onClose={() => setBatchOpen(false)}
          onDone={() => {
            fetchOrders();
            setSelectedIds(new Set());
          }}
        />
      )}

      {dupOpen && (
        <DuplicatesModal
          isAdmin={user?.role === "admin"}
          onClose={() => setDupOpen(false)}
          onCleaned={() => {
            fetchOrders();
            setSelectedIds(new Set());
          }}
        />
      )}

      {manualOrderOpen && (
        <ManualOrderModal
          onClose={() => setManualOrderOpen(false)}
          onCreated={() => {
            fetchOrders();
          }}
        />
      )}

      {invoiceOrder && (
        <HkInvoice
          order={invoiceOrder}
          onClose={() => setInvoiceOrder(null)}
          onSent={(sentAt) => {
            setOrders((prev) =>
              prev.map((o) =>
                o.id === invoiceOrder.id && o.source === invoiceOrder.source
                  ? { ...o, invoiceSentAt: sentAt }
                  : o
              )
            );
            setInvoiceOrder((prev) => prev ? { ...prev, invoiceSentAt: sentAt } : prev);
          }}
        />
      )}

      {ecpayInvoiceOrder && canIssueInvoice(ecpayInvoiceOrder) && (
        <EcpayInvoiceModal
          order={ecpayInvoiceOrder}
          onClose={() => setEcpayInvoiceOrder(null)}
          onIssued={(invoiceNo, invoiceDate) => {
            setOrders((prev) =>
              prev.map((o) =>
                o.id === ecpayInvoiceOrder.id && o.source === ecpayInvoiceOrder.source
                  ? { ...o, ecpayInvoiceNo: invoiceNo, ecpayInvoiceDate: invoiceDate, ecpayInvoicedAt: new Date().toISOString() }
                  : o
              )
            );
            setEcpayInvoiceOrder(null);
          }}
        />
      )}
    </div>
  );
}
