import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { CheckCircle, ArrowRight, Loader2, Download, BookOpen, PartyPopper, MessageCircle, Phone, Clock, Landmark } from "lucide-react";
import { Footer } from "../components/Footer";

interface PurchaseInfo {
  status: string;
  email: string;
  name: string;
  amount: string;
  currency: string;
  sessionId: string;
  plan?: string | { code?: string; title?: string };
  planCode?: string;
  planTitle?: string;
  productName: string;
  productSlug?: string;
  productTitle?: string;
  product?: { slug?: string; title?: string };
}

interface TrustedProductIdentity {
  slug: string;
  title: string;
  planCode: string;
  planTitle: string;
}

interface CommerceCheckoutStatus {
  orderId: number;
  status: "pending" | "paid" | "failed" | "refunded";
  paymentProvider: string;
  paymentStatus: string;
}

function purchasePlanCode(info: PurchaseInfo | null): string {
  if (!info) return "";
  if (typeof info.planCode === "string") return info.planCode;
  if (typeof info.plan === "string") return info.plan;
  return info.plan?.code || "";
}

function trustedGenericProduct(info: PurchaseInfo | null): TrustedProductIdentity | null {
  if (!info) return null;
  const product = info.product;
  const slug = typeof info.productSlug === "string" ? info.productSlug : product?.slug;
  const title = typeof info.productTitle === "string" ? info.productTitle : product?.title;
  const planCode = typeof info.planCode === "string"
    ? info.planCode
    : typeof info.plan === "object" ? info.plan?.code : undefined;
  const planTitle = typeof info.planTitle === "string"
    ? info.planTitle
    : typeof info.plan === "object" ? info.plan?.title : planCode;

  // Identity comes only from the payment-status endpoint, whose lookup is
  // gateway/DB verified. Do not use return query parameters or browser storage
  // to decide whether an order is a generic product purchase.
  if (!slug || !title || !planCode || !planTitle || slug === "ai-video") return null;
  return { slug, title, planCode, planTitle };
}

function isGlobalPlan(plan?: string) {
  return plan === "global-starter" || plan === "global-full";
}

interface VirtualAccount {
  type: string;
  bank: string;
  account: string;
  expire: string;
  amount: string;
}

