import React from "react";
import { UserTimedRights } from "../../components/admin/user-timed-rights";
import { UserVouchers } from "../../components/admin/user-vouchers";
import { useGetMe } from "@workspace/api-client-react";
import { Loader2, Search, Users, Filter, AlertCircle, UserPlus, X, Check, Coins, ShieldCheck, ShieldOff, CheckSquare, Square, MinusSquare, KeyRound, Link2, UserCog, FileSpreadsheet, Globe, Trash2, Pencil, Sparkles, BookOpen, Lock, Activity, ClipboardList, FileText, ChevronRight } from "lucide-react";

const LIFECYCLE_STAGES = ["prospect", "paid", "active", "completed", "refunded", "blacklist"] as const;
type LifecycleStage = typeof LIFECYCLE_STAGES[number];

const LIFECYCLE_LABELS: Record<LifecycleStage, string> = {
  prospect: "潛在學員",
  paid: "已付款",
  active: "學習中",
  completed: "已結業",
  refunded: "已退款",
  blacklist: "黑名單",
};

const LIFECYCLE_COLORS: Record<LifecycleStage, string> = {
  prospect: "bg-slate-100 text-slate-700 border-slate-200",
  paid: "bg-amber-100 text-amber-700 border-amber-200",
  active: "bg-emerald-100 text-emerald-700 border-emerald-200",
  completed: "bg-blue-100 text-blue-700 border-blue-200",
  refunded: "bg-rose-100 text-rose-700 border-rose-200",
  blacklist: "bg-zinc-200 text-zinc-700 border-zinc-300",
};

type TrackedCourseSlug = string;
type CourseOption = {id:number;slug:string;title:string};

const COURSE_DISPLAY: Record<TrackedCourseSlug, { short: string; chip: string; chipOff: string }> = {
  vibecoding: {
    short: "AI 創業家",
    chip: "bg-violet-100 text-violet-700 border-violet-300",
    chipOff: "bg-white text-violet-700 border-violet-200 hover:bg-violet-50",
  },
  "ai-video": {
    short: "AI 影音",
    chip: "bg-orange-100 text-orange-700 border-orange-300",
    chipOff: "bg-white text-orange-700 border-orange-200 hover:bg-orange-50",
  },
};
function courseDisplay(course: {slug:string;title:string}) {
  return COURSE_DISPLAY[course.slug] ?? {
    short:course.title,chip:"bg-violet-100 text-violet-700 border-violet-300",
    chipOff:"bg-white text-violet-700 border-violet-200 hover:bg-violet-50",
  };
}

const COUNTRY_OPTIONS = [
  { value: "", label: "未設定", flag: "" },
  { value: "台灣", label: "台灣", flag: "🇹🇼" },
  { value: "香港", label: "香港", flag: "🇭🇰" },
  { value: "澳門", label: "澳門", flag: "🇲🇴" },
  { value: "中國大陸", label: "中國大陸", flag: "🇨🇳" },
  { value: "新加坡", label: "新加坡", flag: "🇸🇬" },
  { value: "馬來西亞", label: "馬來西亞", flag: "🇲🇾" },
  { value: "日本", label: "日本", flag: "🇯🇵" },
  { value: "韓國", label: "韓國", flag: "🇰🇷" },
  { value: "美國/加拿大", label: "美國/加拿大", flag: "🇺🇸" },
  { value: "英國", label: "英國", flag: "🇬🇧" },
  { value: "澳洲", label: "澳洲", flag: "🇦🇺" },
  { value: "紐西蘭", label: "紐西蘭", flag: "🇳🇿" },
  { value: "泰國", label: "泰國", flag: "🇹🇭" },
  { value: "越南", label: "越南", flag: "🇻🇳" },
  { value: "印尼", label: "印尼", flag: "🇮🇩" },
  { value: "菲律賓", label: "菲律賓", flag: "🇵🇭" },
  { value: "德國", label: "德國", flag: "🇩🇪" },
  { value: "法國", label: "法國", flag: "🇫🇷" },
  { value: "瑞士", label: "瑞士", flag: "🇨🇭" },
  { value: "巴西", label: "巴西", flag: "🇧🇷" },
];

interface UserCourse {
  timedOnly?: boolean;
  courseId: number;
  slug: string;
  title: string;
  totalLessons: number;
  completedLessons: number;
  source: string | null;
  grantSource?: string | null;
  grantReason?: string | null;
  grantedByActorId?: number | null;
  enrolledAt: string | null;
}

const GRANT_SOURCE_LABEL: Record<string, string> = {
  stripe: "Stripe",
  stripe_upsell: "Stripe 加購",
  ecpay: "綠界",
  airwallex: "Airwallex",
  airwallex_upsell: "Airwallex 加購",
  pay4u: "Pay4U",
  admin_manual: "後台手動",
  admin_batch: "後台批次",
  seminar_walkin: "說明會現場",
  import: "資料匯入",
  system_backfill: "系統回填",
};

function labelGrantSource(s: string | null | undefined): string {
  if (!s) return "未知";
  return GRANT_SOURCE_LABEL[s] ?? s;
}

interface User {
  monthlyLiveExpiresAt?: string | null;
  id: number;
  name: string;
  email: string;
  role: string;
  credits: number;
  isActive: boolean;
  phone: string | null;
  country: string | null;
  createdAt: string;
  courseTier?: string | null;
  lifecycleStage?: LifecycleStage | null;
  courses?: UserCourse[];
}

const SOURCE_LABEL: Record<string, string> = {
  admin_role: "管理員",
  admin_manual_grant: "後台手動開通",
  stripe_upsell: "學員加購",
};

function describeSource(source: string | null | undefined): string {
  if (!source) return "未知來源";
  if (source.startsWith("stripe_upsell:")) return "學員加購 $99";
  if (source.startsWith("stripe:")) return "Stripe 購買";
  if (source.startsWith("airwallex:")) return "Airwallex 購買";
  if (source.startsWith("ecpay:")) return "綠界購買";
  return SOURCE_LABEL[source] ?? source;
}

const roleLabels: Record<string, string> = {
  admin: "管理員",
  sub_admin: "子管理員",
  student: "學員",
};

const roleColors: Record<string, string> = {
  admin: "bg-purple-100 text-purple-700",
  sub_admin: "bg-indigo-100 text-indigo-700",
  student: "bg-blue-100 text-blue-700",
};

