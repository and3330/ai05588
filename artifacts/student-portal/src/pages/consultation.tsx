import React from "react";
import { useGetMe } from "@workspace/api-client-react";
import { Loader2, Gift, Clock, Check, Crown, Sparkles, MessageCircle, ArrowRight, CreditCard, Globe, X, Video, Search, UserCheck, Lock } from "lucide-react";
import { cn } from "@/lib/utils";
import { OptionalServiceNotice } from "@/components/ui/optional-service-notice";

interface Booking {
  id: number;
  planType: string;
  amount: number;
  status: string;
  createdAt: string;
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
          <h1 className="text-2xl font-bold text-foreground mb-3">1-on-1 Mentor Consultations are Full-only</h1>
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
  const [loading, setLoading] = React.useState(true);
  const [hasUsedFree, setHasUsedFree] = React.useState(false);
  const [freeEligible, setFreeEligible] = React.useState(false);
  const [freeRequiredLesson, setFreeRequiredLesson] = React.useState(14);
  const [bookings, setBookings] = React.useState<Booking[]>([]);
  const [freeLoading, setFreeLoading] = React.useState(false);
  const [checkoutLoading, setCheckoutLoading] = React.useState<string | null>(null);
  const [successMessage, setSuccessMessage] = React.useState("");
  const [airwallexAvailable, setAirwallexAvailable] = React.useState(false);
  const [gatewayPlan, setGatewayPlan] = React.useState<string | null>(null);

  const params = new URLSearchParams(window.location.search);
  const paymentStatus = params.get("payment");

