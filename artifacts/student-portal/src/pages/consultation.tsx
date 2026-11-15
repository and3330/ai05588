import React from "react";
import { useGetMe } from "@workspace/api-client-react";
import { Loader2, Gift, Clock, Check, Crown, Sparkles, MessageCircle, ArrowRight, CreditCard, Globe, X, Video, Search, UserCheck, Lock, ArrowLeft, ShoppingBag, PackageCheck, Plus, Minus } from "lucide-react";
import { cn } from "@/lib/utils";
import { OptionalServiceNotice } from "@/components/ui/optional-service-notice";
import CreditTopup from "@/pages/credit-topup";

interface Booking {
  id: number;
  userId?: number;
  planType: string;
  amount: number;
  currency?: string;
  status: string;
  officialWebsiteUrl?: string;
  confirmedStartAt?: string | null;
  confirmedDurationMinutes?: number | null;
  confirmedTimezone?: string | null;
  meetingUrl?: string | null;
  communicationStatus?: string;
  unreadCount?: number;
  createdAt: string;
  updatedAt?: string;
  userName?: string;
  userEmail?: string;
  note?: string;
}

interface Message {
  id: number;
  bookingId: number;
  senderUserId: number | null;
  senderType: 'student' | 'staff' | 'system';
  body: string;
  createdAt: string;
  senderName: string | null;
}

interface Service {
  id: number;
  slug: string;
  name: string;
  description?: string | null;
  price: number;
  currency: string;
}

interface ServicePurchase {
  id: number;
  serviceId: number;
  serviceName: string;
  status: "paid" | "in_progress" | "fulfilled" | "cancelled" | string;
  purchasedAt: string;
  orderId: number;
}

interface CommerceCheckoutStatus {
  orderId: number;
  status: "pending" | "paid" | "failed" | "refunded";
  paymentProvider: string;
  paymentStatus: string;
}