function AddUserModal({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: () => void;
}) {
  const [name, setName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [sendEmail, setSendEmail] = React.useState(true);
  const [purchaseAmount, setPurchaseAmount] = React.useState("");
  const [referralCode, setReferralCode] = React.useState("");
  const [paymentChannel, setPaymentChannel] = React.useState("");
  const [invoiceRequired, setInvoiceRequired] = React.useState(false);
  const [planCode, setPlanCode] = React.useState("");
  const [planOptions, setPlanOptions] = React.useState<Array<{ code: string; title: string; campaignTitle: string | null }>>([]);
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [success, setSuccess] = React.useState(false);

  React.useEffect(() => {
    if (!open) return;
    let alive = true;
    fetch(`/api/admin/products/plans-list`, { credentials: "include" })
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => { if (alive && Array.isArray(data)) setPlanOptions(data); })
      .catch(() => {});
    return () => { alive = false; };
  }, [open]);

  const channelOptions = [
    { value: "", label: "未指定" },
    { value: "stripe", label: "Stripe（6%）" },
    { value: "airwallex", label: "Airwallex（10NTD＋3.6%）" },
    { value: "zhongzu", label: "中租分期（2.6%）" },
    { value: "credit_installment", label: "信用卡分期（2.5%＋1NTD）" },
    { value: "wechat", label: "微信支付（0%）" },
    { value: "alipay", label: "支付寶（0%）" },
    { value: "bank_transfer", label: "銀行轉帳（0%）" },
  ];

  const calcSettlement = React.useMemo(() => {
    const amt = purchaseAmount ? parseFloat(purchaseAmount) : 0;
    if (amt <= 0) return null;
    let fee = 0;
    let feeLabel = "";
    switch (paymentChannel) {
      case "stripe": fee = Math.round(amt * 0.06 * 100) / 100; feeLabel = `${fee} (6%)`; break;
      case "airwallex": case "lwallet": fee = Math.round((10 + amt * 0.036) * 100) / 100; feeLabel = `${fee} (10+3.6%)`; break;
      case "zhongzu": fee = Math.round(amt * 0.026 * 100) / 100; feeLabel = `${fee} (2.6%)`; break;
      case "credit_installment": fee = Math.round((amt * 0.025 + 1) * 100) / 100; feeLabel = `${fee} (2.5%+1)`; break;
      case "wechat": case "alipay": case "bank_transfer": fee = 0; feeLabel = "0"; break;
      default: fee = 0; feeLabel = "0";
    }
    const tax = invoiceRequired ? Math.round(amt * 0.05 * 100) / 100 : 0;
    const net = Math.round((amt - fee - tax) * 100) / 100;
    return { fee, feeLabel, tax, net };
  }, [purchaseAmount, paymentChannel, invoiceRequired]);

  React.useEffect(() => {
    if (open) {
      setName("");
      setEmail("");
      setPhone("");
      setSendEmail(true);
      setPurchaseAmount("");
      setReferralCode("");
      setPaymentChannel("");
      setInvoiceRequired(false);
      setPlanCode("");
      setError(null);
      setSuccess(false);
    }
  }, [open]);

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (purchaseAmount && parseFloat(purchaseAmount) > 0 && !paymentChannel) {
      setError("有收款的訂單請選擇付款通路");
      return;
    }
    setSubmitting(true);

    try {
      const res = await fetch(`/api/admin/users`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          phone: phone.trim() || undefined,
          sendEmail,
          purchaseAmount: purchaseAmount ? parseFloat(purchaseAmount) : undefined,
          referralCode: referralCode.trim() || undefined,
          paymentChannel: paymentChannel || undefined,
          invoiceRequired,
          planCode: planCode || undefined,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.message || "建立失敗");
        return;
      }

      setSuccess(true);
      setTimeout(() => {
        onCreated();
        onClose();
      }, 1500);
    } catch {
      setError("網路錯誤，請稍後再試");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-white rounded-2xl shadow-xl w-full max-w-md max-h-[90vh] overflow-y-auto p-6 space-y-5 animate-in fade-in zoom-in-95 duration-200">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-foreground">新增學員</h2>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-muted transition-colors"
          >
            <X className="w-5 h-5 text-muted-foreground" />
          </button>
        </div>

        {success ? (
          <div className="flex flex-col items-center py-8 space-y-3">
            <div className="w-14 h-14 rounded-full bg-green-100 flex items-center justify-center">
              <Check className="w-7 h-7 text-green-600" />
            </div>
            <p className="text-foreground font-medium">學員建立成功！</p>
            {sendEmail && (
              <p className="text-sm text-muted-foreground">歡迎信已寄出</p>
            )}
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-foreground mb-1.5">
                姓名 <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="輸入學員姓名"
                required
                className="w-full px-4 py-2.5 rounded-xl border border-border bg-white text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-foreground mb-1.5">
                Email <span className="text-red-500">*</span>
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="輸入學員 Email"
                required
                className="w-full px-4 py-2.5 rounded-xl border border-border bg-white text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-foreground mb-1.5">
                手機號碼
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="含國碼，例如 +886912345678"
                className="w-full px-4 py-2.5 rounded-xl border border-border bg-white text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-foreground mb-1.5">
                購買的課程方案
              </label>
              <select
                value={planCode}
                onChange={(e) => setPlanCode(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-border bg-white text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
              >
                <option value="">未指定（不歸屬特定課程）</option>
                {planOptions.map((p) => (
                  <option key={p.code} value={p.code}>
                    {p.campaignTitle ? `${p.campaignTitle} · ` : ""}{p.title}
                  </option>
                ))}
              </select>
              <p className="text-xs text-muted-foreground mt-1">用於按課程營收與損益統計；產品名稱會自動帶入方案標題</p>
            </div>

            <div>
              <label className="block text-sm font-medium text-foreground mb-1.5">
                購買金額 (NT$)
              </label>
              <input
                type="number"
                min="0"
                step="1"
                value={purchaseAmount}
                onChange={(e) => setPurchaseAmount(e.target.value)}
                placeholder="例：5980（留空則記錄為 0）"
                className="w-full px-4 py-2.5 rounded-xl border border-border bg-white text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
              />
              <p className="text-xs text-muted-foreground mt-1">實際收到的金額，用於訂單記錄和推薦佣金計算</p>
            </div>

            <div>
              <label className="block text-sm font-medium text-foreground mb-1.5">
                付款通路
              </label>
              <select
                value={paymentChannel}
                onChange={(e) => setPaymentChannel(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-border bg-white text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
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
              <span className="text-sm text-foreground">
                需要開發票（扣除 5% 營業稅）
              </span>
            </label>

            {calcSettlement && (
              <div className="bg-gray-50 rounded-xl p-3 space-y-1.5 text-sm border border-border">
                <div className="font-medium text-foreground mb-2">結算預覽</div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">收款金額</span>
                  <span className="text-foreground font-medium">NT$ {parseFloat(purchaseAmount).toLocaleString()}</span>
                </div>
                {paymentChannel && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">通路手續費</span>
                    <span className="text-red-600">-NT$ {calcSettlement.feeLabel}</span>
                  </div>
                )}
                {invoiceRequired && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">營業稅 5%</span>
                    <span className="text-red-600">-NT$ {calcSettlement.tax.toLocaleString()}</span>
                  </div>
                )}
                <div className="border-t border-border pt-1.5 flex justify-between font-bold">
                  <span className="text-foreground">實際淨收入</span>
                  <span className="text-green-700">NT$ {calcSettlement.net.toLocaleString()}</span>
                </div>
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-foreground mb-1.5">
                推薦碼
              </label>
              <input
                type="text"
                value={referralCode}
                onChange={(e) => setReferralCode(e.target.value)}
                placeholder="選填，推薦人的推薦碼"
                className="w-full px-4 py-2.5 rounded-xl border border-border bg-white text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
              />
              <p className="text-xs text-muted-foreground mt-1">填入後推薦人將獲得積分獎勵，若有購買金額則另計 10% 佣金</p>
            </div>

            <label className="flex items-center gap-2.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={sendEmail}
                onChange={(e) => setSendEmail(e.target.checked)}
                className="w-4 h-4 rounded border-border text-primary focus:ring-primary/20"
              />
              <span className="text-sm text-foreground">
                建立後發送購買成功歡迎信（含登入密碼）
              </span>
            </label>

            {error && (
              <div className="text-sm text-red-600 bg-red-50 px-4 py-2.5 rounded-xl">
                {error}
              </div>
            )}

            <div className="flex gap-3 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 px-4 py-2.5 rounded-xl border border-border text-sm font-medium text-muted-foreground hover:bg-muted/50 transition-colors"
              >
                取消
              </button>
              <button
                type="submit"
                disabled={submitting || !name.trim() || !email.trim()}
                className="flex-1 px-4 py-2.5 rounded-xl bg-primary text-white text-sm font-medium hover:bg-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    建立中...
                  </>
                ) : (
                  "確認新增"
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

function CreditAdjustModal({
  open,
  onClose,
  onUpdated,
  user,
}: {
  open: boolean;
  onClose: () => void;
  onUpdated: () => void;
  user: User | null;
}) {
  const [amount, setAmount] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState("");
  const [success, setSuccess] = React.useState(false);

  React.useEffect(() => {
    if (open) {
      setAmount("");
      setDescription("");
      setError("");
      setSuccess(false);
    }
  }, [open]);

  if (!open || !user) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = parseFloat(amount);
    if (isNaN(num) || num === 0) {
      setError("請輸入有效的數量（正數增加，負數扣除）");
      return;
    }
    if (!description.trim()) {
      setError("請輸入調整原因");
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch(`/api/admin/users/${user.id}/credits`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ amount: num, description: description.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "調整失敗");
      setSuccess(true);
      onUpdated();
      setTimeout(() => onClose(), 1200);
    } catch (err) {
      setError(err instanceof Error ? err.message : "調整積分失敗");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6 space-y-5">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-bold text-foreground">調整積分</h3>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-3 rounded-xl bg-muted/50 border border-border">
          <p className="text-sm text-muted-foreground">
            學員：<span className="font-medium text-foreground">{user.name}</span>
          </p>
          <p className="text-sm text-muted-foreground mt-1">
            目前積分：<span className="font-bold text-amber-700">{user.credits}</span>
          </p>
        </div>

        {success ? (
          <div className="flex flex-col items-center py-6 gap-3">
            <div className="w-12 h-12 rounded-full bg-green-100 flex items-center justify-center">
              <Check className="w-6 h-6 text-green-600" />
            </div>
            <p className="text-green-700 font-medium">積分已更新</p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-foreground mb-1.5">調整數量</label>
              <input
                type="number"
                step="any"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="正數增加，負數扣除"
                className="w-full px-4 py-2.5 rounded-xl border border-border bg-background text-foreground placeholder:text-muted-foreground/50 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary/50 transition-all"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-foreground mb-1.5">調整原因</label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="例：獎勵積分、手動扣除"
                className="w-full px-4 py-2.5 rounded-xl border border-border bg-background text-foreground placeholder:text-muted-foreground/50 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary/50 transition-all"
              />
            </div>

            {error && (
              <div className="text-sm text-red-600 bg-red-50 px-4 py-2.5 rounded-xl">{error}</div>
            )}

            <div className="flex gap-3 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 px-4 py-2.5 rounded-xl border border-border text-sm font-medium text-muted-foreground hover:bg-muted/50 transition-colors"
              >
                取消
              </button>
              <button
                type="submit"
                disabled={submitting || !amount || !description.trim()}
                className="flex-1 px-4 py-2.5 rounded-xl bg-primary text-white text-sm font-medium hover:bg-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    處理中...
                  </>
                ) : (
                  "確認調整"
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

function SetPasswordModal({
  open,
  onClose,
  user,
}: {
  open: boolean;
  onClose: () => void;
  user: User | null;
}) {
  const [password, setPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState("");
  const [success, setSuccess] = React.useState(false);

  React.useEffect(() => {
    if (open) {
      setPassword("");
      setConfirmPassword("");
      setShowPassword(false);
      setError("");
      setSuccess(false);
    }
  }, [open]);

  if (!open || !user) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 6) {
      setError("密碼至少需要 6 個字元");
      return;
    }
    if (password !== confirmPassword) {
      setError("兩次輸入的密碼不一致");
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch(`/api/admin/users/${user.id}/password`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ newPassword: password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "更新失敗");
      setSuccess(true);
      setTimeout(() => onClose(), 1500);
    } catch (err) {
      setError(err instanceof Error ? err.message : "更新密碼失敗");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6 space-y-5">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-bold text-foreground">直接設定密碼</h3>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-3 rounded-xl bg-muted/50 border border-border">
          <p className="text-sm text-muted-foreground">
            學員：<span className="font-medium text-foreground">{user.name}</span>
          </p>
          <p className="text-sm text-muted-foreground mt-1">
            Email：<span className="font-medium text-foreground">{user.email}</span>
          </p>
        </div>

        {success ? (
          <div className="flex flex-col items-center py-6 gap-3">
            <div className="w-12 h-12 rounded-full bg-green-100 flex items-center justify-center">
              <Check className="w-6 h-6 text-green-600" />
            </div>
            <p className="text-green-700 font-medium">密碼已更新</p>
            <p className="text-xs text-muted-foreground">請告知學員新的登入密碼</p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
              提醒：此操作會立即覆蓋學員密碼，請務必親自把新密碼告知學員。
            </div>
            <div>
              <label className="block text-sm font-medium text-foreground mb-1.5">新密碼</label>
              <input
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="至少 6 個字元"
                autoComplete="new-password"
                className="w-full px-4 py-2.5 rounded-xl border border-border bg-background text-foreground placeholder:text-muted-foreground/50 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary/50 transition-all"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-foreground mb-1.5">確認新密碼</label>
              <input
                type={showPassword ? "text" : "password"}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="再次輸入新密碼"
                autoComplete="new-password"
                className="w-full px-4 py-2.5 rounded-xl border border-border bg-background text-foreground placeholder:text-muted-foreground/50 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary/50 transition-all"
              />
            </div>
            <label className="flex items-center gap-2 text-sm text-muted-foreground cursor-pointer select-none">
              <input
                type="checkbox"
                checked={showPassword}
                onChange={(e) => setShowPassword(e.target.checked)}
                className="rounded border-border"
              />
              顯示密碼
            </label>

            {error && (
              <div className="text-sm text-red-600 bg-red-50 px-4 py-2.5 rounded-xl">{error}</div>
            )}

            <div className="flex gap-3 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 px-4 py-2.5 rounded-xl border border-border text-sm font-medium text-muted-foreground hover:bg-muted/50 transition-colors"
              >
                取消
              </button>
              <button
                type="submit"
                disabled={submitting || !password || !confirmPassword}
                className="flex-1 px-4 py-2.5 rounded-xl bg-primary text-white text-sm font-medium hover:bg-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    處理中...
                  </>
                ) : (
                  "確認更新"
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

function BindReferralModal({
  open,
  onClose,
  onUpdated,
  user,
}: {
  open: boolean;
  onClose: () => void;
  onUpdated: () => void;
  user: User | null;
}) {
  const [code, setCode] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState("");
  const [success, setSuccess] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (open) {
      setCode("");
      setError("");
      setSuccess(null);
    }
  }, [open]);

  if (!open || !user) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) {
      setError("請輸入推薦碼");
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch(`/api/admin/users/${user.id}/bind-referral`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ referralCode: code.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "綁定失敗");
      setSuccess(data.message);
      onUpdated();
      setTimeout(() => onClose(), 1500);
    } catch (err) {
      setError(err instanceof Error ? err.message : "綁定推薦碼失敗");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6 space-y-5">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-bold text-foreground">綁定推薦碼</h3>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-3 rounded-xl bg-muted/50 border border-border">
          <p className="text-sm text-muted-foreground">
            學員：<span className="font-medium text-foreground">{user.name}</span>
          </p>
          <p className="text-sm text-muted-foreground mt-1">{user.email}</p>
        </div>

        {success ? (
          <div className="flex flex-col items-center py-6 gap-3">
            <div className="w-12 h-12 rounded-full bg-green-100 flex items-center justify-center">
              <Check className="w-6 h-6 text-green-600" />
            </div>
            <p className="text-green-700 font-medium text-center">{success}</p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-foreground mb-1.5">推薦碼</label>
              <input
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="輸入推薦人的推薦碼"
                className="w-full px-4 py-2.5 rounded-xl border border-border bg-background text-foreground placeholder:text-muted-foreground/50 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary/50 transition-all uppercase"
              />
              <p className="text-xs text-muted-foreground mt-1.5">
                綁定後推薦人將獲得積分獎勵，若此用戶有購買記錄則另計 10% 佣金
              </p>
            </div>

            {error && (
              <div className="text-sm text-red-600 bg-red-50 px-4 py-2.5 rounded-xl">{error}</div>
            )}

            <div className="flex gap-3 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 px-4 py-2.5 rounded-xl border border-border text-sm font-medium text-muted-foreground hover:bg-muted/50 transition-colors"
              >
                取消
              </button>
              <button
                type="submit"
                disabled={submitting || !code.trim()}
                className="flex-1 px-4 py-2.5 rounded-xl bg-primary text-white text-sm font-medium hover:bg-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    處理中...
                  </>
                ) : (
                  "確認綁定"
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

import { ListPagination } from "../../components/admin/list-pagination";

export default function AdminUsers() {
  const { data: currentUser, isLoading: authLoading } = useGetMe();
  const [users, setUsers] = React.useState<User[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [search, setSearch] = React.useState("");
  const [page,setPage]=React.useState(1);
  const [total,setTotal]=React.useState(0);
  const requestId=React.useRef(0);
  const [roleFilter, setRoleFilter] = React.useState("all");
  const [statusFilter, setStatusFilter] = React.useState<"all" | "active" | "inactive">("all");
  const [lifecycleFilter, setLifecycleFilter] = React.useState<"all" | LifecycleStage>("all");
  const [detailUserId, setDetailUserId] = React.useState<number | null>(null);
  const [courseTogglePending, setCourseTogglePending] = React.useState<string | null>(null);
  const [lifecycleSavingId, setLifecycleSavingId] = React.useState<number | null>(null);
  const [showAddModal, setShowAddModal] = React.useState(false);
  const [creditUser, setCreditUser] = React.useState<User | null>(null);
  const [referralUser, setReferralUser] = React.useState<User | null>(null);
  const [passwordUser, setPasswordUser] = React.useState<User | null>(null);
  const [togglingId, setTogglingId] = React.useState<number | null>(null);
  const [countryEditId, setCountryEditId] = React.useState<number | null>(null);
  const [savingCountry, setSavingCountry] = React.useState<number | null>(null);
  const [tierEditId, setTierEditId] = React.useState<number | null>(null);
  const [savingTier, setSavingTier] = React.useState<number | null>(null);
  const [bulkGranting, setBulkGranting] = React.useState(false);
  const [selectedIds, setSelectedIds] = React.useState<Set<number>>(new Set());
  const [batchLoading, setBatchLoading] = React.useState(false);
  const [coursesList, setCoursesList] = React.useState<{ id: number; slug: string; title: string }[]>([]);
  const [grantCoursesModalOpen, setGrantCoursesModalOpen] = React.useState<false | "grant" | "revoke">(false);
  const [resetLinkSendingId, setResetLinkSendingId] = React.useState<number | null>(null);
  const [syncing, setSyncing] = React.useState(false);
  const [syncResult, setSyncResult] = React.useState<{ type: "success" | "error"; message: string } | null>(null);
  const [deletingId, setDeletingId] = React.useState<number | null>(null);
  const [emailEditId, setEmailEditId] = React.useState<number | null>(null);
  const [emailEditValue, setEmailEditValue] = React.useState("");
  const [savingEmail, setSavingEmail] = React.useState(false);
  const [nameEditId, setNameEditId] = React.useState<number | null>(null);
  const [nameEditValue, setNameEditValue] = React.useState("");
  const [savingName, setSavingName] = React.useState(false);

  const isAdmin = currentUser?.role === "admin";
  const isSubAdmin = currentUser?.role === "sub_admin";
  const hasAccess = isAdmin || isSubAdmin;

  const handleSaveEmail = async (userId: number) => {
    const trimmed = emailEditValue.trim();
    if (!trimmed) return;
    setSavingEmail(true);
    try {
      const res = await fetch(`/api/admin/users/${userId}/email`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ email: trimmed }),
      });
      const data = await res.json();
      if (res.ok) {
        setUsers((prev) => prev.map((u) => u.id === userId ? { ...u, email: data.email } : u));
        setEmailEditId(null);
      } else {
        alert(data.message || "更新失敗");
      }
    } catch {
      alert("更新 Email 時發生錯誤");
    } finally {
      setSavingEmail(false);
    }
  };

  const handleSaveName = async (userId: number) => {
    const trimmed = nameEditValue.trim();
    if (!trimmed) return;
    setSavingName(true);
    try {
      const res = await fetch(`/api/admin/users/${userId}/name`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ name: trimmed }),
      });
      const data = await res.json();
      if (res.ok) {
        setUsers((prev) => prev.map((u) => u.id === userId ? { ...u, name: data.name } : u));
        setNameEditId(null);
      } else {
        alert(data.message || "更新失敗");
      }
    } catch {
      alert("更新姓名時發生錯誤");
    } finally {
      setSavingName(false);
    }
  };

  const toggleRole = async (user: User) => {
    if (!isAdmin || user.role === "admin") return;
    const newRole = user.role === "sub_admin" ? "student" : "sub_admin";
    const label = newRole === "sub_admin" ? "子管理員" : "學員";
    if (!confirm(`確定要將「${user.name}」的角色變更為「${label}」嗎？`)) return;
    try {
      const res = await fetch(`/api/admin/users/${user.id}/role`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ role: newRole }),
      });
      if (!res.ok) {
        const data = await res.json();
        alert(data.message || "操作失敗");
        return;
      }
      fetchUsers();
    } catch {
      alert("網路錯誤");
    }
  };

  const toggleActive = async (user: User) => {
    if (user.role === "admin") return;
    const action = user.isActive ? "停用" : "啟用";
    if (!confirm(`確定要${action}「${user.name}」的帳號嗎？${user.isActive ? "\n停用後該學員將無法登入系統。" : ""}`)) return;
    setTogglingId(user.id);
    try {
      const res = await fetch(`/api/admin/users/${user.id}/active`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ isActive: !user.isActive }),
      });
      if (!res.ok) {
        const data = await res.json();
        alert(data.message || "操作失敗");
        return;
      }
      fetchUsers();
    } catch {
      alert("網路錯誤");
    } finally {
      setTogglingId(null);
    }
  };

  const bulkGrantFullTier = async () => {
    if (!isAdmin) return;
    if (!confirm("確定要將所有「未開通」的學員一次設為 Full（完整版）嗎？\n\n此操作會立即生效，所有現有學員都能觀看完整課程。")) return;
    setBulkGranting(true);
    try {
      const res = await fetch(`/api/admin/users/bulk-grant-full-tier`, {
        method: "POST",
        credentials: "include",
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        alert(data.message || "已完成");
        fetchUsers();
      } else {
        alert(data.message || "操作失敗");
      }
    } catch {
      alert("網路錯誤");
    } finally {
      setBulkGranting(false);
    }
  };

  const updateCourseTier = async (userId: number, courseTier: string) => {
    setSavingTier(userId);
    try {
      const res = await fetch(`/api/admin/users/${userId}/course-tier`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ courseTier }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setUsers((prev) =>
          prev.map((u) => (u.id === userId ? { ...u, courseTier } : u))
        );
        setTierEditId(null);
      } else {
        alert(data.message || "更新失敗");
      }
    } catch {
      alert("網路錯誤");
    } finally {
      setSavingTier(null);
    }
  };

  const updateCountry = async (userId: number, country: string) => {
    setSavingCountry(userId);
    try {
      const res = await fetch(`/api/admin/users/${userId}/country`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ country: country || null }),
      });
      if (res.ok) {
        setUsers((prev) =>
          prev.map((u) => (u.id === userId ? { ...u, country: country || null } : u))
        );
        setCountryEditId(null);
      }
    } catch {
      alert("更新失敗");
    } finally {
      setSavingCountry(null);
    }
  };

  const deleteUser = async (user: User) => {
    if (!isAdmin) return;
    if (user.role === "admin") return;
    if (!confirm(`確定要刪除用戶「${user.name}」（${user.email}）嗎？\n\n此操作無法復原，該用戶的所有資料（訂單、購買記錄、積分等）都會被永久刪除。`)) return;
    setDeletingId(user.id);
    try {
      const res = await fetch(`/api/admin/users/${user.id}`, {
        method: "DELETE",
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "刪除失敗");
      setUsers((prev) => prev.filter((u) => u.id !== user.id));
      setSelectedIds((prev) => {
        const next = new Set(prev);
        next.delete(user.id);
        return next;
      });
    } catch (err) {
      alert(err instanceof Error ? err.message : "刪除用戶失敗");
    } finally {
      setDeletingId(null);
    }
  };

  const fetchUsers = React.useCallback(async () => {
    const request=++requestId.current;
    try {
      setLoading(true);
      setError(null);
      const params=new URLSearchParams({page:String(page),search,role:roleFilter,status:statusFilter,lifecycle:lifecycleFilter});
      const res = await fetch(`/api/admin/users?${params}`, { credentials: "include" });
      if (!res.ok) {
        throw new Error(`伺服器回應錯誤 (${res.status})`);
      }
      const data = await res.json();
      if(request!==requestId.current)return;
      setTotal(Number(res.headers.get("X-Total-Count")??0));
      setPage(Number(res.headers.get("X-Page")??page));
      setUsers(data);
    } catch (err) {
      if(request!==requestId.current)return;
      console.error(err);
      setError(err instanceof Error ? err.message : "載入用戶資料失敗");
    } finally {
      if(request===requestId.current)setLoading(false);
    }
  }, [page,search,roleFilter,statusFilter,lifecycleFilter]);

  React.useEffect(()=>{setPage(1);setSelectedIds(new Set());},[search,roleFilter,statusFilter,lifecycleFilter]);
  React.useEffect(()=>{setSelectedIds(new Set());},[page]);

  React.useEffect(() => {
    if (authLoading || !hasAccess) return;
    const timer=setTimeout(()=>void fetchUsers(),250);
    return ()=>{clearTimeout(timer);requestId.current++;};
  }, [authLoading, hasAccess, fetchUsers]);

  React.useEffect(() => {
    if (authLoading || !hasAccess) return;
    fetch("/api/admin/courses", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => setCoursesList(Array.isArray(data) ? data : []))
      .catch(() => setCoursesList([]));
  }, [authLoading, hasAccess]);

  const batchGrantCourses = async (courseSlugs: string[], mode: "grant" | "revoke") => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0 || courseSlugs.length === 0) return;
    const verb = mode === "grant" ? "開通" : "取消";
    const titles = coursesList.filter((c) => courseSlugs.includes(c.slug)).map((c) => c.title).join("、");
    if (!confirm(`確定要為 ${ids.length} 位學員${verb}「${titles}」嗎？`)) return;

    setBatchLoading(true);
    try {
      const res = await fetch(`/api/admin/users/batch-grant-courses`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ userIds: ids, courseSlugs, mode }),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.message || "批量操作失敗");
        return;
      }
      alert(data.message || "已完成");
      setSelectedIds(new Set());
      setGrantCoursesModalOpen(false);
      fetchUsers();
    } catch {
      alert("網路錯誤");
    } finally {
      setBatchLoading(false);
    }
  };

  const filteredUsers = users; // All filtering happens before SQL pagination.

  // Optimistic single-course toggle (uses the new /admin/users/:id/courses/:slug endpoints).
  const toggleCourseAccess = React.useCallback(
    async (userId: number, slug: TrackedCourseSlug, currentlyEnrolled: boolean) => {
      if (!window.confirm(currentlyEnrolled
        ? "確認收回這門課的一般課程權限？其他獨立期間權益仍保留。"
        : "確認手動開通這門課的一般完整版權限？此操作不設定一年期限，也不會發選課券。")) return;
      const key = `${userId}:${slug}`;
      setCourseTogglePending(key);
      // Snapshot for rollback if the server call fails (so UI stays consistent
      // even if the follow-up fetchUsers also fails).
      let previousCourses: UserCourse[] | undefined;
      setUsers((prev) =>
        prev.map((u) => {
          if (u.id !== userId) return u;
          previousCourses = u.courses ?? [];
          const next = previousCourses.filter((c) => c.slug !== slug);
          if (!currentlyEnrolled) {
            next.push({
              courseId: -1,
              slug,
          title: coursesList.find(c=>c.slug===slug)?.title ?? COURSE_DISPLAY[slug]?.short ?? slug,
              totalLessons: 0,
              completedLessons: 0,
              source: "admin_single_grant",
              enrolledAt: new Date().toISOString(),
            });
          }
          return { ...u, courses: next };
        }),
      );
      const rollback = () => {
        if (previousCourses === undefined) return;
        const snapshot = previousCourses;
        setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, courses: snapshot } : u)));
      };
      try {
        const res = await fetch(`/api/admin/users/${userId}/courses/${slug}`, {
          method: currentlyEnrolled ? "DELETE" : "POST",
          credentials: "include",
        });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          rollback();
          alert(data.message || "操作失敗");
          return;
        }
        // Refresh to get authoritative course metadata (totalLessons, etc.).
        // If the refresh itself fails, the optimistic state still matches the server.
        await fetchUsers();
      } catch {
        rollback();
        alert("網路錯誤");
      } finally {
        setCourseTogglePending(null);
      }
    },
    [fetchUsers,coursesList],
  );

  const updateLifecycle = React.useCallback(
    async (userId: number, lifecycleStage: LifecycleStage) => {
      setLifecycleSavingId(userId);
      try {
        const res = await fetch(`/api/admin/users/${userId}/lifecycle`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ lifecycleStage }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          alert(data.message || "更新失敗");
          return;
        }
        setUsers((prev) =>
          prev.map((u) => (u.id === userId ? { ...u, lifecycleStage } : u)),
        );
      } catch {
        alert("網路錯誤");
      } finally {
        setLifecycleSavingId(null);
      }
    },
    [],
  );

  const selectableUsers = React.useMemo(
    () => filteredUsers.filter((u) => u.role !== "admin"),
    [filteredUsers]
  );

  const toggleSelect = (id: number) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === selectableUsers.length && selectableUsers.length > 0) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(selectableUsers.map((u) => u.id)));
    }
  };

  const allSelected = selectableUsers.length > 0 && selectedIds.size === selectableUsers.length;
  const someSelected = selectedIds.size > 0 && selectedIds.size < selectableUsers.length;

  const batchSetCourseTier = async (courseTier: string) => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    const label = courseTier === "full" ? "Full（完整版）" : courseTier === "starter" ? "Starter（入門版）" : "未開通";
    if (!confirm(`確定要將 ${ids.length} 位學員的課程身分批量設為「${label}」嗎？`)) return;

    setBatchLoading(true);
    try {
      const res = await fetch(`/api/admin/users/batch-course-tier`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ userIds: ids, courseTier }),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.message || "批量操作失敗");
        return;
      }
      alert(data.message || "已完成");
      setSelectedIds(new Set());
      fetchUsers();
    } catch {
      alert("網路錯誤");
    } finally {
      setBatchLoading(false);
    }
  };

  const batchSetActive = async (isActive: boolean) => {
    const action = isActive ? "啟用" : "停用";
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    if (!confirm(`確定要批量${action} ${ids.length} 位學員嗎？${!isActive ? "\n停用後這些學員將無法登入系統。" : ""}`)) return;

    setBatchLoading(true);
    try {
      const res = await fetch(`/api/admin/users/batch-active`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ userIds: ids, isActive }),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.message || "批量操作失敗");
        return;
      }
      setSelectedIds(new Set());
      fetchUsers();
    } catch {
      alert("網路錯誤");
    } finally {
      setBatchLoading(false);
    }
  };

  const syncToGoogleSheets = async () => {
    setSyncing(true);
    setSyncResult(null);
    try {
      const res = await fetch(`/api/admin/sync-google-sheets`, {
        method: "POST",
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) {
        setSyncResult({ type: "error", message: data.message || "同步失敗" });
        return;
      }
      setSyncResult({ type: "success", message: data.message });
    } catch {
      setSyncResult({ type: "error", message: "網路錯誤，無法同步" });
    } finally {
      setSyncing(false);
    }
  };

  const sendResetLink = async (user: User) => {
    if (!confirm(`確定要發送密碼重設連結給「${user.name}」(${user.email}) 嗎？`)) return;
    setResetLinkSendingId(user.id);
    try {
      const res = await fetch(`/api/admin/users/${user.id}/send-reset-link`, {
        method: "POST",
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.message || "發送失敗");
      } else {
        alert(data.message || "已發送重設連結");
      }
    } catch {
      alert("網路錯誤");
    } finally {
      setResetLinkSendingId(null);
    }
  };

  if (authLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 text-primary animate-spin" />
      </div>
    );
  }

  if (!hasAccess) {
    return <div className="text-center py-20 text-muted-foreground">沒有權限</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-display font-bold text-foreground">學員用戶管理</h1>
          <p className="text-muted-foreground mt-1">查看和管理所有註冊學員</p>
        </div>
        <div className="flex items-center gap-2">
          {isAdmin && (
            <button
              onClick={bulkGrantFullTier}
              disabled={bulkGranting}
              title="將所有「未開通」學員一次設為 Full"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500 text-white text-sm font-medium hover:bg-amber-600 transition-colors shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {bulkGranting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span className="hidden sm:inline">處理中...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span className="hidden sm:inline">一鍵全部設為 Full</span>
                </>
              )}
            </button>
          )}
          {isAdmin && (
            <button
              onClick={syncToGoogleSheets}
              disabled={syncing}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-700 transition-colors shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {syncing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span className="hidden sm:inline">同步中...</span>
                </>
              ) : (
                <>
                  <FileSpreadsheet className="w-4 h-4" />
                  <span className="hidden sm:inline">同步到 Google Sheets</span>
                </>
              )}
            </button>
          )}
          <button
            onClick={() => setShowAddModal(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-white text-sm font-medium hover:bg-primary/90 transition-colors shadow-sm"
          >
            <UserPlus className="w-4 h-4" />
            <span className="hidden sm:inline">新增學員</span>
          </button>
        </div>
      </div>

      {syncResult && (
        <div
          className={`flex items-center justify-between p-4 rounded-xl border ${
            syncResult.type === "success"
              ? "bg-green-50 border-green-200 text-green-800"
              : "bg-red-50 border-red-200 text-red-800"
          }`}
        >
          <span className="text-sm font-medium">{syncResult.message}</span>
          <button
            onClick={() => setSyncResult(null)}
            className="ml-4 text-current opacity-60 hover:opacity-100 transition-opacity"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input
            type="text"
            placeholder="搜尋姓名或 Email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-border bg-white text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
          />
        </div>
        <div className="relative">
          <Filter className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="pl-10 pr-8 py-2.5 rounded-xl border border-border bg-white text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all appearance-none cursor-pointer"
          >
            <option value="all">全部角色</option>
            <option value="student">學員</option>
            <option value="sub_admin">子管理員</option>
            <option value="admin">管理員</option>
          </select>
        </div>
        <div className="relative">
          <ShieldCheck className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as "all" | "active" | "inactive")}
            className="pl-10 pr-8 py-2.5 rounded-xl border border-border bg-white text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all appearance-none cursor-pointer"
          >
            <option value="all">全部狀態</option>
            <option value="active">已啟用</option>
            <option value="inactive">未啟用</option>
          </select>
        </div>
        <div className="relative">
          <Activity className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <select
            value={lifecycleFilter}
            onChange={(e) => setLifecycleFilter(e.target.value as "all" | LifecycleStage)}
            className="pl-10 pr-8 py-2.5 rounded-xl border border-border bg-white text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all appearance-none cursor-pointer"
          >
            <option value="all">全部階段</option>
            {LIFECYCLE_STAGES.map((s) => (
              <option key={s} value={s}>{LIFECYCLE_LABELS[s]}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="text-sm text-muted-foreground">
          <ListPagination page={page} total={total} loading={loading} onPage={setPage}/>
          {selectedIds.size > 0 && (
            <span className="ml-2 text-primary font-medium">（已選 {selectedIds.size} 位）</span>
          )}
        </div>

        {selectedIds.size > 0 && (
          <div className="flex items-center gap-2 flex-wrap">
            {batchLoading && <Loader2 className="w-4 h-4 animate-spin text-primary" />}
            <select
              disabled={batchLoading}
              defaultValue=""
              onChange={(e) => {
                const val = e.target.value;
                e.target.value = "";
                if (val) batchSetCourseTier(val);
              }}
              className="px-3 py-1.5 rounded-lg text-xs font-medium text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-200 transition-colors disabled:opacity-50 cursor-pointer"
            >
              <option value="" disabled>批量設定身分…</option>
              <option value="full">設為 Full（完整版）</option>
              <option value="starter">設為 Starter（入門版）</option>
              <option value="none">設為 未開通</option>
            </select>
            <button
              onClick={() => setGrantCoursesModalOpen("grant")}
              disabled={batchLoading || coursesList.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-violet-700 bg-violet-50 hover:bg-violet-100 border border-violet-200 transition-colors disabled:opacity-50"
            >
              <BookOpen className="w-3.5 h-3.5" />
              批量開通課程
            </button>
            <button
              onClick={() => setGrantCoursesModalOpen("revoke")}
              disabled={batchLoading || coursesList.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 transition-colors disabled:opacity-50"
            >
              <Lock className="w-3.5 h-3.5" />
              批量取消課程
            </button>
            <button
              onClick={() => batchSetActive(true)}
              disabled={batchLoading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-green-700 bg-green-50 hover:bg-green-100 border border-green-200 transition-colors disabled:opacity-50"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              批量啟用
            </button>
            <button
              onClick={() => batchSetActive(false)}
              disabled={batchLoading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-red-600 bg-red-50 hover:bg-red-100 border border-red-200 transition-colors disabled:opacity-50"
            >
              <ShieldOff className="w-3.5 h-3.5" />
              批量停用
            </button>
            <button
              onClick={() => setSelectedIds(new Set())}
              disabled={batchLoading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-muted-foreground bg-muted/50 hover:bg-muted border border-border transition-colors disabled:opacity-50"
            >
              <X className="w-3.5 h-3.5" />
              取消選取
            </button>
          </div>
        )}
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-8 h-8 text-primary animate-spin" />
        </div>
      ) : error ? (
        <div className="text-center py-20">
          <AlertCircle className="w-12 h-12 text-destructive/50 mx-auto mb-4" />
          <p className="text-destructive font-medium mb-2">載入失敗</p>
          <p className="text-sm text-muted-foreground">{error}</p>
        </div>
      ) : filteredUsers.length === 0 ? (
        <div className="text-center py-20">
          <Users className="w-12 h-12 text-muted-foreground/30 mx-auto mb-4" />
          <p className="text-muted-foreground">沒有找到符合條件的用戶</p>
        </div>
      ) : (
        <>
          <div className="hidden sm:block overflow-x-auto rounded-xl border border-border">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-muted/50 border-b border-border">
                  <th className="w-10 px-3 py-3">
                    <button onClick={toggleSelectAll} className="text-muted-foreground hover:text-foreground transition-colors">
                      {allSelected ? (
                        <CheckSquare className="w-4.5 h-4.5 text-primary" />
                      ) : someSelected ? (
                        <MinusSquare className="w-4.5 h-4.5 text-primary" />
                      ) : (
                        <Square className="w-4.5 h-4.5" />
                      )}
                    </button>
                  </th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">姓名</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">Email</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">角色</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground" title="僅適用於 AI 創業家課程的身份別">AI 創業家方案</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">課程權限</th>
                  <th className="text-center px-4 py-3 font-medium text-muted-foreground">狀態</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">地區</th>
                  <th className="text-right px-4 py-3 font-medium text-muted-foreground">積分</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">註冊時間</th>
                  <th className="text-center px-4 py-3 font-medium text-muted-foreground">操作</th>
                </tr>
              </thead>
              <tbody>
                {filteredUsers.map((u) => (
                  <tr
                    key={u.id}
                    className={`border-b border-border last:border-0 hover:bg-muted/30 transition-colors ${
                      !u.isActive && u.role !== "admin" ? "opacity-60" : ""
                    } ${selectedIds.has(u.id) ? "bg-primary/5" : ""}`}
                  >
                    <td className="px-3 py-3">
                      {u.role !== "admin" ? (
                        <button onClick={() => toggleSelect(u.id)} className="text-muted-foreground hover:text-foreground transition-colors">
                          {selectedIds.has(u.id) ? (
                            <CheckSquare className="w-4.5 h-4.5 text-primary" />
                          ) : (
                            <Square className="w-4.5 h-4.5" />
                          )}
                        </button>
                      ) : (
                        <span className="w-4.5 h-4.5 block" />
                      )}
                    </td>
                    <td className="px-4 py-3 font-medium text-foreground">
                      {nameEditId === u.id ? (
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            value={nameEditValue}
                            onChange={(e) => setNameEditValue(e.target.value)}
                            onKeyDown={(e) => { if (e.key === "Enter") handleSaveName(u.id); if (e.key === "Escape") setNameEditId(null); }}
                            className="w-full px-2 py-1 rounded border border-border bg-background text-foreground text-sm focus:outline-none focus:ring-1 focus:ring-primary/30"
                            autoFocus
                          />
                          <button onClick={() => handleSaveName(u.id)} disabled={savingName} className="p-1 text-green-600 hover:bg-green-50 rounded transition-colors disabled:opacity-50">
                            {savingName ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                          </button>
                          <button onClick={() => setNameEditId(null)} className="p-1 text-muted-foreground hover:bg-muted rounded transition-colors">
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <span className="group inline-flex items-center gap-1">
                          {u.name}
                          {isAdmin && (
                            <button onClick={() => { setNameEditId(u.id); setNameEditValue(u.name); }} className="opacity-0 group-hover:opacity-100 p-0.5 text-muted-foreground hover:text-primary transition-all">
                              <Pencil className="w-3 h-3" />
                            </button>
                          )}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {emailEditId === u.id ? (
                        <div className="flex items-center gap-1.5">
                          <input
                            type="email"
                            value={emailEditValue}
                            onChange={(e) => setEmailEditValue(e.target.value)}
                            onKeyDown={(e) => { if (e.key === "Enter") handleSaveEmail(u.id); if (e.key === "Escape") setEmailEditId(null); }}
                            className="w-full px-2 py-1 rounded border border-border bg-background text-foreground text-sm focus:outline-none focus:ring-1 focus:ring-primary/30"
                            autoFocus
                          />
                          <button onClick={() => handleSaveEmail(u.id)} disabled={savingEmail} className="p-1 text-green-600 hover:bg-green-50 rounded transition-colors disabled:opacity-50">
                            {savingEmail ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                          </button>
                          <button onClick={() => setEmailEditId(null)} className="p-1 text-muted-foreground hover:bg-muted rounded transition-colors">
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <span className="group inline-flex items-center gap-1">
                          {u.email}
                          {isAdmin && (
                            <button onClick={() => { setEmailEditId(u.id); setEmailEditValue(u.email); }} className="opacity-0 group-hover:opacity-100 p-0.5 text-muted-foreground hover:text-primary transition-all">
                              <Pencil className="w-3 h-3" />
                            </button>
                          )}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium ${roleColors[u.role] ?? "bg-gray-100 text-gray-600"}`}>
                        {roleLabels[u.role] ?? u.role}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {u.role === "admin" ? (
                        <span className="text-xs text-muted-foreground">—</span>
                      ) : tierEditId === u.id ? (
                        <select
                          autoFocus
                          defaultValue={u.courseTier || "none"}
                          disabled={savingTier === u.id}
                          onChange={(e) => updateCourseTier(u.id, e.target.value)}
                          onBlur={() => setTierEditId(null)}
                          className="text-xs border border-primary/30 rounded-lg px-2 py-1 bg-background focus:outline-none focus:ring-2 focus:ring-primary/30 min-w-[100px]"
                        >
                          <option value="none">未開通</option>
                          <option value="starter">Starter</option>
                          <option value="full">Full</option>
                        </select>
                      ) : (
                        <button
                          onClick={() => setTierEditId(u.id)}
                          title="點擊變更課程身分"
                          className="group inline-flex items-center gap-1"
                        >
                          {u.courseTier === "full" ? (
                            <span className="inline-block px-2 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-700 group-hover:bg-amber-200 transition-colors">Full</span>
                          ) : u.courseTier === "starter" ? (
                            <span className="inline-block px-2 py-0.5 rounded-full text-xs font-medium bg-sky-100 text-sky-700 group-hover:bg-sky-200 transition-colors">Starter</span>
                          ) : (
                            <span className="inline-block px-2 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-500 group-hover:bg-gray-200 transition-colors">未開通</span>
                          )}
                          <Pencil className="w-3 h-3 text-muted-foreground/40 group-hover:text-primary transition-colors" />
                        </button>
                      )}
                    </td>
                    <td className="px-4 py-3 align-top">
                      <UserCoursesCell
                        user={u}
                        catalog={coursesList}
                        onManageTimed={()=>setDetailUserId(u.id)}
                        pendingKey={courseTogglePending}
                        onToggle={(slug, enrolled) => toggleCourseAccess(u.id, slug, enrolled)}
                      />
                    </td>
                    <td className="px-4 py-3 text-center">
                      {u.role === "admin" ? (
                        <span className="inline-block px-2 py-0.5 rounded-full text-xs font-medium bg-purple-100 text-purple-700">永久啟用</span>
                      ) : u.isActive ? (
                        <span className="inline-block px-2 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-700">已啟用</span>
                      ) : (
                        <span className="inline-block px-2 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-600">未啟用</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {countryEditId === u.id ? (
                        <select
                          autoFocus
                          defaultValue={u.country || ""}
                          disabled={savingCountry === u.id}
                          onChange={(e) => updateCountry(u.id, e.target.value)}
                          onBlur={() => setCountryEditId(null)}
                          className="text-xs border border-primary/30 rounded-lg px-2 py-1 bg-background focus:outline-none focus:ring-2 focus:ring-primary/30 min-w-[100px]"
                        >
                          {COUNTRY_OPTIONS.map((c) => (
                            <option key={c.value} value={c.value}>
                              {c.flag} {c.label}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <button
                          onClick={() => setCountryEditId(u.id)}
                          className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors group"
                          title="點擊設定地區"
                        >
                          {u.country ? (
                            <>
                              <span>{COUNTRY_OPTIONS.find((c) => c.value === u.country)?.flag || "🌍"}</span>
                              <span>{u.country}</span>
                            </>
                          ) : (
                            <span className="text-muted-foreground/50 group-hover:text-primary">
                              <Globe className="w-3.5 h-3.5 inline mr-0.5" />設定
                            </span>
                          )}
                        </button>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right font-medium">{u.credits}</td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {new Date(u.createdAt).toLocaleDateString("zh-TW")}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          onClick={() => setDetailUserId(u.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 transition-colors"
                          title="查看學員詳情、課程權限與時間軸"
                        >
                          <ClipboardList className="w-3.5 h-3.5" />
                          詳情
                        </button>
                        {u.role !== "admin" && (
                          <button
                            onClick={() => toggleActive(u)}
                            disabled={togglingId === u.id}
                            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors disabled:opacity-50 ${
                              u.isActive
                                ? "text-red-600 bg-red-50 hover:bg-red-100 border-red-200"
                                : "text-green-700 bg-green-50 hover:bg-green-100 border-green-200"
                            }`}
                          >
                            {togglingId === u.id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : u.isActive ? (
                              <ShieldOff className="w-3.5 h-3.5" />
                            ) : (
                              <ShieldCheck className="w-3.5 h-3.5" />
                            )}
                            {u.isActive ? "停用" : "啟用"}
                          </button>
                        )}
                        <button
                          onClick={() => setCreditUser(u)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-200 transition-colors"
                        >
                          <Coins className="w-3.5 h-3.5" />
                          積分
                        </button>
                        {u.role !== "admin" && (
                          <button
                            onClick={() => setReferralUser(u)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-violet-700 bg-violet-50 hover:bg-violet-100 border border-violet-200 transition-colors"
                          >
                            <Link2 className="w-3.5 h-3.5" />
                            推薦碼
                          </button>
                        )}
                        <button
                          onClick={() => sendResetLink(u)}
                          disabled={resetLinkSendingId === u.id}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 transition-colors disabled:opacity-50"
                        >
                          {resetLinkSendingId === u.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <KeyRound className="w-3.5 h-3.5" />
                          )}
                          重設密碼
                        </button>
                        <button
                          onClick={() => setPasswordUser(u)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-teal-700 bg-teal-50 hover:bg-teal-100 border border-teal-200 transition-colors"
                        >
                          <Lock className="w-3.5 h-3.5" />
                          設定密碼
                        </button>
                        {isAdmin && u.role !== "admin" && (
                          <button
                            onClick={() => toggleRole(u)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                              u.role === "sub_admin"
                                ? "text-gray-700 bg-gray-50 hover:bg-gray-100 border-gray-200"
                                : "text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border-indigo-200"
                            }`}
                          >
                            <UserCog className="w-3.5 h-3.5" />
                            {u.role === "sub_admin" ? "降為學員" : "設為子管理員"}
                          </button>
                        )}
                        {isAdmin && u.role !== "admin" && (
                          <button
                            onClick={() => deleteUser(u)}
                            disabled={deletingId === u.id}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 transition-colors disabled:opacity-50"
                          >
                            {deletingId === u.id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Trash2 className="w-3.5 h-3.5" />
                            )}
                            刪除
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="sm:hidden space-y-3">
            {filteredUsers.map((u) => (
              <div
                key={u.id}
                className={`p-4 rounded-xl border bg-white space-y-2 ${
                  !u.isActive && u.role !== "admin" ? "opacity-60" : ""
                } ${selectedIds.has(u.id) ? "border-primary/40 bg-primary/5" : "border-border"}`}
              >
                <div className="flex items-center gap-3">
                  {u.role !== "admin" && (
                    <button onClick={() => toggleSelect(u.id)} className="text-muted-foreground hover:text-foreground transition-colors flex-shrink-0">
                      {selectedIds.has(u.id) ? (
                        <CheckSquare className="w-5 h-5 text-primary" />
                      ) : (
                        <Square className="w-5 h-5" />
                      )}
                    </button>
                  )}
                  <div className="flex-1 flex items-center justify-between min-w-0">
                    {nameEditId === u.id ? (
                      <div className="flex items-center gap-1.5 flex-1 mr-2">
                        <input
                          type="text"
                          value={nameEditValue}
                          onChange={(e) => setNameEditValue(e.target.value)}
                          onKeyDown={(e) => { if (e.key === "Enter") handleSaveName(u.id); if (e.key === "Escape") setNameEditId(null); }}
                          className="flex-1 min-w-0 px-2 py-1 rounded border border-border bg-background text-foreground text-sm focus:outline-none focus:ring-1 focus:ring-primary/30"
                          autoFocus
                        />
                        <button onClick={() => handleSaveName(u.id)} disabled={savingName} className="p-1 text-green-600 hover:bg-green-50 rounded transition-colors disabled:opacity-50">
                          {savingName ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                        </button>
                        <button onClick={() => setNameEditId(null)} className="p-1 text-muted-foreground hover:bg-muted rounded transition-colors">
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <span className="group inline-flex items-center gap-1 min-w-0">
                        <span className="font-medium text-foreground truncate">{u.name}</span>
                        {isAdmin && (
                          <button onClick={() => { setNameEditId(u.id); setNameEditValue(u.name); }} className="p-0.5 text-muted-foreground hover:text-primary transition-all flex-shrink-0">
                            <Pencil className="w-3 h-3" />
                          </button>
                        )}
                      </span>
                    )}
                    <div className="flex items-center gap-2 flex-shrink-0">
                      {u.role === "admin" ? (
                        <span className="inline-block px-2 py-0.5 rounded-full text-xs font-medium bg-purple-100 text-purple-700">永久啟用</span>
                      ) : u.isActive ? (
                        <span className="inline-block px-2 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-700">已啟用</span>
                      ) : (
                        <span className="inline-block px-2 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-600">未啟用</span>
                      )}
                      <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium ${roleColors[u.role] ?? "bg-gray-100 text-gray-600"}`}>
                        {roleLabels[u.role] ?? u.role}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="text-sm text-muted-foreground">
                  {emailEditId === u.id ? (
                    <div className="flex items-center gap-1.5">
                      <input
                        type="email"
                        value={emailEditValue}
                        onChange={(e) => setEmailEditValue(e.target.value)}
                        onKeyDown={(e) => { if (e.key === "Enter") handleSaveEmail(u.id); if (e.key === "Escape") setEmailEditId(null); }}
                        className="flex-1 px-2 py-1 rounded border border-border bg-background text-foreground text-sm focus:outline-none focus:ring-1 focus:ring-primary/30"
                        autoFocus
                      />
                      <button onClick={() => handleSaveEmail(u.id)} disabled={savingEmail} className="p-1 text-green-600 hover:bg-green-50 rounded transition-colors disabled:opacity-50">
                        {savingEmail ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                      </button>
                      <button onClick={() => setEmailEditId(null)} className="p-1 text-muted-foreground hover:bg-muted rounded transition-colors">
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <span className="inline-flex items-center gap-1">
                      {u.email}
                      {isAdmin && (
                        <button onClick={() => { setEmailEditId(u.id); setEmailEditValue(u.email); }} className="p-0.5 text-muted-foreground hover:text-primary transition-all">
                          <Pencil className="w-3 h-3" />
                        </button>
                      )}
                    </span>
                  )}
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">積分: <span className="font-medium text-foreground">{u.credits}</span></span>
                  <button
                    onClick={() => setCountryEditId(countryEditId === u.id ? null : u.id)}
                    className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-primary transition-colors"
                  >
                    {u.country ? (
                      <>{COUNTRY_OPTIONS.find((c) => c.value === u.country)?.flag || "🌍"} {u.country}</>
                    ) : (
                      <><Globe className="w-3.5 h-3.5" />設定地區</>
                    )}
                  </button>
                  <span className="text-muted-foreground">{new Date(u.createdAt).toLocaleDateString("zh-TW")}</span>
                </div>
                {countryEditId === u.id && (
                  <select
                    autoFocus
                    defaultValue={u.country || ""}
                    disabled={savingCountry === u.id}
                    onChange={(e) => updateCountry(u.id, e.target.value)}
                    onBlur={() => setCountryEditId(null)}
                    className="w-full text-sm border border-primary/30 rounded-lg px-3 py-2 bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
                  >
                    {COUNTRY_OPTIONS.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.flag} {c.label}
                      </option>
                    ))}
                  </select>
                )}
                <div className="flex items-center justify-between gap-2 mt-2">
                  {u.role !== "admin" && (
                    <div className="flex-1">
                      <UserCoursesCell
                        user={u}
                        catalog={coursesList}
                        onManageTimed={()=>setDetailUserId(u.id)}
                        pendingKey={courseTogglePending}
                        onToggle={(slug, enrolled) => toggleCourseAccess(u.id, slug, enrolled)}
                      />
                    </div>
                  )}
                </div>
                <div className="flex gap-2 mt-2">
                  <button
                    onClick={() => setDetailUserId(u.id)}
                    className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 transition-colors"
                  >
                    <ClipboardList className="w-3.5 h-3.5" />
                    詳情
                  </button>
                  {u.role !== "admin" && (
                    <button
                      onClick={() => toggleActive(u)}
                      disabled={togglingId === u.id}
                      className={`flex-1 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg text-xs font-medium border transition-colors disabled:opacity-50 ${
                        u.isActive
                          ? "text-red-600 bg-red-50 hover:bg-red-100 border-red-200"
                          : "text-green-700 bg-green-50 hover:bg-green-100 border-green-200"
                      }`}
                    >
                      {togglingId === u.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : u.isActive ? <ShieldOff className="w-3.5 h-3.5" /> : <ShieldCheck className="w-3.5 h-3.5" />}
                      {u.isActive ? "停用" : "啟用"}
                    </button>
                  )}
                  <button
                    onClick={() => setCreditUser(u)}
                    className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg text-xs font-medium text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-200 transition-colors"
                  >
                    <Coins className="w-3.5 h-3.5" />
                    積分
                  </button>
                  {u.role !== "admin" && (
                    <button
                      onClick={() => setReferralUser(u)}
                      className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg text-xs font-medium text-violet-700 bg-violet-50 hover:bg-violet-100 border border-violet-200 transition-colors"
                    >
                      <Link2 className="w-3.5 h-3.5" />
                      推薦碼
                    </button>
                  )}
                  <button
                    onClick={() => sendResetLink(u)}
                    disabled={resetLinkSendingId === u.id}
                    className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 transition-colors disabled:opacity-50"
                  >
                    {resetLinkSendingId === u.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <KeyRound className="w-3.5 h-3.5" />}
                    重設密碼
                  </button>
                  <button
                    onClick={() => setPasswordUser(u)}
                    className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg text-xs font-medium text-teal-700 bg-teal-50 hover:bg-teal-100 border border-teal-200 transition-colors"
                  >
                    <Lock className="w-3.5 h-3.5" />
                    設定密碼
                  </button>
                  {isAdmin && u.role !== "admin" && (
                    <button
                      onClick={() => toggleRole(u)}
                      className={`flex-1 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg text-xs font-medium border transition-colors ${
                        u.role === "sub_admin"
                          ? "text-gray-700 bg-gray-50 hover:bg-gray-100 border-gray-200"
                          : "text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border-indigo-200"
                      }`}
                    >
                      <UserCog className="w-3.5 h-3.5" />
                      {u.role === "sub_admin" ? "降為學員" : "設為子管理員"}
                    </button>
                  )}
                  {isAdmin && u.role !== "admin" && (
                    <button
                      onClick={() => deleteUser(u)}
                      disabled={deletingId === u.id}
                      className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 transition-colors disabled:opacity-50"
                    >
                      {deletingId === u.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                      刪除
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      <AddUserModal
        open={showAddModal}
        onClose={() => setShowAddModal(false)}
        onCreated={fetchUsers}
      />
      <CreditAdjustModal
        open={!!creditUser}
        onClose={() => setCreditUser(null)}
        onUpdated={fetchUsers}
        user={creditUser}
      />
      <BindReferralModal
        open={!!referralUser}
        onClose={() => setReferralUser(null)}
        onUpdated={fetchUsers}
        user={referralUser}
      />
      <SetPasswordModal
        open={!!passwordUser}
        onClose={() => setPasswordUser(null)}
        user={passwordUser}
      />
      <BatchGrantCoursesModal
        open={grantCoursesModalOpen}
        onClose={() => setGrantCoursesModalOpen(false)}
        courses={coursesList}
        selectedCount={selectedIds.size}
        loading={batchLoading}
        onConfirm={(slugs, mode) => batchGrantCourses(slugs, mode)}
      />
      {detailUserId !== null && (
        <UserDetailDrawer
          userId={detailUserId}
          catalog={coursesList}
          onClose={() => setDetailUserId(null)}
          onMutate={fetchUsers}
        />
      )}
    </div>
  );
}

function BatchGrantCoursesModal({
  open,
  onClose,
  courses,
  selectedCount,
  loading,
  onConfirm,
}: {
  open: false | "grant" | "revoke";
  onClose: () => void;
  courses: { id: number; slug: string; title: string }[];
  selectedCount: number;
  loading: boolean;
  onConfirm: (slugs: string[], mode: "grant" | "revoke") => void;
}) {
  const [picked, setPicked] = React.useState<Set<string>>(new Set());

  React.useEffect(() => {
    if (open) setPicked(new Set());
  }, [open]);

  if (!open) return null;
  const mode = open;
  const verb = mode === "grant" ? "開通" : "取消";
  const isGrant = mode === "grant";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4" onClick={onClose}>
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6 space-y-4" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-bold flex items-center gap-2">
            {isGrant ? <BookOpen className="w-5 h-5 text-violet-600" /> : <Lock className="w-5 h-5 text-rose-600" />}
            批量{verb}課程
          </h3>
          <button onClick={onClose} className="p-1 hover:bg-muted rounded">
            <X className="w-5 h-5" />
          </button>
        </div>
        <p className="text-sm text-muted-foreground">
          將為已選的 <span className="font-bold text-foreground">{selectedCount}</span> 位學員{verb}下列課程（管理員帳號會自動略過）：
        </p>
        <div className="space-y-2 max-h-72 overflow-y-auto border border-border rounded-xl p-2">
          {courses.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-6">尚無可選課程</p>
          ) : (
            courses.map((c) => {
              const checked = picked.has(c.slug);
              return (
                <label
                  key={c.slug}
                  className={`flex items-center gap-3 p-3 rounded-lg cursor-pointer border transition-colors ${
                    checked
                      ? isGrant
                        ? "border-violet-300 bg-violet-50"
                        : "border-rose-300 bg-rose-50"
                      : "border-transparent hover:bg-muted/50"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => {
                      setPicked((prev) => {
                        const next = new Set(prev);
                        if (next.has(c.slug)) next.delete(c.slug);
                        else next.add(c.slug);
                        return next;
                      });
                    }}
                    className="w-4 h-4"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="font-medium text-sm">{c.title}</div>
                    <div className="text-xs text-muted-foreground font-mono">{c.slug}</div>
                  </div>
                </label>
              );
            })
          )}
        </div>
        <div className="flex gap-3 pt-2">
          <button
            onClick={onClose}
            disabled={loading}
            className="flex-1 px-4 py-2.5 rounded-xl border border-border text-sm font-medium hover:bg-muted/50 disabled:opacity-50"
          >
            取消
          </button>
          <button
            onClick={() => onConfirm(Array.from(picked), mode)}
            disabled={loading || picked.size === 0 || selectedCount === 0}
            className={`flex-1 px-4 py-2.5 rounded-xl text-white text-sm font-bold disabled:opacity-50 inline-flex items-center justify-center gap-2 ${
              mode === "grant" ? "bg-violet-600 hover:bg-violet-700" : "bg-rose-600 hover:bg-rose-700"
            }`}
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
            確認{verb}
          </button>
        </div>
      </div>
    </div>
  );
}

function UserCoursesCell({
  user,
  catalog,
  onManageTimed,
  pendingKey,
  onToggle,
}: {
  user: User;
  catalog: CourseOption[];
  onManageTimed:()=>void;
  pendingKey: string | null;
  onToggle: (slug: TrackedCourseSlug, currentlyEnrolled: boolean) => void;
}) {
  const courses = user.courses ?? [];
  const enrolledMap = new Map(courses.map((c) => [c.slug, c]));
  const visibleCourses = Array.from(new Map([...catalog,...courses.map(c=>({id:c.courseId,slug:c.slug,title:c.title}))].map(c=>[c.slug,c])).values());
  const isAdminLike = user.role === "admin" || user.role === "sub_admin";

  if (isAdminLike) {
    return (
      <div className="flex flex-wrap gap-1.5 min-w-[180px]">
        {visibleCourses.map((course) => (
          <span
            key={course.slug}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium border ${courseDisplay(course).chip}`}
            title="管理員預設可進入所有課程"
          >
            <Check className="w-3 h-3" />
            {courseDisplay(course).short}
          </span>
        ))}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-1.5 min-w-[180px]">
      <div className="flex flex-wrap gap-1.5">
        {visibleCourses.map((course) => {
          const {slug} = course;
          const enrolled = enrolledMap.has(slug);
          const key = `${user.id}:${slug}`;
          const pending = pendingKey === key;
          const display = courseDisplay(course);
          const timedOnly = enrolledMap.get(slug)?.timedOnly;
          return (
            <button
              key={slug}
              type="button"
              onClick={() => !pending && onToggle(slug, enrolled)}
              disabled={pending || timedOnly}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium border transition-colors disabled:opacity-60 ${
                enrolled ? display.chip : display.chipOff
              }`}
              title={enrolled ? `點擊收回「${display.short}」` : `點擊開通「${display.short}」`}
            >
              {pending ? (
                <Loader2 className="w-3 h-3 animate-spin" />
              ) : enrolled ? (
                <Check className="w-3 h-3" />
              ) : (
                <X className="w-3 h-3 opacity-60" />
              )}
              {display.short}
              {timedOnly && "（期間權益，詳情管理）"}
            </button>
          );
        })}
      </div>
      <button type="button" onClick={onManageTimed} className="text-left text-xs text-primary underline">
        每月直播年度：{user.monthlyLiveExpiresAt ? `有效至 ${new Date(user.monthlyLiveExpiresAt).toLocaleDateString("zh-TW",{timeZone:"Asia/Taipei"})}` : "查看／管理"}
      </button>
      {courses.length > 0 && (
        <div className="flex flex-col gap-0.5 text-[11px] text-muted-foreground/80">
          {courses
            .map((c) => {
              const done = c.totalLessons > 0 && c.completedLessons >= c.totalLessons;
              const short = COURSE_DISPLAY[c.slug as TrackedCourseSlug]?.short ?? c.title;
              const sourceLabel = labelGrantSource(c.grantSource);
              return (
                <span key={c.slug} className="tabular-nums flex items-center gap-1 flex-wrap">
                  <span>{short}：</span>
                  {c.totalLessons > 0 && (
                    <span className={done ? "text-green-600 font-semibold" : "text-foreground"}>
                      {c.completedLessons}/{c.totalLessons}
                    </span>
                  )}
                  <span
                    className="inline-block px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-medium"
                    title={c.grantReason ? `來源：${sourceLabel}\n原始：${c.grantReason}` : `來源：${sourceLabel}`}
                  >
                    {sourceLabel}
                  </span>
                </span>
              );
            })}
        </div>
      )}
    </div>
  );
}

// ---- User Detail Drawer (side panel) ----
interface TimelineResponse {
  user: {
    id: number;
    name: string;
    email: string;
    phone: string | null;
    country: string | null;
    role: string;
    isActive: boolean;
    courseTier: string | null;
    lifecycleStage: LifecycleStage;
    credits: number;
    createdAt: string;
    lineUserId: string | null;
  };
  events: Array<{
    id: number;
    eventType: string;
    payload: Record<string, unknown>;
    createdAt: string;
    actor: { id: number; name: string; email: string } | null;
  }>;
  notes: Array<{
    id: number;
    body: string;
    createdAt: string;
    author: { id: number; name: string; email: string } | null;
  }>;
  purchases: Array<{
    id: number;
    amount: number;
    currency: string | null;
    status: string;
    paymentChannel: string | null;
    productName: string | null;
    planCode: string | null;
    createdAt: string;
  }>;
  enrollments: Array<{
    id: number;
    slug: string;
    title: string;
    source: string | null;
    grantSource: string | null;
    grantReason: string | null;
    grantedByActorId: number | null;
    tier: string;
    createdAt: string;
    actor: { id: number; name: string; email: string } | null;
  }>;
  enrollmentEvents?: Array<{
    id: number;
    courseSlug: string | null;
    eventType: "grant" | "revoke";
    grantSource: string;
    grantReason: string | null;
    tier: string | null;
    payload: Record<string, unknown> | null;
    createdAt: string;
    actor: { id: number; name: string; email: string } | null;
  }>;
}

const EVENT_LABEL: Record<string, string> = {
  registered: "註冊",
  course_granted: "開通課程",
  course_revoked: "收回課程",
  purchase_completed: "訂單付款完成",
  purchase_refunded: "訂單退款",
  purchase_failed: "訂單失敗",
  lifecycle_changed: "階段變更",
  note_added: "新增備註",
  role_changed: "角色變更",
  active_toggled: "啟用狀態變更",
};

const EVENT_COLOR: Record<string, string> = {
  registered: "bg-slate-100 text-slate-700",
  course_granted: "bg-violet-100 text-violet-700",
  course_revoked: "bg-rose-100 text-rose-700",
  purchase_completed: "bg-emerald-100 text-emerald-700",
  purchase_refunded: "bg-orange-100 text-orange-700",
  purchase_failed: "bg-red-100 text-red-700",
  lifecycle_changed: "bg-blue-100 text-blue-700",
  note_added: "bg-amber-100 text-amber-700",
  role_changed: "bg-indigo-100 text-indigo-700",
  active_toggled: "bg-zinc-100 text-zinc-700",
};

function formatEventDetail(eventType: string, p: Record<string, unknown>): string {
  switch (eventType) {
    case "course_granted":
    case "course_revoked":
      return `${p.courseTitle ?? p.courseSlug ?? ""}${p.source ? `（來源：${p.source}）` : ""}`;
    case "purchase_completed":
    case "purchase_refunded":
    case "purchase_failed": {
      const amt = typeof p.amount === "number" ? `$${(p.amount / 100).toLocaleString()}` : "";
      const cur = typeof p.currency === "string" ? p.currency.toUpperCase() : "";
      const name = (p.productName as string) || (p.planCode as string) || "";
      return [amt && cur ? `${amt} ${cur}` : amt, name].filter(Boolean).join(" · ");
    }
    case "lifecycle_changed": {
      const from = LIFECYCLE_LABELS[(p.from as LifecycleStage) ?? "prospect"] ?? String(p.from);
      const to = LIFECYCLE_LABELS[(p.to as LifecycleStage) ?? "prospect"] ?? String(p.to);
      return `${from} → ${to}`;
    }
    case "note_added":
      return String(p.preview ?? "");
    default:
      return "";
  }
}

function UserDetailDrawer({
  userId,
  catalog,
  onClose,
  onMutate,
}: {
  userId: number;
  catalog: CourseOption[];
  onClose: () => void;
  onMutate: () => void;
}) {
  const [data, setData] = React.useState<TimelineResponse | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [noteDraft, setNoteDraft] = React.useState("");
  const [savingNote, setSavingNote] = React.useState(false);
  const [togglePending, setTogglePending] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/users/${userId}/timeline`, { credentials: "include" });
      if (!res.ok) throw new Error(`載入失敗 (${res.status})`);
      const json = await res.json();
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : "載入失敗");
    } finally {
      setLoading(false);
    }
  }, [userId]);

  React.useEffect(() => {
    void load();
  }, [load]);

  const enrolledSlugs = React.useMemo(
    () => new Set((data?.enrollments ?? []).map((e) => e.slug)),
    [data],
  );

  const handleToggleCourse = async (slug: TrackedCourseSlug, enrolled: boolean) => {
    if (!window.confirm(enrolled
      ? "確認收回一般課程權限？獨立期間權益不受影響。"
      : "確認開通一般完整版權限？不設定一年期限，不會發選課券。")) return;
    setTogglePending(slug);
    try {
      const res = await fetch(`/api/admin/users/${userId}/courses/${slug}`, {
        method: enrolled ? "DELETE" : "POST",
        credentials: "include",
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        alert(d.message || "操作失敗");
        return;
      }
      await load();
      onMutate();
    } catch {
      alert("網路錯誤");
    } finally {
      setTogglePending(null);
    }
  };

  const handleAddNote = async () => {
    const trimmed = noteDraft.trim();
    if (!trimmed) return;
    setSavingNote(true);
    try {
      const res = await fetch(`/api/admin/users/${userId}/notes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ body: trimmed }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        alert(d.message || "新增失敗");
        return;
      }
      setNoteDraft("");
      await load();
    } catch {
      alert("網路錯誤");
    } finally {
      setSavingNote(false);
    }
  };

  const handleUpdateLifecycle = async (stage: LifecycleStage) => {
    try {
      const res = await fetch(`/api/admin/users/${userId}/lifecycle`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ lifecycleStage: stage }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        alert(d.message || "更新失敗");
        return;
      }
      await load();
      onMutate();
    } catch {
      alert("網路錯誤");
    }
  };

  // Merge events + notes + enrollment events into a single timeline.
  type TimelineItem =
    | { kind: "event"; id: number; createdAt: string; eventType: string; payload: Record<string, unknown>; actor: { name: string } | null }
    | { kind: "note"; id: number; createdAt: string; body: string; author: { name: string } | null }
    | { kind: "enroll"; id: number; createdAt: string; eventType: "grant" | "revoke"; courseSlug: string | null; grantSource: string; grantReason: string | null; payload: Record<string, unknown> | null; actor: { name: string } | null };
  const timelineItems = React.useMemo<TimelineItem[]>(() => {
    if (!data) return [];
    const items: TimelineItem[] = [];
    for (const e of data.events) {
      // Skip note + course grant/revoke (course events covered by enrollmentEvents).
      if (e.eventType === "note_added") continue;
      if (e.eventType === "course_granted" || e.eventType === "course_revoked") continue;
      items.push({
        kind: "event",
        id: e.id,
        createdAt: e.createdAt,
        eventType: e.eventType,
        payload: e.payload,
        actor: e.actor,
      });
    }
    for (const n of data.notes) {
      items.push({
        kind: "note",
        id: n.id,
        createdAt: n.createdAt,
        body: n.body,
        author: n.author,
      });
    }
    for (const ev of data.enrollmentEvents ?? []) {
      items.push({
        kind: "enroll",
        id: ev.id,
        createdAt: ev.createdAt,
        eventType: ev.eventType,
        courseSlug: ev.courseSlug,
        grantSource: ev.grantSource,
        grantReason: ev.grantReason,
        payload: ev.payload,
        actor: ev.actor,
      });
    }
    items.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    return items;
  }, [data]);

  return (
    <div className="fixed inset-0 z-50 flex">
      <div className="flex-1 bg-black/40" onClick={onClose} />
      <div className="w-full max-w-2xl bg-white shadow-2xl overflow-y-auto flex flex-col">
        <div className="sticky top-0 z-10 bg-white border-b border-border px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2 min-w-0">
            <ClipboardList className="w-5 h-5 text-primary flex-shrink-0" />
            <div className="min-w-0">
              <h2 className="text-lg font-semibold truncate">
                {data?.user.name ?? "學員詳情"}
              </h2>
              <p className="text-xs text-muted-foreground truncate">{data?.user.email ?? ""}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground">
            <X className="w-5 h-5" />
          </button>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="w-6 h-6 text-primary animate-spin" />
          </div>
        ) : error ? (
          <div className="p-6 text-sm text-red-600">{error}</div>
        ) : data ? (
          <div className="p-6 space-y-6">
            {/* Section: 基本資料 */}
            <section className="space-y-2">
              <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">基本資料</h3>
              <div className="grid grid-cols-2 gap-3 text-sm">
                <InfoRow label="角色" value={roleLabels[data.user.role] ?? data.user.role} />
                <InfoRow label="積分" value={String(data.user.credits)} />
                <InfoRow label="電話" value={data.user.phone || "—"} />
                <InfoRow label="地區" value={data.user.country || "—"} />
                <InfoRow label="課程方案" value={data.user.courseTier || "none"} />
                <InfoRow label="LINE" value={data.user.lineUserId ? "已綁定" : "未綁定"} />
                <InfoRow label="啟用狀態" value={data.user.isActive ? "已啟用" : "未啟用"} />
                <InfoRow label="註冊時間" value={new Date(data.user.createdAt).toLocaleString("zh-TW")} />
              </div>
              <div className="flex items-center gap-2 pt-2">
                <span className="text-sm text-muted-foreground">生命週期：</span>
                <select
                  value={data.user.lifecycleStage}
                  onChange={(e) => handleUpdateLifecycle(e.target.value as LifecycleStage)}
                  className={`text-xs font-medium border rounded-full px-3 py-1.5 cursor-pointer focus:outline-none focus:ring-2 focus:ring-primary/30 ${LIFECYCLE_COLORS[data.user.lifecycleStage]}`}
                >
                  {LIFECYCLE_STAGES.map((s) => (
                    <option key={s} value={s}>{LIFECYCLE_LABELS[s]}</option>
                  ))}
                </select>
              </div>
            </section>

            {/* Section: 課程權限 */}
            <section className="space-y-2">
              <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">課程權限</h3>
              <p className="text-xs text-muted-foreground">以下管理一般課程權限；每月直播年度及限期回放請使用下方「期間權益」。</p>
              {data.user.role === "admin" || data.user.role === "sub_admin" ? (
                <p className="text-sm text-muted-foreground">管理員帳號可進入所有課程，無需手動開通。</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {Array.from(new Map([...catalog,...data.enrollments.map(e=>({id:e.id,slug:e.slug,title:e.title}))].map(c=>[c.slug,c])).values()).map((course) => {
                    const {slug} = course;
                    const enrolled = enrolledSlugs.has(slug);
                    const pending = togglePending === slug;
                    const d = courseDisplay(course);
                    return (
                      <button
                        key={slug}
                        onClick={() => !pending && handleToggleCourse(slug, enrolled)}
                        disabled={pending}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium border transition-colors disabled:opacity-60 ${
                          enrolled ? d.chip : d.chipOff
                        }`}
                      >
                        {pending ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : enrolled ? (
                          <Check className="w-3.5 h-3.5" />
                        ) : (
                          <X className="w-3.5 h-3.5 opacity-60" />
                        )}
                        {d.short}
                        <span className="text-[10px] opacity-70 ml-1">{enrolled ? "已開通" : "點擊開通"}</span>
                      </button>
                    );
                  })}
                </div>
              )}
              {data.enrollments.length > 0 && (
                <div className="space-y-1 pt-2">
                  {data.enrollments.map((e) => (
                    <div key={e.id} className="flex items-center justify-between text-xs text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <ChevronRight className="w-3 h-3" />
                        {e.title}
                      </span>
                      <span>{describeSource(e.source)} · {new Date(e.createdAt).toLocaleDateString("zh-TW")}</span>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Section: 備註 */}
            <UserVouchers userId={userId} />
            <UserTimedRights userId={userId} onChanged={()=>{void load();onMutate();}} />
            <section className="space-y-2">
              <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide flex items-center gap-1.5">
                <FileText className="w-4 h-4" /> 客戶備註
              </h3>
              <div className="flex gap-2">
                <textarea
                  value={noteDraft}
                  onChange={(e) => setNoteDraft(e.target.value)}
                  placeholder="新增一則備註（例如：客服紀錄、特殊狀況、跟進事項）..."
                  rows={2}
                  className="flex-1 px-3 py-2 rounded-lg border border-border bg-white text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                />
                <button
                  onClick={handleAddNote}
                  disabled={savingNote || !noteDraft.trim()}
                  className="px-3 py-2 rounded-lg bg-primary text-white text-sm font-medium hover:bg-primary/90 transition-colors disabled:opacity-50 self-start"
                >
                  {savingNote ? <Loader2 className="w-4 h-4 animate-spin" /> : "新增"}
                </button>
              </div>
            </section>

            {/* Section: 時間軸 */}
            <section className="space-y-2">
              <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide flex items-center gap-1.5">
                <Activity className="w-4 h-4" /> 時間軸
              </h3>
              {timelineItems.length === 0 ? (
                <p className="text-sm text-muted-foreground py-4 text-center">尚無紀錄</p>
              ) : (
                <ol className="space-y-3 border-l-2 border-muted pl-4">
                  {timelineItems.map((item) => (
                    <li key={`${item.kind}-${item.id}`} className="relative">
                      <span className="absolute -left-[21px] top-1.5 w-3 h-3 rounded-full bg-white border-2 border-primary" />
                      {item.kind === "event" ? (
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className={`inline-block px-2 py-0.5 rounded text-xs font-medium ${EVENT_COLOR[item.eventType] ?? "bg-gray-100 text-gray-700"}`}>
                              {EVENT_LABEL[item.eventType] ?? item.eventType}
                            </span>
                            <span className="text-xs text-muted-foreground">
                              {new Date(item.createdAt).toLocaleString("zh-TW")}
                            </span>
                            {item.actor && (
                              <span className="text-xs text-muted-foreground">· {item.actor.name}</span>
                            )}
                          </div>
                          {formatEventDetail(item.eventType, item.payload) && (
                            <p className="text-sm text-foreground">{formatEventDetail(item.eventType, item.payload)}</p>
                          )}
                        </div>
                      ) : item.kind === "enroll" ? (
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className={`inline-block px-2 py-0.5 rounded text-xs font-medium ${item.eventType === "grant" ? "bg-violet-100 text-violet-700" : "bg-rose-100 text-rose-700"}`}>
                              {item.eventType === "grant" ? "開通課程" : "收回課程"}
                            </span>
                            <span className="inline-block px-2 py-0.5 rounded text-xs bg-slate-100 text-slate-700">
                              {labelGrantSource(item.grantSource)}
                            </span>
                            <span className="text-xs text-muted-foreground">
                              {new Date(item.createdAt).toLocaleString("zh-TW")}
                            </span>
                            {item.actor && (
                              <span className="text-xs text-muted-foreground">· {item.actor.name}</span>
                            )}
                          </div>
                          <p className="text-sm text-foreground">
                            {(item.payload && typeof item.payload.courseTitle === "string" ? item.payload.courseTitle : null) || item.courseSlug || "（課程已刪除）"}
                            {item.grantReason ? <span className="text-xs text-muted-foreground ml-1">（{item.grantReason}）</span> : null}
                          </p>
                        </div>
                      ) : (
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="inline-block px-2 py-0.5 rounded text-xs font-medium bg-amber-100 text-amber-700">
                              備註
                            </span>
                            <span className="text-xs text-muted-foreground">
                              {new Date(item.createdAt).toLocaleString("zh-TW")}
                            </span>
                            {item.author && (
                              <span className="text-xs text-muted-foreground">· {item.author.name}</span>
                            )}
                          </div>
                          <p className="text-sm text-foreground whitespace-pre-wrap">{item.body}</p>
                        </div>
                      )}
                    </li>
                  ))}
                </ol>
              )}
            </section>

            {/* Section: 訂單摘要 */}
            {data.purchases.length > 0 && (
              <section className="space-y-2">
                <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">訂單紀錄（{data.purchases.length}）</h3>
                <div className="border border-border rounded-lg overflow-hidden divide-y divide-border">
                  {data.purchases.map((p) => (
                    <div key={p.id} className="px-3 py-2 text-xs flex items-center justify-between">
                      <div className="min-w-0">
                        <div className="font-medium truncate">{p.productName || p.planCode || `#${p.id}`}</div>
                        <div className="text-muted-foreground">{new Date(p.createdAt).toLocaleDateString("zh-TW")} · {p.paymentChannel ?? "—"}</div>
                      </div>
                      <div className="text-right">
                        <div className="font-semibold">${(p.amount / 100).toLocaleString()} {(p.currency ?? "twd").toUpperCase()}</div>
                        <div className={
                          p.status === "completed" ? "text-emerald-600" :
                          p.status === "refunded" ? "text-orange-600" :
                          p.status === "failed" ? "text-red-600" : "text-muted-foreground"
                        }>{p.status}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col">
      <span className="text-[11px] text-muted-foreground uppercase tracking-wide">{label}</span>
      <span className="text-sm text-foreground">{value}</span>
    </div>
  );
}