export default function CheckoutSuccess() {
  const [info, setInfo] = useState<PurchaseInfo | null>(null);
  const [commerceStatus, setCommerceStatus] = useState<CommerceCheckoutStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [virtualAccount, setVirtualAccount] = useState<VirtualAccount | null>(null);

  const [tracked, setTracked] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const commerceSessionId = params.get("commerce_session_id");
    const sessionId = params.get("session_id");
    const isAirwallex = params.get("airwallex") === "1";
    const isEcpay = params.get("ecpay") === "1";
    const isNewebpay = params.get("newebpay") === "1";
    const tradeNo = params.get("trade_no");
    const intentId = params.get("intent_id") || params.get("id");

    if (isNewebpay) {
      const acct = params.get("acct") || "";
      if (acct) {
        setVirtualAccount({
          type: params.get("ptype") || "",
          bank: params.get("bank") || "",
          account: acct,
          expire: params.get("expire") || "",
          amount: params.get("amt") || "",
        });
      }
    }

    if (commerceSessionId) {
      let cancelled = false;
      let retries = 0;
      let retryTimer: number | undefined;

      const pollCommerceStatus = async () => {
        try {
          // The session ID is only an opaque lookup key. The authenticated
          // server endpoint verifies it belongs to this user before returning
          // a payment state, so return query parameters never establish paid.
          const res = await fetch(`/api/commerce/checkout-status?session_id=${encodeURIComponent(commerceSessionId)}`);
          const data = await res.json().catch(() => null) as CommerceCheckoutStatus | null;
          if (!res.ok || !data || !Number.isInteger(data.orderId)
            || !["pending", "paid", "failed", "refunded"].includes(data.status)) {
            throw new Error("Commerce checkout status is unavailable");
          }
          if (cancelled) return;
          setCommerceStatus(data);
          if (data.status === "pending" && retries < 10) {
            retries += 1;
            retryTimer = window.setTimeout(pollCommerceStatus, 3000);
            return;
          }
          setLoading(false);
        } catch {
          if (cancelled) return;
          if (retries < 10) {
            retries += 1;
            retryTimer = window.setTimeout(pollCommerceStatus, 3000);
            return;
          }
          setLoading(false);
        }
      };

      void pollCommerceStatus();
      return () => {
        cancelled = true;
        if (retryTimer !== undefined) window.clearTimeout(retryTimer);
      };
    }

    if (isNewebpay && tradeNo) {
      let retries = 0;
      const pollNewebpay = () => {
        fetch(`/api/newebpay/purchase-info?trade_no=${encodeURIComponent(tradeNo)}`)
          .then((res) => (res.ok ? res.json() : null))
          .then((data) => {
            if (data && data.status === "paid") {
              setInfo(data);
              setLoading(false);
            } else if (retries < 10) {
              retries++;
              setTimeout(pollNewebpay, 3000);
            } else {
              setInfo(data);
              setLoading(false);
            }
          })
          .catch(() => {
            if (retries < 10) {
              retries++;
              setTimeout(pollNewebpay, 3000);
            } else {
              setLoading(false);
            }
          });
      };
      pollNewebpay();
    } else if (isAirwallex && intentId) {
      let retries = 0;
      const pollAirwallex = () => {
        fetch(`/api/airwallex/landing-purchase-info?intent_id=${intentId}`)
          .then((res) => (res.ok ? res.json() : null))
          .then((data) => {
            if (data && data.status === "paid") {
              setInfo(data);
              setLoading(false);
            } else if (retries < 10) {
              retries++;
              setTimeout(pollAirwallex, 3000);
            } else {
              setInfo(data);
              setLoading(false);
            }
          })
          .catch(() => {
            if (retries < 10) {
              retries++;
              setTimeout(pollAirwallex, 3000);
            } else {
              setLoading(false);
            }
          });
      };
      pollAirwallex();
    } else if (isEcpay && tradeNo) {
      let retries = 0;
      const pollEcpay = () => {
        fetch(`/api/ecpay/purchase-info?trade_no=${encodeURIComponent(tradeNo)}`)
          .then((res) => (res.ok ? res.json() : null))
          .then((data) => {
            if (data && data.status === "paid") {
              setInfo(data);
              setLoading(false);
            } else if (retries < 10) {
              retries++;
              setTimeout(pollEcpay, 3000);
            } else {
              setInfo(data);
              setLoading(false);
            }
          })
          .catch(() => {
            if (retries < 10) {
              retries++;
              setTimeout(pollEcpay, 3000);
            } else {
              setLoading(false);
            }
          });
      };
      pollEcpay();
    } else if (sessionId) {
      fetch(`/api/stripe/landing-purchase-info?session_id=${sessionId}`)
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => setInfo(data))
        .catch(() => {})
        .finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
    return undefined;
  }, []);

  useEffect(() => {
    if (tracked || !info || info.status !== "paid") return;

    const key = `purchase_tracked_${info.sessionId}`;
    if (sessionStorage.getItem(key)) return;

    const amount = parseFloat(info.amount) || 0;
    const productName = info.productName || "AI創業家｜用AI打造你的第一個賺錢系統";
    const trackingCurrency = (info.currency || "TWD").toUpperCase();

    if (typeof window.fbq === "function") {
      window.fbq("track", "Purchase", {
        content_name: productName,
        currency: trackingCurrency,
        value: amount,
      });
    }
    if (typeof window.gtag === "function") {
      window.gtag("event", "purchase", {
        transaction_id: info.sessionId,
        currency: trackingCurrency,
        value: amount,
        items: [{ item_name: productName, price: amount }],
      });
    }

    sessionStorage.setItem(key, "1");
    setTracked(true);
  }, [info, tracked]);

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-primary animate-spin" />
      </div>
    );
  }

  if (commerceStatus?.status === "paid") {
    return (
      <div className="min-h-screen bg-background flex flex-col">
        <div className="flex-1 flex items-center justify-center px-4 py-16">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="max-w-xl w-full text-center"
          >
            <div className="w-20 h-20 rounded-full bg-green-100 flex items-center justify-center mx-auto mb-8">
              <CheckCircle className="w-10 h-10 text-green-600" />
            </div>
            <h1 className="text-3xl sm:text-4xl font-black text-foreground mb-4">
              課程與加購付款成功！
            </h1>
            <p className="text-lg text-muted-foreground mb-3">
              付款已由伺服器確認。課程權限與加購服務會依訂單內容開通。
            </p>
            <p className="text-sm text-muted-foreground/80 mb-10">
              訂單編號：{commerceStatus.orderId}
            </p>
            <a
              href="/student-portal/login"
              className="inline-flex items-center justify-center gap-2 px-8 py-4 rounded-xl bg-gradient-to-r from-primary to-accent text-white font-bold text-lg shadow-lg shadow-primary/25 hover:shadow-xl hover:shadow-primary/40 transition-all hover:-translate-y-0.5"
            >
              進入學員後台
              <ArrowRight className="w-5 h-5" />
            </a>
          </motion.div>
        </div>
        <Footer />
      </div>
    );
  }

  if (info?.status !== "paid") {
    return (
      <div className="min-h-screen bg-background flex flex-col">
        <div className="flex-1 flex items-center justify-center px-4 py-16">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="max-w-xl w-full text-center"
          >
            <div className="w-20 h-20 rounded-full bg-amber-100 flex items-center justify-center mx-auto mb-8">
              {virtualAccount ? (
                <Landmark className="w-10 h-10 text-amber-600" />
              ) : (
                <Clock className="w-10 h-10 text-amber-600" />
              )}
            </div>
            <h1 className="text-3xl sm:text-4xl font-black text-foreground mb-4">
              {virtualAccount
                ? virtualAccount.type === "CVS"
                  ? "請至超商繳費"
                  : "請完成 ATM 轉帳"
                : commerceStatus?.status === "failed" || commerceStatus?.status === "refunded"
                  ? "付款未完成"
                  : "付款確認中"}
            </h1>

            {virtualAccount ? (
              <>
                <p className="text-lg text-muted-foreground mb-3">
                  {virtualAccount.type === "CVS"
                    ? "您的超商繳費代碼已產生，請於期限前至四大超商（7-11、全家、萊爾富、OK）出示代碼完成繳費。我們確認收款後，將立即開通課程並寄送登入資訊至您的信箱。"
                    : "您的專屬轉帳帳號已產生，請於期限前完成轉帳。我們確認收款後，將立即開通課程並寄送登入資訊至您的信箱。"}
                </p>
                <p className="text-sm text-muted-foreground/80 mb-8">
                  {virtualAccount.type === "CVS"
                    ? "Your convenience-store payment code is ready. Pay at any major store before the deadline; access is granted once payment is confirmed."
                    : "Your virtual account is ready. Complete the transfer before the deadline; access is granted once payment is confirmed."}
                </p>

                <div className="bg-card rounded-2xl p-6 border-2 border-amber-200 shadow-sm mb-8 text-left">
                  {virtualAccount.type === "CVS" ? (
                    <div className="flex justify-between items-center py-3 border-b border-border/50">
                      <span className="text-muted-foreground">繳費代碼</span>
                      <span className="font-mono font-bold text-foreground text-lg tracking-wide select-all">{virtualAccount.account}</span>
                    </div>
                  ) : (
                    <>
                      <div className="flex justify-between items-center py-3 border-b border-border/50">
                        <span className="text-muted-foreground">銀行代碼</span>
                        <span className="font-bold text-foreground text-lg tracking-wide">{virtualAccount.bank}</span>
                      </div>
                      <div className="flex justify-between items-center py-3 border-b border-border/50">
                        <span className="text-muted-foreground">轉帳帳號</span>
                        <span className="font-mono font-bold text-foreground text-lg tracking-wide select-all">{virtualAccount.account}</span>
                      </div>
                    </>
                  )}
                  {virtualAccount.amount && (
                    <div className="flex justify-between items-center py-3 border-b border-border/50">
                      <span className="text-muted-foreground">{virtualAccount.type === "CVS" ? "繳費金額" : "轉帳金額"}</span>
                      <span className="font-bold text-foreground text-lg">NT$ {Number(virtualAccount.amount).toLocaleString()}</span>
                    </div>
                  )}
                  {virtualAccount.expire && (
                    <div className="flex justify-between items-center py-3">
                      <span className="text-muted-foreground">繳費期限</span>
                      <span className="font-bold text-amber-600">{virtualAccount.expire}</span>
                    </div>
                  )}
                </div>

                <p className="text-base text-muted-foreground mb-10">
                  {virtualAccount.type === "CVS"
                    ? "完成繳費後請保留本頁。系統確認收款後會自動開通；若超過繳費期限將需重新下單。如有問題請透過下方管道聯繫我們。"
                    : "完成轉帳後請保留本頁。系統確認收款後會自動開通；若超過繳費期限將需重新下單。如有問題請透過下方管道聯繫我們。"}
                </p>
              </>
            ) : (
              <>
                <p className="text-lg text-muted-foreground mb-3">
                  {commerceStatus?.status === "failed"
                    ? "此次付款未完成，尚未開通課程或加購服務。"
                    : commerceStatus?.status === "refunded"
                      ? "此筆付款已退款，尚未開通課程或加購服務。"
                      : "我們正在確認您的付款，這可能需要幾分鐘。確認完成後，開通通知與登入資訊將寄送至您的信箱。"}
                </p>
                <p className="text-sm text-muted-foreground/80 mb-3">
                  We're confirming your payment. Once it's confirmed, your account details will be emailed to you.
                </p>
                <p className="text-base text-muted-foreground mb-10">
                  若您已完成付款但超過 30 分鐘仍未收到確認信，請透過下方管道聯繫我們協助查詢。
                </p>
              </>
            )}

            <div className="bg-card rounded-2xl p-6 border border-border/50 shadow-sm mb-8">
              <p className="text-muted-foreground mb-3">需要協助嗎？聯繫官方客服</p>
              <div className="flex flex-col sm:flex-row gap-3 justify-center">
                <a
                  href="https://lin.ee/xTi1XBz"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#06C755] text-white font-bold hover:bg-[#05b34d] transition-all hover:-translate-y-0.5 shadow-md"
                >
                  <MessageCircle className="w-5 h-5" />
                  LINE 詢問
                </a>
                <a
                  href="https://wa.me/85251648207"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#25D366] text-white font-bold hover:bg-[#1da851] transition-all hover:-translate-y-0.5 shadow-md"
                >
                  <Phone className="w-5 h-5" />
                  WhatsApp 詢問
                </a>
              </div>
            </div>

            <a
              href="/"
              className="inline-flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors text-sm"
            >
              ← 返回首頁
            </a>
          </motion.div>
        </div>
        <Footer />
      </div>
    );
  }

  const genericCheckout = trustedGenericProduct(info);
  const isGenericCheckoutSuccess = !!genericCheckout;
  const resolvedPlanCode = purchasePlanCode(info);
  const isGlobal = isGlobalPlan(resolvedPlanCode) && !isGenericCheckoutSuccess;
  const isStarter = resolvedPlanCode === "global-starter";

  const ewebinarPixelUrl = info && !isGlobal && !isGenericCheckoutSuccess
    ? `https://api.ewebinar.com/v1/conversion/pixel/989?webinarId=23759&email=${encodeURIComponent(info.email)}&amount=${encodeURIComponent(info.amount)}&currency=${encodeURIComponent(info.currency)}&orderId=${encodeURIComponent(info.sessionId)}&productId=nocoding-ai-course&productName=${encodeURIComponent(info.productName)}`
    : null;

  if (isGlobal) {
    return (
      <div className="min-h-screen bg-background flex flex-col">
        <div className="flex-1 flex items-center justify-center px-4 py-16">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="max-w-2xl w-full text-center"
          >
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ delay: 0.2, type: "spring", stiffness: 200, damping: 15 }}
              className="w-20 h-20 rounded-full bg-green-100 flex items-center justify-center mx-auto mb-8"
            >
              <CheckCircle className="w-10 h-10 text-green-600" />
            </motion.div>

            <h1 className="text-4xl sm:text-5xl font-black text-foreground mb-4">
              {info?.name ? `${info.name}, ` : ""}Payment successful!
            </h1>
            <p className="text-xl text-muted-foreground mb-2">
              You're now enrolled in{" "}
              <span className="text-primary font-bold">
                Nocoding AI University {isStarter ? "Starter" : "Full"}
              </span>
            </p>
            {info?.email && (
              <p className="text-base text-muted-foreground mb-10">
                A welcome email with login details has been sent to{" "}
                <span className="font-medium text-foreground">{info.email}</span>
              </p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-10">
              <div className="bg-card rounded-2xl p-6 border border-border/50 shadow-sm">
                <BookOpen className="w-8 h-8 text-primary mx-auto mb-3" />
                <h3 className="font-bold text-foreground mb-1">Sign in to the portal</h3>
                <p className="text-sm text-muted-foreground">Use the password from your welcome email</p>
              </div>
              <div className="bg-card rounded-2xl p-6 border border-border/50 shadow-sm">
                <PartyPopper className="w-8 h-8 text-primary mx-auto mb-3" />
                <h3 className="font-bold text-foreground mb-1">Start learning</h3>
                <p className="text-sm text-muted-foreground">
                  {isStarter ? "Lessons 1-12 are unlocked" : "All 17 lessons unlocked"}
                </p>
              </div>
              <div className="bg-card rounded-2xl p-6 border border-border/50 shadow-sm">
                <Download className="w-8 h-8 text-primary mx-auto mb-3" />
                <h3 className="font-bold text-foreground mb-1">
                  {isStarter ? `${100} credits added` : `${500} credits added`}
                </h3>
                <p className="text-sm text-muted-foreground">Use them on built-in AI tools</p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-4 justify-center mb-10">
              <a
                href="/student-portal/login"
                className="inline-flex items-center justify-center gap-2 px-8 py-4 rounded-xl bg-gradient-to-r from-primary to-accent text-white font-bold text-lg shadow-lg shadow-primary/25 hover:shadow-xl hover:shadow-primary/40 transition-all hover:-translate-y-0.5"
              >
                Open student portal
                <ArrowRight className="w-5 h-5" />
              </a>
            </div>

            {isStarter && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.6 }}
                className="bg-gradient-to-br from-primary/5 to-accent/5 rounded-2xl p-8 border border-primary/20 mb-8 text-left"
              >
                <h3 className="text-lg font-bold text-foreground mb-2">
                  Want the advanced lessons + 1:1 mentorship?
                </h3>
                <p className="text-muted-foreground mb-4">
                  Upgrade to Full anytime for just <span className="font-bold text-foreground">$101 more</span> — unlocks lessons 13-17, 1:1 consultation, and 400 extra credits.
                </p>
                <a
                  href="/student-portal/upgrade"
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-primary to-accent text-white font-bold shadow-lg shadow-primary/25 hover:shadow-xl hover:shadow-primary/40 transition-all hover:-translate-y-0.5"
                >
                  Upgrade to Full
                  <ArrowRight className="w-4 h-4" />
                </a>
              </motion.div>
            )}

            <a
              href="/global"
              className="inline-flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors text-sm"
            >
              ← Back to home
            </a>
          </motion.div>
        </div>
        <Footer />
      </div>
    );
  }

  if (genericCheckout) {
    return (
      <div className="min-h-screen bg-background flex flex-col">
        <div className="flex-1 flex items-center justify-center px-4 py-16">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="max-w-2xl w-full text-center"
          >
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ delay: 0.2, type: "spring", stiffness: 200, damping: 15 }}
              className="w-20 h-20 rounded-full bg-green-100 flex items-center justify-center mx-auto mb-8"
            >
              <CheckCircle className="w-10 h-10 text-green-600" />
            </motion.div>
            <h1 className="text-4xl sm:text-5xl font-black text-foreground mb-4">
              {info?.name ? `${info.name}，` : ""}付款成功！
            </h1>
            <p className="text-xl text-muted-foreground mb-2">
              已完成 <span className="text-primary font-bold">「{genericCheckout.title}」</span> 的付款
            </p>
            <p className="text-base text-muted-foreground mb-10">
              方案：{genericCheckout.planTitle}
              {info?.email && <>；登入資訊將寄送至 <span className="font-medium text-foreground">{info.email}</span></>}
            </p>
            <div className="bg-card rounded-2xl p-6 border border-border/50 shadow-sm mb-10">
              <BookOpen className="w-8 h-8 text-primary mx-auto mb-3" />
              <h3 className="font-bold text-foreground mb-1">登入學員後台</h3>
              <p className="text-sm text-muted-foreground">付款確認後，可查看此方案已開通的課程內容。</p>
            </div>
            <a
              href="/student-portal/login"
              className="inline-flex items-center justify-center gap-2 px-8 py-4 rounded-xl bg-gradient-to-r from-primary to-accent text-white font-bold text-lg shadow-lg shadow-primary/25 hover:shadow-xl hover:shadow-primary/40 transition-all hover:-translate-y-0.5"
            >
              進入學員後台
              <ArrowRight className="w-5 h-5" />
            </a>
          </motion.div>
        </div>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <div className="flex-1 flex items-center justify-center px-4 py-16">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="max-w-2xl w-full text-center"
        >
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ delay: 0.2, type: "spring", stiffness: 200, damping: 15 }}
            className="w-20 h-20 rounded-full bg-green-100 flex items-center justify-center mx-auto mb-8"
          >
            <CheckCircle className="w-10 h-10 text-green-600" />
          </motion.div>

          <h1 className="text-4xl sm:text-5xl font-black text-foreground mb-4">
            {info?.name ? `${info.name}，` : ""}付款成功！
          </h1>
          <p className="text-xl text-muted-foreground mb-2">
            恭喜你正式成為<span className="text-primary font-bold">「AI 創業家」</span>學員
          </p>
          {info?.email && (
            <p className="text-base text-muted-foreground mb-10">
              帳號已建立，登入信已寄到 <span className="font-medium text-foreground">{info.email}</span>
            </p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-10">
            <div className="bg-card rounded-2xl p-6 border border-border/50 shadow-sm">
              <BookOpen className="w-8 h-8 text-primary mx-auto mb-3" />
              <h3 className="font-bold text-foreground mb-1">登入學員後台</h3>
              <p className="text-sm text-muted-foreground">用你剛剛設定的密碼登入</p>
            </div>
            <div className="bg-card rounded-2xl p-6 border border-border/50 shadow-sm">
              <PartyPopper className="w-8 h-8 text-primary mx-auto mb-3" />
              <h3 className="font-bold text-foreground mb-1">開始學習</h3>
              <p className="text-sm text-muted-foreground">17 堂課程等你來挑戰</p>
            </div>
            <div className="bg-card rounded-2xl p-6 border border-border/50 shadow-sm">
              <Download className="w-8 h-8 text-primary mx-auto mb-3" />
              <h3 className="font-bold text-foreground mb-1">下載工具</h3>
              <p className="text-sm text-muted-foreground">先裝好 Typeless Pro</p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-4 justify-center mb-10">
            <a
              href="/student-portal/login"
              className="inline-flex items-center justify-center gap-2 px-8 py-4 rounded-xl bg-gradient-to-r from-primary to-accent text-white font-bold text-lg shadow-lg shadow-primary/25 hover:shadow-xl hover:shadow-primary/40 transition-all hover:-translate-y-0.5"
            >
              進入學員後台
              <ArrowRight className="w-5 h-5" />
            </a>
          </div>

          <div className="bg-gradient-to-br from-primary/5 to-accent/5 rounded-2xl p-8 border border-primary/20 mb-8">
            <div className="flex items-center justify-center gap-2 mb-3">
              <Download className="w-5 h-5 text-primary" />
              <h3 className="text-lg font-bold text-foreground">推薦你先裝好這個工具！</h3>
            </div>
            <p className="text-muted-foreground mb-2">
              <span className="font-bold text-foreground">Typeless Pro</span> — 不用打字，用語音直接輸入。不管你要用 AI 還是日常打字，都不用再手打了。
            </p>
            <p className="text-primary font-bold mb-4">想用但不會打字，也想學 AI 嗎？就下載它吧！</p>
            <a
              href="https://www.typeless.com/?via=anting"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-primary to-accent text-white font-bold shadow-lg shadow-primary/25 hover:shadow-xl hover:shadow-primary/40 transition-all hover:-translate-y-0.5"
            >
              免費下載 Typeless Pro
              <ArrowRight className="w-4 h-4" />
            </a>
          </div>

          <div className="bg-card rounded-2xl p-8 border border-border/50 shadow-sm mb-8">
            <h3 className="text-lg font-bold text-foreground mb-2">參加免費說明會</h3>
            <p className="text-muted-foreground mb-4">報名說明會，了解更多課程內容與 AI 創業家的完整架構</p>
            <a
              href="https://ictaorg.ewebinar.com/webinar/23759"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-8 py-4 rounded-xl bg-gradient-to-r from-primary to-accent text-white font-bold text-lg shadow-lg shadow-primary/25 hover:shadow-xl hover:shadow-primary/40 transition-all hover:-translate-y-0.5"
            >
              立即參加說明會
              <ArrowRight className="w-5 h-5" />
            </a>
          </div>

          <div className="bg-card rounded-2xl p-6 border border-border/50 shadow-sm mb-8">
            <p className="text-muted-foreground mb-3">還有問題嗎？可以直接問官方</p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <a
                href="https://lin.ee/xTi1XBz"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#06C755] text-white font-bold hover:bg-[#05b34d] transition-all hover:-translate-y-0.5 shadow-md"
              >
                <MessageCircle className="w-5 h-5" />
                LINE 詢問
              </a>
              <a
                href="https://wa.me/85251648207"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#25D366] text-white font-bold hover:bg-[#1da851] transition-all hover:-translate-y-0.5 shadow-md"
              >
                <Phone className="w-5 h-5" />
                WhatsApp 詢問
              </a>
            </div>
          </div>

          <a
            href="/"
            className="inline-flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors text-sm"
          >
            ← 返回首頁
          </a>
        </motion.div>
      </div>

      {ewebinarPixelUrl && (
        <img
          src={ewebinarPixelUrl}
          width={1}
          height={1}
          alt=""
          style={{ position: "absolute", left: -9999, top: -9999 }}
        />
      )}

      <Footer />
    </div>
  );
}