const planLabels: Record<string, string> = {
  free_30min: "免費 30 分鐘諮詢",
  single_hour: "單次諮詢 1 小時",
  package_3h: "小時包 A（3 小時）",
  package_5h: "小時包 B（5 小時）",
  package_10h: "小時包 C（10 小時）",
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

const studentCommunicationLabels: Record<string, string> = {
  waiting_staff: "等待顧問回覆",
  waiting_student: "等待你回覆",
  scheduled: "時段已排定",
  closed: "對話已結束",
};

const servicePurchaseStatus: Record<string, { label: string; className: string }> = {
  paid: { label: "已付款，等待安排", className: "bg-amber-100 text-amber-800" },
  in_progress: { label: "服務進行中", className: "bg-blue-100 text-blue-800" },
  fulfilled: { label: "已完成", className: "bg-green-100 text-green-800" },
  cancelled: { label: "已取消", className: "bg-gray-100 text-gray-700" },
};

function formatServicePrice(price: number, currency: string) {
  try {
    return new Intl.NumberFormat("zh-TW", {
      style: "currency",
      currency,
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    }).format(price / 100);
  } catch {
    return `${currency} ${(price / 100).toLocaleString()}`;
  }
}

const PLANS = [
  {
    key: "single_hour",
    name: "單次諮詢",
    hours: "1 小時",
    price: 3000,
    originalPrice: null,
    description: "線上諮詢：定位釐清、網站問題、商業診斷",
    features: ["一對一視訊諮詢", "定位釐清", "網站問題診斷", "商業模式分析"],
    popular: false,
  },
  {
    key: "package_3h",
    name: "小時包 A",
    hours: "3 小時",
    price: 7200,
    originalPrice: 9000,
    description: "三個月內使用",
    features: ["3 小時一對一諮詢", "彈性預約", "三個月有效期", "8 折優惠"],
    popular: false,
  },
  {
    key: "package_5h",
    name: "小時包 B",
    hours: "5 小時",
    price: 12000,
    originalPrice: 15000,
    description: "三個月內使用",
    features: ["5 小時一對一諮詢", "彈性預約", "三個月有效期", "8 折優惠"],
    popular: true,
  },
  {
    key: "package_10h",
    name: "小時包 C",
    hours: "10 小時",
    price: 24000,
    originalPrice: 30000,
    description: "三個月內使用",
    features: ["10 小時一對一諮詢", "優先預約", "三個月有效期", "8 折優惠"],
    popular: false,
  },
  {
    key: "monthly_retainer",
    name: "月費陪跑顧問",
    hours: "每月不限",
    price: 50000,
    originalPrice: null,
    description: "NT$50,000/月，3 個月為一期",
    features: [
      "定位確認 & 官網建立",
      "金流串接 & 流量規劃",
      "廣告設定 & 自動化系統",
      "行銷策略投放",
      "每週陪跑會議",
    ],
    popular: false,
    isEnterprise: true,
  },
];

export default function ConsultationPage() {
  const { data: meUser } = useGetMe();
  if ((meUser as { courseTier?: string } | undefined)?.courseTier === "starter") {
    return (
      <div className="min-h-screen flex items-center justify-center px-6 py-20">
        <div className="max-w-xl w-full bg-card border border-amber-200 rounded-3xl p-10 text-center shadow-xl">
          <div className="text-5xl mb-4">🔒</div>
          <h1 className="text-2xl sm:text-3xl font-display font-bold text-foreground mb-3">1-on-1 Mentor Consultations are Full-only</h1>
          <p className="text-muted-foreground mb-6">
            Upgrade to the Full plan ($101) to unlock the free mentor session, paid 1:1 consultations, advanced lessons (13–17), and 400 extra credits.
          </p>
          <a
            href="/upgrade"
            className="inline-block px-8 py-3 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 text-white font-bold hover:shadow-lg transition-all"
          >
            Upgrade to Full
          </a>
        </div>
      </div>
    );
  }
  return <ConsultationPageInner />;
}

function ConsultationPageInner() {
  const { data: user } = useGetMe();
  const [activeTab, setActiveTab] = React.useState<"appointment" | "addons" | "bookings">(() => {
    const initialTab = new URLSearchParams(window.location.search).get("tab");
    if (initialTab === "addons") return "addons";
    return new URLSearchParams(window.location.search).get("payment") === "success" ? "bookings" : "appointment";
  });
  const [loading, setLoading] = React.useState(true);
  const [pageError, setPageError] = React.useState("");
  const [hasUsedFree, setHasUsedFree] = React.useState(false);
  const [freeEligible, setFreeEligible] = React.useState(false);
  const [freeRequiredLesson, setFreeRequiredLesson] = React.useState(14);
  const [bookings, setBookings] = React.useState<Booking[]>([]);
  const [freeLoading, setFreeLoading] = React.useState(false);
  const [checkoutLoading, setCheckoutLoading] = React.useState<string | null>(null);
  const [successMessage, setSuccessMessage] = React.useState("");
  const [airwallexAvailable, setAirwallexAvailable] = React.useState(false);
  const [serviceLoading, setServiceLoading] = React.useState(true);
  const [serviceError, setServiceError] = React.useState("");
  const [catalogue, setCatalogue] = React.useState<Service[]>([]);
  const [purchases, setPurchases] = React.useState<ServicePurchase[]>([]);
  const [selectedServiceIds, setSelectedServiceIds] = React.useState<number[]>([]);
  const [serviceCheckoutLoading, setServiceCheckoutLoading] = React.useState(false);
  const [commerceStatus, setCommerceStatus] = React.useState<CommerceCheckoutStatus | null>(null);
  const [commerceStatusError, setCommerceStatusError] = React.useState("");
  const [commercePollingExhausted, setCommercePollingExhausted] = React.useState(false);
  const [commerceRetry, setCommerceRetry] = React.useState(0);

  // URL Modal State
  const [urlModalIntent, setUrlModalIntent] = React.useState<string | null>(null);
  const [websiteUrl, setWebsiteUrl] = React.useState("");
  const [urlError, setUrlError] = React.useState("");

  // Gateway Modal State
  const [gatewayPlan, setGatewayPlan] = React.useState<{ planType: string, url: string } | null>(null);

  // Chat/Inbox State
  const [selectedBooking, setSelectedBooking] = React.useState<Booking | null>(null);
  const [messages, setMessages] = React.useState<Message[]>([]);
  const [messageBody, setMessageBody] = React.useState("");
  const [sendingMsg, setSendingMsg] = React.useState(false);
  const [msgError, setMsgError] = React.useState("");
  const messagesEndRef = React.useRef<HTMLDivElement>(null);

  const params = new URLSearchParams(window.location.search);
  const paymentStatus = params.get("payment");
  const commerceSessionId = params.get("commerce_session_id");

  const fetchStatus = React.useCallback(async () => {
    try {
      const res = await fetch("/api/consultation/status", { credentials: "include" });
      if (res.ok) {
        const data = await res.json();
        setPageError("");
        setHasUsedFree(data.hasUsedFree);
        setBookings(data.bookings);
        setFreeEligible(!!data.freeEligible);
        if (typeof data.freeRequiredLesson === "number") setFreeRequiredLesson(data.freeRequiredLesson);
      } else {
        const data = await res.json().catch(() => null);
        setPageError(data?.message || "無法載入諮詢資料");
      }
    } catch (err) {
      console.error(err);
      setPageError("網路連線失敗，請稍後再試");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    fetchStatus();
    fetch("/api/airwallex/status")
      .then((r) => r.json())
      .then((d) => setAirwallexAvailable(d.available))
      .catch(() => {});
  }, [fetchStatus]);

  const fetchServices = React.useCallback(async () => {
    setServiceLoading(true);
    try {
      const [catalogueResponse, purchasesResponse] = await Promise.all([
        fetch("/api/services", { credentials: "include" }),
        fetch("/api/my-services", { credentials: "include" }),
      ]);
      const catalogueData = await catalogueResponse.json().catch(() => null);
      const purchasesData = await purchasesResponse.json().catch(() => null);

      if (!catalogueResponse.ok) {
        throw new Error(catalogueData?.message || "無法載入加購服務");
      }
      if (!purchasesResponse.ok) {
        throw new Error(purchasesData?.message || "無法載入已購買服務");
      }

      setCatalogue(Array.isArray(catalogueData?.services) ? catalogueData.services : []);
      setPurchases(Array.isArray(purchasesData?.purchases) ? purchasesData.purchases : []);
      setServiceError("");
    } catch (err) {
      setServiceError(err instanceof Error ? err.message : "網路連線失敗，請稍後再試");
    } finally {
      setServiceLoading(false);
    }
  }, []);

  React.useEffect(() => {
    fetchServices();
  }, [fetchServices]);

  const checkCommerceStatus = React.useCallback(async () => {
    if (!commerceSessionId) return null;
    try {
      const response = await fetch(
        `/api/commerce/checkout-status?session_id=${encodeURIComponent(commerceSessionId)}`,
        { credentials: "include" },
      );
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(data?.message || (response.status === 401 ? "登入狀態已失效，請重新登入後再確認付款。" : "無法確認付款狀態"));
      }
      if (!data || !["pending", "paid", "failed", "refunded"].includes(data.status)) {
        throw new Error("付款狀態回應無效，請稍後再試");
      }
      const status = data as CommerceCheckoutStatus;
      setCommerceStatus(status);
      setCommerceStatusError("");
      if (status.status === "paid") {
        await fetchServices();
      }
      return status;
    } catch (error) {
      setCommerceStatusError(error instanceof Error ? error.message : "確認付款狀態時發生網路錯誤");
      return null;
    }
  }, [commerceSessionId, fetchServices]);

  React.useEffect(() => {
    if (!commerceSessionId) return;
    let cancelled = false;
    let timeout: number | undefined;
    let attempts = 0;
    const maxAttempts = 12;

    const poll = async () => {
      const status = await checkCommerceStatus();
      if (cancelled) return;
      attempts += 1;
      if (status?.status === "paid" || status?.status === "failed" || status?.status === "refunded") return;
      if (attempts >= maxAttempts) {
        setCommercePollingExhausted(true);
        return;
      }
      timeout = window.setTimeout(poll, 2500);
    };

    setCommerceStatus(null);
    setCommerceStatusError("");
    setCommercePollingExhausted(false);
    void poll();
    return () => {
      cancelled = true;
      if (timeout !== undefined) window.clearTimeout(timeout);
    };
  }, [checkCommerceStatus, commerceRetry, commerceSessionId]);

  const fetchMessages = React.useCallback(async (id: number) => {
    try {
      const res = await fetch(`/api/consultation/${id}/messages`, { credentials: "include" });
      if (res.ok) {
        const data = await res.json();
        setMessages(Array.isArray(data.messages) ? data.messages : []);
        setMsgError("");
      } else {
        const data = await res.json().catch(() => null);
        setMsgError(data?.message || "無法載入訊息");
      }
    } catch (err) {
      console.error(err);
      setMsgError("訊息連線失敗，請稍後再試");
    }
  }, []);

  React.useEffect(() => {
    if (!selectedBooking) return;
    fetchMessages(selectedBooking.id);
    const interval = setInterval(() => {
      fetchMessages(selectedBooking.id);
      fetchStatus();
    }, 15000);
    return () => clearInterval(interval);
  }, [selectedBooking, fetchMessages, fetchStatus]);

  React.useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages]);

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!messageBody.trim() || !selectedBooking) return;
    setSendingMsg(true);
    setMsgError("");
    try {
      const res = await fetch(`/api/consultation/${selectedBooking.id}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ body: messageBody }),
      });
      if (!res.ok) {
        const d = await res.json();
        throw new Error(d.message || "發送失敗");
      }
      setMessageBody("");
      fetchMessages(selectedBooking.id);
      fetchStatus();
    } catch (err: any) {
      setMsgError(err.message || "網路錯誤");
    } finally {
      setSendingMsg(false);
    }
  };

  const handleUrlSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!websiteUrl) {
      setUrlError("請填寫官方網站網址");
      return;
    }
    try {
      const parsed = new URL(websiteUrl);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
        throw new Error("invalid protocol");
      }
    } catch {
      setUrlError("請輸入有效的網址 (需包含 http:// 或 https://)");
      return;
    }

    setUrlError("");

    if (urlModalIntent === "free_30min") {
      await doFreeClaim(websiteUrl);
    } else if (urlModalIntent) {
      if (airwallexAvailable) {
        setGatewayPlan({ planType: urlModalIntent, url: websiteUrl });
      } else {
        await doCheckout(urlModalIntent, websiteUrl, "stripe");
      }
    }
    setUrlModalIntent(null);
  };

  const doFreeClaim = async (url: string) => {
    setFreeLoading(true);
    try {
      const res = await fetch("/api/consultation/free", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ officialWebsiteUrl: url })
      });
      const data = await res.json();
      if (res.ok) {
        setSuccessMessage(data.message || "預約成功！");
        setHasUsedFree(true);
        setActiveTab("bookings");
        fetchStatus();
      } else {
        alert(data.message || "操作失敗");
      }
    } catch {
      alert("網路錯誤，請重試");
    } finally {
      setFreeLoading(false);
    }
  };

  const doCheckout = async (planType: string, url: string, gateway: "stripe" | "airwallex") => {
    setGatewayPlan(null);
    setCheckoutLoading(planType);
    const endpoint = gateway === "airwallex"
      ? "/api/airwallex/consultation-checkout"
      : "/api/stripe/consultation-checkout";
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ planType, officialWebsiteUrl: url }),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.message || "建立付款連結失敗");
        return;
      }

      if (gateway === "airwallex" && data.intent_id) {
        const { init } = await import("@airwallex/components-sdk");
        const { payments } = await init({
          env: "prod",
          enabledElements: ["payments"],
        });
        if (!payments || typeof payments.redirectToCheckout !== "function") {
          throw new Error("付款元件初始化失敗，請重新整理頁面後再試");
        }
        payments.redirectToCheckout({
          intent_id: data.intent_id,
          client_secret: data.client_secret,
          currency: data.currency,
          country_code: "TW",
          successUrl: data.successUrl,
        });
      } else if (data.url) {
        window.location.href = data.url;
      }
    } catch (err) {
      alert(err instanceof Error ? err.message : "網路錯誤，請重試");
    } finally {
      setCheckoutLoading(null);
    }
  };

  const toggleService = (serviceId: number) => {
    setSelectedServiceIds((current) =>
      current.includes(serviceId)
        ? current.filter((id) => id !== serviceId)
        : [...current, serviceId],
    );
  };

  const handleServiceCheckout = async () => {
    if (selectedServiceIds.length === 0 || serviceCheckoutLoading) return;

    setServiceCheckoutLoading(true);
    setServiceError("");
    try {
      const response = await fetch("/api/services/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ serviceIds: selectedServiceIds }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(data?.message || "無法建立信用卡付款");
      }
      if (!data?.checkoutUrl) {
        throw new Error("付款連結尚未建立，請稍後再試");
      }
      window.location.assign(data.checkoutUrl);
    } catch (err) {
      setServiceError(err instanceof Error ? err.message : "付款失敗，請稍後再試");
      setServiceCheckoutLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (selectedBooking) {
    // Current booking might be updated by polling status
    const currentBooking = bookings.find(b => b.id === selectedBooking.id) || selectedBooking;

    return (
      <div>
        <button
          onClick={() => setSelectedBooking(null)}
          className="flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground mb-6"
          data-testid="button-back-to-list"
        >
          <ArrowLeft className="w-4 h-4" /> 返回我的預約
        </button>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-1 space-y-4">
            <div className="p-5 rounded-2xl border border-border bg-white shadow-sm">
              <h3 className="font-bold text-lg mb-4 text-foreground">預約資訊</h3>
              <div className="space-y-4 text-sm">
                <div>
                  <p className="text-muted-foreground mb-1 text-xs uppercase tracking-wider font-bold">方案</p>
                  <p className="font-medium text-foreground">{planLabels[currentBooking.planType] || currentBooking.planType}</p>
                </div>
                <div>
                  <p className="text-muted-foreground mb-1 text-xs uppercase tracking-wider font-bold">狀態</p>
                  <span className={cn("inline-block px-2.5 py-1 rounded-lg text-xs font-bold", statusColors[currentBooking.status] || "bg-gray-100 text-gray-600")}>
                    {currentBooking.planType === "free_30min" && currentBooking.status === "pending" ? "待確認" : (statusLabels[currentBooking.status] || currentBooking.status)}
                  </span>
                  {currentBooking.communicationStatus && (
                    <p className="mt-2 text-xs font-bold text-primary" data-testid="text-communication-status">
                      {studentCommunicationLabels[currentBooking.communicationStatus] || currentBooking.communicationStatus}
                    </p>
                  )}
                </div>
                {currentBooking.officialWebsiteUrl && (
                  <div>
                    <p className="text-muted-foreground mb-1 text-xs uppercase tracking-wider font-bold">網站</p>
                    <a href={currentBooking.officialWebsiteUrl} target="_blank" rel="noreferrer" className="text-primary hover:underline break-all font-medium">
                      {currentBooking.officialWebsiteUrl}
                    </a>
                  </div>
                )}
                {currentBooking.confirmedStartAt && (
                  <div>
                    <p className="text-muted-foreground mb-1 text-xs uppercase tracking-wider font-bold">確認時間</p>
                    <p className="font-medium text-foreground">
                      {new Date(currentBooking.confirmedStartAt).toLocaleString("zh-TW", {
                        timeZone: currentBooking.confirmedTimezone || "Asia/Taipei",
                      })}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {currentBooking.confirmedTimezone || "Asia/Taipei"}
                    </p>
                  </div>
                )}
                {currentBooking.confirmedDurationMinutes && (
                  <div>
                    <p className="text-muted-foreground mb-1 text-xs uppercase tracking-wider font-bold">諮詢時長</p>
                    <p className="font-medium text-foreground">{currentBooking.confirmedDurationMinutes} 分鐘</p>
                  </div>
                )}
                {currentBooking.meetingUrl && (
                  <div>
                    <p className="text-muted-foreground mb-1 text-xs uppercase tracking-wider font-bold">會議連結</p>
                    <a href={currentBooking.meetingUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary/10 text-primary font-bold hover:bg-primary/20 transition-colors break-all">
                      <Video className="w-4 h-4 flex-shrink-0" /> 點此加入會議
                    </a>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="lg:col-span-2 flex flex-col h-[600px] border border-border rounded-2xl bg-white shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-border bg-muted/30">
              <h3 className="font-bold text-foreground">收件夾</h3>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-5 bg-slate-50/50">
              {messages.length === 0 ? (
                <div className="h-full flex items-center justify-center text-muted-foreground text-sm font-medium">
                  目前沒有訊息，請在下方留言給老師。
                </div>
              ) : (
                messages.map((m) => {
                  const isMe = m.senderType === "student";
                  const isSystem = m.senderType === "system";

                  if (isSystem) {
                    return (
                       <div key={m.id} className="flex justify-center my-6">
                         <span className="bg-muted border border-border px-4 py-1.5 rounded-full text-xs font-bold text-muted-foreground shadow-sm">
                           {m.body}
                         </span>
                       </div>
                    );
                  }

                  return (
                    <div key={m.id} className={cn("flex flex-col max-w-[85%]", isMe ? "ml-auto items-end" : "mr-auto items-start")}>
                      <div className="text-[11px] text-muted-foreground/80 mb-1.5 px-1 font-bold">
                        {isMe ? "你" : m.senderName || "老師"} • {new Date(m.createdAt).toLocaleTimeString("zh-TW", { hour: '2-digit', minute: '2-digit' })}
                      </div>
                      <div className={cn(
                        "px-4 py-3 rounded-2xl whitespace-pre-wrap text-sm shadow-sm",
                        isMe
                          ? "bg-primary text-white rounded-br-sm shadow-primary/20"
                          : "bg-white border border-border text-foreground rounded-bl-sm font-medium"
                      )}>
                        {m.body}
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={messagesEndRef} />
            </div>

            <div className="p-4 border-t border-border bg-white">
              {msgError && <div className="text-destructive text-xs mb-2 px-1 font-bold">{msgError}</div>}
              <form onSubmit={handleSendMessage} className="flex gap-3">
                <textarea
                  value={messageBody}
                  onChange={(e) => setMessageBody(e.target.value)}
                  placeholder="輸入訊息..."
                  disabled={sendingMsg || currentBooking.status === "cancelled"}
                  maxLength={5000}
                  rows={2}
                  data-testid="input-chat-message"
                  className="flex-1 px-4 py-3 rounded-xl border border-input bg-muted/20 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all disabled:opacity-50 resize-none"
                />
                <button
                  type="submit"
                  disabled={sendingMsg || !messageBody.trim() || currentBooking.status === "cancelled"}
                  data-testid="button-chat-send"
                  className="px-6 py-3 bg-primary text-white rounded-xl text-sm font-bold hover:bg-primary/90 disabled:opacity-50 transition-colors shadow-sm shadow-primary/20"
                >
                  {sendingMsg ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : "發送"}
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div>
      {pageError && (
        <div className="mb-6 rounded-xl border border-destructive/20 bg-destructive/10 px-4 py-3 text-sm font-bold text-destructive" role="alert">
          {pageError}
        </div>
      )}
      <div className="mb-8">
        <h1 className="text-2xl sm:text-3xl font-display font-bold text-foreground">小安老師一對一預約</h1>
        <OptionalServiceNotice />
        <p className="text-sm font-medium text-muted-foreground mt-1">
          預約 Andy 小安老師的一對一諮詢服務。所有內容都可以詢問，包括：定位釐清、網站問題、商業診斷、營運方式、企業轉型、企業補助、行銷廣告、品牌經營、IP 打造
        </p>
      </div>

      <div
        className="mb-8 inline-flex w-full sm:w-auto rounded-2xl border border-border bg-muted/40 p-1.5 shadow-sm"
        role="tablist"
        aria-label="一對一預約頁面"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "appointment"}
          onClick={() => setActiveTab("appointment")}
          className={cn(
            "flex flex-1 sm:flex-none items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-bold transition-all",
            activeTab === "appointment"
              ? "bg-white text-primary shadow-sm"
              : "text-muted-foreground hover:text-foreground",
          )}
          data-testid="tab-consultation-services"
        >
          <Sparkles className="w-4 h-4" />
          預約服務
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "addons"}
          onClick={() => setActiveTab("addons")}
          className={cn(
            "flex flex-1 sm:flex-none items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-bold transition-all",
            activeTab === "addons"
              ? "bg-white text-primary shadow-sm"
              : "text-muted-foreground hover:text-foreground",
          )}
          data-testid="tab-service-addons"
        >
          <ShoppingBag className="w-4 h-4" />
          加購服務
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "bookings"}
          onClick={() => setActiveTab("bookings")}
          className={cn(
            "flex flex-1 sm:flex-none items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-bold transition-all",
            activeTab === "bookings"
              ? "bg-white text-primary shadow-sm"
              : "text-muted-foreground hover:text-foreground",
          )}
          data-testid="tab-my-bookings"
        >
          <MessageCircle className="w-4 h-4" />
          我的預約
          {bookings.reduce((total, booking) => total + (booking.unreadCount || 0), 0) > 0 && (
            <span className="min-w-5 h-5 px-1.5 inline-flex items-center justify-center rounded-full bg-primary text-white text-[11px]">
              {bookings.reduce((total, booking) => total + (booking.unreadCount || 0), 0)}
            </span>
          )}
        </button>
      </div>

      {paymentStatus === "success" && activeTab !== "addons" && !commerceSessionId && (
        <div className="mb-6 p-4 rounded-2xl bg-green-50 border border-green-200 text-green-700 text-sm font-bold shadow-sm">
          付款成功！感謝您的購買，請在「我的預約」中與老師聯繫安排時間。
        </div>
      )}
      {paymentStatus === "cancel" && (
        <div className="mb-6 p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-700 text-sm font-bold shadow-sm">
          付款已取消，您可以隨時重新選購方案。
        </div>
      )}
      {successMessage && (
        <div className="mb-6 p-4 rounded-2xl bg-green-50 border border-green-200 text-green-700 text-sm font-bold shadow-sm">
          {successMessage}
        </div>
      )}

      {activeTab === "appointment" && (
      <>
      <div className="mb-8 p-6 rounded-2xl bg-gradient-to-r from-primary/5 to-secondary/5 border border-primary/10 shadow-sm">
        <div className="flex flex-col md:flex-row items-start gap-5">
          <div className="w-14 h-14 rounded-2xl bg-primary/10 flex items-center justify-center flex-shrink-0">
            <Gift className="w-7 h-7 text-primary" />
          </div>
          <div className="flex-1">
            <h2 className="text-lg font-bold text-foreground mb-1">免費 30 分鐘諮詢</h2>
            <p className="text-sm font-medium text-muted-foreground mb-3 leading-relaxed">
              每位學員享有一次免費 30 分鐘諮詢機會，預約後請在系統內收件夾與老師安排時間。
            </p>
            <ul className="text-sm font-medium text-muted-foreground space-y-2 mb-5">
              <li className="flex items-start gap-2">
                <Search className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
                <span>網站 SEO 健檢：幫你檢測網站的 SEO 狀況並給出優化建議</span>
              </li>
              <li className="flex items-start gap-2">
                <UserCheck className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
                <span>Bug 修復協助：幫你找出並修復網站問題</span>
              </li>
              <li className="flex items-start gap-2">
                <Globe className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
                <span>商業定位與規劃：聊聊你的項目方向、商業定位與網站規劃</span>
              </li>
            </ul>

            {hasUsedFree ? (
              (() => {
                const freeBooking = bookings.find((b) => b.planType === "free_30min" && b.status !== "cancelled");
                if (freeBooking?.status === "pending") {
                  return (
                    <div className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-50 text-sm text-amber-700 font-bold border border-amber-200">
                      <Clock className="w-4 h-4" />
                      已送出申請，等待老師確認中
                    </div>
                  );
                }
                return (
                  <div className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-green-50 text-sm text-green-700 font-bold border border-green-200">
                    <Check className="w-4 h-4" />
                    已使用免費諮詢額度
                  </div>
                );
              })()
            ) : (
              <div>
                <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-sm text-amber-800 mb-4 font-bold">
                  這 30 分鐘是針對您課程內容去做更多行銷的講解跟討論方案，建議先學完課程再預約呦！
                </div>
                {!freeEligible && (
                  <div className="flex items-start gap-2 text-sm font-medium text-muted-foreground mb-4 bg-muted/50 p-3 rounded-xl border border-border">
                    <Lock className="w-4 h-4 mt-0.5 flex-shrink-0 text-amber-600" />
                    <span>
                      請先看完「AI 創業家」課程第 {freeRequiredLesson} 堂後，即可預約免費諮詢。
                    </span>
                  </div>
                )}
                <button
                  onClick={() => {
                    setUrlModalIntent("free_30min");
                    setWebsiteUrl("");
                    setUrlError("");
                  }}
                  disabled={freeLoading || !freeEligible}
                  data-testid="button-claim-free"
                  className={cn(
                    "inline-flex items-center gap-2 px-6 py-3 rounded-xl font-bold text-sm transition-all shadow-sm",
                    freeEligible
                      ? "bg-primary text-white hover:bg-primary/90 hover:shadow-md hover:shadow-primary/20 disabled:opacity-50"
                      : "bg-muted text-muted-foreground cursor-not-allowed border border-border"
                  )}
                >
                  {freeLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : freeEligible ? (
                    <Sparkles className="w-4 h-4" />
                  ) : (
                    <Lock className="w-4 h-4" />
                  )}
                  預約免費諮詢
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="mb-8 rounded-2xl border border-border bg-white overflow-hidden shadow-sm">
        <div className="px-6 py-5 bg-muted/30 border-b border-border">
          <h2 className="text-lg font-bold text-foreground">為什麼需要一對一預約服務？</h2>
          <p className="text-sm font-medium text-muted-foreground mt-1">課程教的是通用方法，但每個人的狀況不同。以下情況適合預約：</p>
        </div>
        <div className="p-6 space-y-6">
          <div className="flex gap-4">
            <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0">
              <Video className="w-6 h-6 text-primary" />
            </div>
            <div>
              <h3 className="font-bold text-foreground mb-2">視訊陪跑 / 深度檢測</h3>
              <ul className="text-sm font-medium text-muted-foreground space-y-2">
                <li className="flex items-start gap-2">
                  <Check className="w-4 h-4 text-green-500 mt-0.5 flex-shrink-0" />
                  <span>需要小安老師一對一視訊，帶著你一起把事情做好</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="w-4 h-4 text-green-500 mt-0.5 flex-shrink-0" />
                  <span>需要老師幫你做更深入的檢測，例如 SEO 專項檢測、網站體檢等</span>
                </li>
              </ul>
            </div>
          </div>

          <div className="flex gap-4">
            <div className="w-12 h-12 rounded-xl bg-secondary/10 flex items-center justify-center flex-shrink-0">
              <Lock className="w-6 h-6 text-secondary" />
            </div>
            <div>
              <h3 className="font-bold text-foreground mb-2">專屬預約的私人時間</h3>
              <ul className="text-sm font-medium text-muted-foreground space-y-2">
                <li className="flex items-start gap-2">
                  <Check className="w-4 h-4 text-green-500 mt-0.5 flex-shrink-0" />
                  <span>這是私下預約的專屬時間，不是透過交流群的公開回覆</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="w-4 h-4 text-green-500 mt-0.5 flex-shrink-0" />
                  <span>也不是透過一般的文字訊息回覆，而是老師為你安排的完整時段</span>
                </li>
              </ul>
            </div>
          </div>

          <div className="rounded-xl bg-muted border border-border px-5 py-4 text-sm font-medium text-muted-foreground">
            <p className="font-bold text-foreground mb-1 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-primary" /> 關於收費方式
            </p>
            <p className="leading-relaxed">
              以下方案皆為<strong className="text-foreground font-bold">線上服務</strong>價格。如需<strong className="text-foreground font-bold">實體服務</strong>（面對面諮詢），費用將另外計算，並會產生額外的車馬費，詳情請透過諮詢收件夾與老師確認。
            </p>
          </div>
        </div>
      </div>

      <h2 className="text-xl font-display font-bold text-foreground mb-5">付費諮詢方案</h2>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 mb-8">
        {PLANS.map((plan) => (
          <div
            key={plan.key}
            className={cn(
              "relative p-6 rounded-2xl border bg-white transition-all hover:shadow-xl hover:-translate-y-1 duration-300 flex flex-col",
              plan.popular ? "border-primary shadow-lg shadow-primary/5 ring-1 ring-primary/20" : "border-border shadow-sm",
              plan.isEnterprise && "md:col-span-2 lg:col-span-3"
            )}
          >
            {plan.popular && (
              <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-4 py-1 rounded-full bg-primary text-white text-xs font-bold shadow-md shadow-primary/20">
                最受歡迎
              </div>
            )}

            <div className="flex items-center gap-3 mb-3">
              {plan.isEnterprise ? (
                <div className="p-2 rounded-lg bg-amber-50 text-amber-500">
                  <Crown className="w-5 h-5" />
                </div>
              ) : (
                <div className="p-2 rounded-lg bg-primary/10 text-primary">
                  <Clock className="w-5 h-5" />
                </div>
              )}
              <h3 className="font-bold text-lg text-foreground">{plan.name}</h3>
            </div>

            <div className="text-sm font-bold text-primary mb-4">{plan.hours}</div>

            <div className="mb-4">
              {plan.originalPrice && (
                <span className="text-sm font-bold text-muted-foreground line-through mr-2">
                  NT$ {plan.originalPrice.toLocaleString()}
                </span>
              )}
              <span className="text-3xl font-display font-bold text-foreground tracking-tight">
                NT$ {plan.price.toLocaleString()}
              </span>
              {plan.isEnterprise && <span className="text-sm font-bold text-muted-foreground"> /月</span>}
            </div>

            <p className="text-sm font-medium text-muted-foreground mb-6 h-10">{plan.description}</p>

            <ul className={cn("space-y-3 mb-8 flex-1", plan.isEnterprise && "grid grid-cols-2 gap-3 space-y-0")}>
              {plan.features.map((f, i) => (
                <li key={i} className="flex items-start gap-2 text-sm text-foreground font-bold">
                  <Check className="w-4 h-4 text-green-500 flex-shrink-0 mt-0.5" />
                  <span>{f}</span>
                </li>
              ))}
            </ul>

            <button
              onClick={() => {
                setUrlModalIntent(plan.key);
                setWebsiteUrl("");
                setUrlError("");
              }}
              disabled={checkoutLoading === plan.key}
              data-testid={`button-buy-plan-${plan.key}`}
              className={cn(
                "w-full inline-flex items-center justify-center gap-2 px-4 py-3.5 rounded-xl font-bold text-sm transition-all disabled:opacity-50",
                plan.popular
                  ? "bg-primary text-white hover:bg-primary/90 shadow-md shadow-primary/20 hover:shadow-lg hover:shadow-primary/30"
                  : plan.isEnterprise
                    ? "bg-amber-500 text-white hover:bg-amber-600 shadow-md shadow-amber-500/20"
                    : "bg-muted text-foreground hover:bg-muted/80 border border-border"
              )}
            >
              {checkoutLoading === plan.key ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <>
                  立即購買
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </div>
        ))}
      </div>

      <div className="p-5 rounded-2xl bg-blue-50 border border-blue-200 text-sm text-blue-800 mb-8 shadow-sm flex items-start gap-3">
        <MessageCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
        <div>
          <p className="font-bold mb-1 text-base">購買後請透過系統收件夾聯繫安排時間</p>
          <p className="text-blue-700/80 font-bold">
            付款完成後，系統會自動記錄您的購買。請切換至上方「我的預約」，點擊預約進入對話並安排時段。
          </p>
        </div>
      </div>
      </>
      )}

      {activeTab === "addons" && (
        <div role="tabpanel" aria-label="加購服務" className="space-y-8">
          <div>
            <h2 className="text-xl font-display font-bold text-foreground">加購服務</h2>
            <p className="mt-1 text-sm font-medium text-muted-foreground">
              選擇需要的加購服務，以 Stripe 信用卡安全付款。付款完成後可在下方查看服務進度。
            </p>
          </div>

          {commerceSessionId && (
            <div
              className={cn(
                "rounded-2xl border p-4 text-sm font-bold shadow-sm",
                commerceStatus?.status === "paid"
                  ? "border-green-200 bg-green-50 text-green-800"
                  : commerceStatus?.status === "failed" || commerceStatus?.status === "refunded"
                    ? "border-destructive/20 bg-destructive/10 text-destructive"
                    : "border-blue-200 bg-blue-50 text-blue-800",
              )}
              role="status"
              data-testid="commerce-checkout-status"
            >
              {commerceStatus?.status === "paid" ? (
                <>付款已確認，您的加購服務已更新到下方購買紀錄。</>
              ) : commerceStatus?.status === "failed" ? (
                <>付款未完成，您的信用卡尚未被成功扣款。您可以重新選擇服務並付款。</>
              ) : commerceStatus?.status === "refunded" ? (
                <>這筆付款已退款，服務不會列入可履約項目。</>
              ) : (
                <>
                  <span>{commercePollingExhausted ? "付款仍在確認中，請稍後重新確認。" : "正在向付款系統確認信用卡付款，請勿重複購買。"}</span>
                  {commerceStatusError && <span className="mt-1 block text-destructive">{commerceStatusError}</span>}
                  {(commerceStatusError || commercePollingExhausted) && (
                    <button
                      type="button"
                      onClick={() => setCommerceRetry((attempt) => attempt + 1)}
                      className="mt-3 inline-flex rounded-lg border border-current px-3 py-1.5 text-xs font-bold hover:bg-white/50"
                      data-testid="button-retry-commerce-status"
                    >
                      重新確認付款
                    </button>
                  )}
                </>
              )}
            </div>
          )}

          {serviceError && (
            <div className="rounded-xl border border-destructive/20 bg-destructive/10 px-4 py-3 text-sm font-bold text-destructive" role="alert">
              {serviceError}
            </div>
          )}

          {serviceLoading ? (
            <div className="flex items-center justify-center py-14">
              <Loader2 className="h-7 w-7 animate-spin text-primary" />
            </div>
          ) : catalogue.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border bg-muted/20 px-6 py-12 text-center">
              <ShoppingBag className="mx-auto mb-3 h-8 w-8 text-muted-foreground" />
              <h3 className="font-bold text-foreground">目前沒有可加購的服務</h3>
              <p className="mt-2 text-sm font-medium text-muted-foreground">新的服務上架後會顯示在這裡。</p>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {catalogue.map((service) => {
                  const selected = selectedServiceIds.includes(service.id);
                  return (
                    <article
                      key={service.id}
                      className={cn(
                        "flex flex-col rounded-2xl border bg-white p-5 shadow-sm transition-colors",
                        selected ? "border-primary ring-1 ring-primary/20" : "border-border",
                      )}
                      data-testid={`card-service-${service.id}`}
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <h3 className="text-lg font-bold text-foreground">{service.name}</h3>
                          {service.description && (
                            <p className="mt-2 whitespace-pre-wrap text-sm font-medium leading-relaxed text-muted-foreground">
                              {service.description}
                            </p>
                          )}
                        </div>
                        <span className="shrink-0 text-lg font-bold text-foreground">
                          {formatServicePrice(service.price, service.currency)}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => toggleService(service.id)}
                        className={cn(
                          "mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-bold transition-colors",
                          selected
                            ? "bg-primary text-white hover:bg-primary/90"
                            : "border border-border bg-muted/40 text-foreground hover:bg-muted",
                        )}
                        data-testid={`button-toggle-service-${service.id}`}
                      >
                        {selected ? <Minus className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                        {selected ? "從清單移除" : "加入購買清單"}
                      </button>
                    </article>
                  );
                })}
              </div>

              {selectedServiceIds.length > 0 && (() => {
                const selectedServices = catalogue.filter((service) => selectedServiceIds.includes(service.id));
                const currency = selectedServices[0]?.currency;
                const sameCurrency = selectedServices.every((service) => service.currency === currency);
                const total = selectedServices.reduce((sum, service) => sum + service.price, 0);
                return (
                  <div className="sticky bottom-4 z-10 rounded-2xl border border-primary/20 bg-white/95 p-5 shadow-lg backdrop-blur">
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <p className="font-bold text-foreground">已選 {selectedServices.length} 項服務</p>
                        <p className="mt-1 text-sm font-medium text-muted-foreground">
                          {sameCurrency ? `合計 ${formatServicePrice(total, currency || "TWD")}` : "服務必須使用相同幣別才能一起付款"}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={handleServiceCheckout}
                        disabled={!sameCurrency || serviceCheckoutLoading || !user}
                        className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-bold text-white shadow-sm transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
                        data-testid="button-checkout-services"
                      >
                        {serviceCheckoutLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <CreditCard className="h-4 w-4" />}
                        {serviceCheckoutLoading ? "正在前往付款…" : "使用信用卡付款（Stripe）"}
                      </button>
                    </div>
                  </div>
                );
              })()}
            </>
          )}

          <section className="rounded-2xl border border-border bg-white p-6 shadow-sm">
            <div className="mb-5 flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
                <PackageCheck className="h-5 w-5 text-primary" />
              </div>
              <div>
                <h2 className="font-bold text-foreground">我的加購服務</h2>
                <p className="text-sm font-medium text-muted-foreground">付款後的服務與目前處理狀態。</p>
              </div>
            </div>
            {serviceLoading ? null : purchases.length === 0 ? (
              <p className="rounded-xl bg-muted/40 px-4 py-5 text-sm font-medium text-muted-foreground">您尚未購買任何加購服務。</p>
            ) : (
              <div className="divide-y divide-border">
                {purchases.map((purchase) => {
                  const status = servicePurchaseStatus[purchase.status] || {
                    label: purchase.status,
                    className: "bg-muted text-muted-foreground",
                  };
                  return (
                    <div key={purchase.id} className="flex flex-col gap-2 py-4 sm:flex-row sm:items-center sm:justify-between" data-testid={`service-purchase-${purchase.id}`}>
                      <div>
                        <p className="font-bold text-foreground">{purchase.serviceName}</p>
                        <p className="mt-1 text-xs font-medium text-muted-foreground">
                          購買於 {new Date(purchase.purchasedAt).toLocaleString("zh-TW")} · 訂單 {purchase.orderId}
                        </p>
                      </div>
                      <span className={cn("w-fit rounded-lg px-2.5 py-1 text-xs font-bold", status.className)}>{status.label}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <section className="border-t border-border pt-8">
            <CreditTopup embedded />
          </section>
        </div>
      )}

      {activeTab === "bookings" && (
        <div role="tabpanel" aria-label="我的預約">
          <div className="mb-6">
            <h2 className="text-xl font-display font-bold text-foreground">我的預約</h2>
            <p className="text-sm font-medium text-muted-foreground mt-1">
              查看預約狀態、老師回覆與已確認的會議資訊。
            </p>
          </div>

          {bookings.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {bookings.map((b) => (
              <div
                key={b.id}
                className="p-5 border border-border rounded-2xl bg-white hover:border-primary/40 hover:shadow-md transition-all flex flex-col cursor-pointer group"
                onClick={() => setSelectedBooking(b)}
                data-testid={`card-booking-${b.id}`}
              >
                <div className="flex justify-between items-start mb-4">
                  <div>
                    <h3 className="font-bold text-lg text-foreground mb-1">{planLabels[b.planType] || b.planType}</h3>
                    <p className="text-xs font-bold text-muted-foreground">{new Date(b.createdAt).toLocaleString("zh-TW")}</p>
                  </div>
                  <span className={cn("px-3 py-1 rounded-xl text-xs font-bold", statusColors[b.status] || "bg-gray-100 text-gray-600")}>
                    {b.planType === "free_30min" && b.status === "pending" ? "待確認" : (statusLabels[b.status] || b.status)}
                  </span>
                </div>

                {b.unreadCount && b.unreadCount > 0 ? (
                  <div className="mb-4">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-white bg-primary px-2.5 py-1 rounded-lg shadow-sm">
                      <MessageCircle className="w-3 h-3" />
                      {b.unreadCount} 則新訊息
                    </span>
                  </div>
                ) : null}

                {b.communicationStatus && (
                  <p className="mb-3 text-xs font-bold text-muted-foreground">
                    {studentCommunicationLabels[b.communicationStatus] || b.communicationStatus}
                  </p>
                )}

                <div className="mt-auto pt-4 flex items-center text-sm text-primary font-bold gap-1.5 group-hover:gap-2 transition-all">
                  查看對話與詳情 <ArrowRight className="w-4 h-4" />
                </div>
              </div>
            ))}
          </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-border bg-muted/20 px-6 py-14 text-center">
              <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-primary/10 flex items-center justify-center">
                <MessageCircle className="w-7 h-7 text-primary" />
              </div>
              <h3 className="font-bold text-foreground mb-2">目前還沒有預約</h3>
              <p className="text-sm font-medium text-muted-foreground mb-5">
                完成預約後，就能在這裡和老師聯繫、安排時間。
              </p>
              <button
                type="button"
                onClick={() => setActiveTab("appointment")}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-white text-sm font-bold hover:bg-primary/90 transition-colors"
              >
                前往預約服務
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      )}

      {urlModalIntent && (
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
          onClick={() => setUrlModalIntent(null)}
        >
          <div
            className="bg-card rounded-2xl border border-border shadow-2xl p-7 max-w-md w-full relative"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setUrlModalIntent(null)}
              className="absolute top-5 right-5 text-muted-foreground hover:text-foreground transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
            <h3 className="text-xl font-display font-bold text-foreground mb-2">
              {urlModalIntent === "free_30min" ? "預約免費諮詢" : "確認購買方案"}
            </h3>
            <p className="text-sm font-bold text-muted-foreground mb-6">
              {PLANS.find((p) => p.key === urlModalIntent)?.name || (urlModalIntent === "free_30min" ? "免費 30 分鐘" : urlModalIntent)}
            </p>

            <form onSubmit={handleUrlSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-bold text-foreground mb-2">
                  官方網站網址 <span className="text-destructive">*</span>
                </label>
                <input
                  type="url"
                  value={websiteUrl}
                  onChange={(e) => setWebsiteUrl(e.target.value)}
                  placeholder="https://yourwebsite.com"
                  maxLength={2000}
                  data-testid="input-website-url"
                  className={cn(
                    "w-full px-4 py-3 rounded-xl border bg-white text-sm font-medium focus:outline-none focus:ring-2 focus:border-primary transition-all",
                    urlError ? "border-destructive focus:ring-destructive/20" : "border-input focus:ring-primary/20"
                  )}
                  required
                />
                {urlError ? (
                  <p className="text-xs font-bold text-destructive mt-2">{urlError}</p>
                ) : (
                  <p className="text-xs font-bold text-muted-foreground mt-2">
                    老師將於諮詢前瀏覽您的網站，以提供更好的建議。
                  </p>
                )}
              </div>

              <div className="pt-4">
                <button
                  type="submit"
                  data-testid="button-submit-url"
                  className="w-full py-3.5 rounded-xl bg-primary text-white font-bold text-sm hover:bg-primary/90 shadow-md shadow-primary/20 transition-all"
                >
                  繼續
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {gatewayPlan && (
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
          onClick={() => setGatewayPlan(null)}
        >
          <div
            className="bg-card rounded-2xl border border-border shadow-2xl p-7 max-w-md w-full relative"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setGatewayPlan(null)}
              className="absolute top-5 right-5 text-muted-foreground hover:text-foreground transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
            <h3 className="text-xl font-display font-bold text-foreground mb-2 text-center">選擇付款方式</h3>
            <p className="text-sm font-bold text-muted-foreground text-center mb-6">
              {PLANS.find((p) => p.key === gatewayPlan.planType)?.name || gatewayPlan.planType}
            </p>

            <div className="space-y-4">
              <button
                onClick={() => doCheckout(gatewayPlan.planType, gatewayPlan.url, "stripe")}
                data-testid="button-pay-stripe"
                className="w-full flex items-center gap-4 p-5 rounded-2xl border-2 border-primary/20 hover:border-primary bg-white shadow-sm hover:shadow-md transition-all group"
              >
                <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-primary to-purple-600 flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
                  <CreditCard className="w-6 h-6 text-white" />
                </div>
                <div className="text-left">
                  <p className="font-bold text-foreground text-base mb-0.5">信用卡（Stripe）</p>
                  <p className="text-xs font-bold text-muted-foreground">安全加密線上刷卡</p>
                </div>
              </button>

              <button
                onClick={() => doCheckout(gatewayPlan.planType, gatewayPlan.url, "airwallex")}
                data-testid="button-pay-airwallex"
                className="w-full flex items-center gap-4 p-5 rounded-2xl border-2 border-blue-500/20 hover:border-blue-500 bg-white shadow-sm hover:shadow-md transition-all group"
              >
                <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-blue-500 to-cyan-500 flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
                  <Globe className="w-6 h-6 text-white" />
                </div>
                <div className="text-left">
                  <p className="font-bold text-foreground text-base mb-0.5">國際付款（Airwallex）</p>
                  <p className="text-xs font-bold text-muted-foreground">多幣種、國際信用卡 / 銀聯卡</p>
                </div>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