  const fetchStatus = React.useCallback(async () => {
    try {
      const res = await fetch("/api/consultation/status", { credentials: "include" });
      if (res.ok) {
        const data = await res.json();
        setHasUsedFree(data.hasUsedFree);
        setBookings(data.bookings);
        setFreeEligible(!!data.freeEligible);
        if (typeof data.freeRequiredLesson === "number") setFreeRequiredLesson(data.freeRequiredLesson);
      }
    } catch (err) {
      console.error(err);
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

  const handleFreeClaim = async () => {
    setFreeLoading(true);
    try {
      const res = await fetch("/api/consultation/free", {
        method: "POST",
        credentials: "include",
      });
      const data = await res.json();
      if (res.ok) {
        setSuccessMessage(data.message);
        setHasUsedFree(true);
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

  const handleCheckout = async (planType: string) => {
    if (airwallexAvailable) {
      setGatewayPlan(planType);
      return;
    }
    await doCheckout(planType, "stripe");
  };

  const doCheckout = async (planType: string, gateway: "stripe" | "airwallex") => {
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
        body: JSON.stringify({ planType }),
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

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-2xl font-display font-bold text-foreground">小安老師一對一預約</h1>
        <OptionalServiceNotice />
        <p className="text-sm text-muted-foreground mt-1">
          預約 Andy 小安老師的一對一諮詢服務。所有內容都可以詢問，包括：定位釐清、網站問題、商業診斷、營運方式、企業轉型、企業補助、行銷廣告、品牌經營、IP 打造
        </p>
      </div>

      {paymentStatus === "success" && (
        <div className="mb-6 p-4 rounded-2xl bg-green-50 border border-green-200 text-green-700 text-sm">
          付款成功！感謝您的購買，請透過 LINE 與老師聯繫安排諮詢時間。
        </div>
      )}
      {paymentStatus === "cancel" && (
        <div className="mb-6 p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-700 text-sm">
          付款已取消，您可以隨時重新選購方案。
        </div>
      )}
      {successMessage && (
        <div className="mb-6 p-4 rounded-2xl bg-green-50 border border-green-200 text-green-700 text-sm">
          {successMessage}
        </div>
      )}

      <div className="mb-8 p-6 rounded-2xl bg-gradient-to-r from-primary/5 to-secondary/5 border border-primary/10">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-2xl bg-primary/10 flex items-center justify-center flex-shrink-0">
            <Gift className="w-6 h-6 text-primary" />
          </div>
          <div className="flex-1">
            <h2 className="text-lg font-bold text-foreground mb-1">免費 30 分鐘諮詢</h2>
            <p className="text-sm text-muted-foreground mb-2">
              每位學員享有一次免費 30 分鐘諮詢機會，預約後請透過 LINE 與老師安排時間。
            </p>
            <ul className="text-sm text-muted-foreground space-y-1 mb-3">
              <li className="flex items-start gap-2">
                <Search className="w-3.5 h-3.5 text-primary mt-0.5 flex-shrink-0" />
                網站 SEO 健檢：幫你檢測網站的 SEO 狀況並給出優化建議
              </li>
              <li className="flex items-start gap-2">
                <UserCheck className="w-3.5 h-3.5 text-primary mt-0.5 flex-shrink-0" />
                Bug 修復協助：幫你找出並修復網站問題
              </li>
              <li className="flex items-start gap-2">
                <Globe className="w-3.5 h-3.5 text-primary mt-0.5 flex-shrink-0" />
                商業定位與規劃：聊聊你的項目方向、商業定位與網站規劃
              </li>
            </ul>
            {hasUsedFree ? (
              (() => {
                const freeBooking = bookings.find((b) => b.planType === "free_30min" && b.status !== "cancelled");
                if (freeBooking?.status === "pending") {
                  return (
                    <div className="flex items-center gap-2 text-sm text-amber-600 font-medium">
                      <Clock className="w-4 h-4" />
                      已送出申請，等待老師確認中
                    </div>
                  );
                }
                return (
                  <div className="flex items-center gap-2 text-sm text-green-600 font-medium">
                    <Check className="w-4 h-4" />
                    已使用免費諮詢額度
                  </div>
                );
              })()
            ) : (
              <div>
                <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-sm text-amber-800 mb-3">
                  這 30 分鐘是針對您課程內容去做更多行銷的講解跟討論方案，建議先學完課程再預約呦！
                </div>
                {!freeEligible && (
                  <div className="flex items-start gap-2 text-sm text-muted-foreground mb-3">
                    <Lock className="w-4 h-4 mt-0.5 flex-shrink-0 text-amber-600" />
                    <span>
                      請先看完「AI 創業家」課程第 {freeRequiredLesson} 堂後，即可預約免費諮詢。
                    </span>
                  </div>
                )}
                <button
                  onClick={handleFreeClaim}
                  disabled={freeLoading || !freeEligible}
                  className={cn(
                    "inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-medium text-sm transition-colors",
                    freeEligible
                      ? "bg-primary text-white hover:bg-primary/90 disabled:opacity-50"
                      : "bg-muted text-muted-foreground cursor-not-allowed"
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

      <div className="mb-8 rounded-2xl border border-border bg-white overflow-hidden">
        <div className="px-6 py-5 bg-gradient-to-r from-primary/5 to-accent/5 border-b border-border">
          <h2 className="text-lg font-bold text-foreground">為什麼需要一對一預約服務？</h2>
          <p className="text-sm text-muted-foreground mt-1">課程教的是通用方法，但每個人的狀況不同。以下情況適合預約：</p>
        </div>
        <div className="p-6 space-y-5">
          <div className="flex gap-4">
            <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0">
              <Video className="w-5 h-5 text-primary" />
            </div>
            <div>
              <h3 className="font-bold text-foreground text-sm mb-1">視訊陪跑 / 深度檢測</h3>
              <ul className="text-sm text-muted-foreground space-y-1">
                <li className="flex items-start gap-2">
                  <Check className="w-3.5 h-3.5 text-green-500 mt-0.5 flex-shrink-0" />
                  需要小安老師一對一視訊，帶著你一起把事情做好
                </li>
                <li className="flex items-start gap-2">
                  <Check className="w-3.5 h-3.5 text-green-500 mt-0.5 flex-shrink-0" />
                  需要老師幫你做更深入的檢測，例如 SEO 專項檢測、網站體檢等
                </li>
              </ul>
            </div>
          </div>

          <div className="flex gap-4">
            <div className="w-10 h-10 rounded-xl bg-amber-500/10 flex items-center justify-center flex-shrink-0">
              <Lock className="w-5 h-5 text-amber-600" />
            </div>
            <div>
              <h3 className="font-bold text-foreground text-sm mb-1">專屬預約的私人時間</h3>
              <ul className="text-sm text-muted-foreground space-y-1">
                <li className="flex items-start gap-2">
                  <Check className="w-3.5 h-3.5 text-green-500 mt-0.5 flex-shrink-0" />
                  這是私下預約的專屬時間，不是透過交流群的公開回覆
                </li>
                <li className="flex items-start gap-2">
                  <Check className="w-3.5 h-3.5 text-green-500 mt-0.5 flex-shrink-0" />
                  也不是透過 LINE 的文字訊息回覆，而是老師為你安排的完整時段
                </li>
              </ul>
            </div>
          </div>

          <div className="rounded-xl bg-muted/50 border border-border/60 px-4 py-3 text-sm text-muted-foreground">
            <p className="font-medium text-foreground mb-1">💡 關於收費方式</p>
            <p>以下方案皆為<strong className="text-foreground">線上服務</strong>價格。如需<strong className="text-foreground">實體服務</strong>（面對面諮詢），費用將另外計算，並會產生額外的車馬費，詳情請透過 LINE 與老師確認。</p>
          </div>
        </div>
      </div>

      <h2 className="text-xl font-bold text-foreground mb-4">付費諮詢方案</h2>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-8">
        {PLANS.map((plan) => (
          <div
            key={plan.key}
            className={cn(
              "relative p-6 rounded-2xl border bg-white transition-shadow hover:shadow-lg",
              plan.popular ? "border-primary shadow-md ring-2 ring-primary/20" : "border-border",
              plan.isEnterprise && "md:col-span-2 lg:col-span-3"
            )}
          >
            {plan.popular && (
              <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-primary text-white text-xs font-bold">
                最受歡迎
              </div>
            )}

            <div className="flex items-center gap-2 mb-2">
              {plan.isEnterprise ? (
                <Crown className="w-5 h-5 text-amber-500" />
              ) : (
                <Clock className="w-5 h-5 text-primary" />
              )}
              <h3 className="font-bold text-foreground">{plan.name}</h3>
            </div>

            <div className="text-xs text-muted-foreground mb-3">{plan.hours}</div>

            <div className="mb-3">
              {plan.originalPrice && (
                <span className="text-sm text-muted-foreground line-through mr-2">
                  NT$ {plan.originalPrice.toLocaleString()}
                </span>
              )}
              <span className="text-2xl font-bold text-foreground">
                NT$ {plan.price.toLocaleString()}
              </span>
              {plan.isEnterprise && <span className="text-sm text-muted-foreground"> /月</span>}
            </div>

            <p className="text-xs text-muted-foreground mb-4">{plan.description}</p>

            <ul className={cn("space-y-2 mb-5", plan.isEnterprise && "grid grid-cols-2 gap-2 space-y-0")}>
              {plan.features.map((f, i) => (
                <li key={i} className="flex items-center gap-2 text-sm text-foreground">
                  <Check className="w-3.5 h-3.5 text-green-500 flex-shrink-0" />
                  {f}
                </li>
              ))}
            </ul>

            <button
              onClick={() => handleCheckout(plan.key)}
              disabled={checkoutLoading === plan.key}
              className={cn(
                "w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl font-medium text-sm transition-colors disabled:opacity-50",
                plan.popular
                  ? "bg-primary text-white hover:bg-primary/90"
                  : plan.isEnterprise
                    ? "bg-amber-500 text-white hover:bg-amber-600"
                    : "bg-muted text-foreground hover:bg-muted/80"
              )}
            >
              {checkoutLoading === plan.key ? (
                <Loader2 className="w-4 h-4 animate-spin" />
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

      <div className="p-4 rounded-2xl bg-blue-50 border border-blue-100 text-sm text-blue-700 mb-8">
        <div className="flex items-center gap-2 mb-1">
          <MessageCircle className="w-4 h-4" />
          <span className="font-bold">購買後請透過 LINE 聯繫安排時間</span>
        </div>
        <p className="text-blue-600 text-xs">
          付款完成後，系統會自動記錄您的購買。請加入老師的 LINE 預約諮詢時段。
        </p>
      </div>

      {bookings.length > 0 && (
        <div>
          <h2 className="text-lg font-bold text-foreground mb-4">我的諮詢記錄</h2>
          <div className="overflow-x-auto rounded-2xl border border-border bg-white">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/30">
                  <th className="text-left px-4 py-3 font-semibold">方案</th>
                  <th className="text-right px-4 py-3 font-semibold">金額</th>
                  <th className="text-center px-4 py-3 font-semibold">狀態</th>
                  <th className="text-left px-4 py-3 font-semibold">日期</th>
                </tr>
              </thead>
              <tbody>
                {bookings.map((b) => (
                  <tr key={b.id} className="border-b border-border/50">
                    <td className="px-4 py-3 font-medium">{planLabels[b.planType] || b.planType}</td>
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
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {gatewayPlan && (
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
          onClick={() => setGatewayPlan(null)}
        >
          <div
            className="bg-card rounded-2xl border border-border shadow-2xl p-6 max-w-md w-full relative"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setGatewayPlan(null)}
              className="absolute top-4 right-4 text-muted-foreground hover:text-foreground"
            >
              <X className="w-5 h-5" />
            </button>
            <h3 className="text-lg font-bold text-foreground mb-1 text-center">選擇付款方式</h3>
            <p className="text-sm text-muted-foreground text-center mb-5">
              {PLANS.find((p) => p.key === gatewayPlan)?.name || gatewayPlan}
            </p>

            <div className="space-y-3">
              <button
                onClick={() => doCheckout(gatewayPlan, "stripe")}
                className="w-full flex items-center gap-3 p-4 rounded-xl border-2 border-primary/30 hover:border-primary bg-primary/5 hover:bg-primary/10 transition-all"
              >
                <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-primary to-purple-600 flex items-center justify-center shrink-0">
                  <CreditCard className="w-5 h-5 text-white" />
                </div>
                <div className="text-left">
                  <p className="font-bold text-foreground text-sm">信用卡（Stripe）</p>
                  <p className="text-xs text-muted-foreground">安全加密線上刷卡</p>
                </div>
              </button>

              <button
                onClick={() => doCheckout(gatewayPlan, "airwallex")}
                className="w-full flex items-center gap-3 p-4 rounded-xl border-2 border-blue-500/30 hover:border-blue-500 bg-blue-500/5 hover:bg-blue-500/10 transition-all"
              >
                <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-blue-500 to-cyan-500 flex items-center justify-center shrink-0">
                  <Globe className="w-5 h-5 text-white" />
                </div>
                <div className="text-left">
                  <p className="font-bold text-foreground text-sm">國際付款（Airwallex）</p>
                  <p className="text-xs text-muted-foreground">多幣種、國際信用卡 / 銀聯卡</p>
                </div>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
