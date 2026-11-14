import React, { useState, useEffect } from "react";
import { useGetMe, getGetMeQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useSearch } from "wouter";
import { motion } from "framer-motion";
import { Coins, Sparkles, Check, Loader2, AlertCircle, CreditCard, Globe } from "lucide-react";
import { BeautifulButton } from "@/components/ui/beautiful-button";
import { OptionalServiceNotice } from "@/components/ui/optional-service-notice";

const PRESET_AMOUNTS = [50, 100, 300, 500];

export default function CreditTopup({ embedded = false }: { embedded?: boolean }) {
  const { data: user } = useGetMe();
  const queryClient = useQueryClient();
  const search = useSearch();
  const params = new URLSearchParams(search);
  const paymentStatus = params.get("payment");
  const orderNumber = params.get("order");

  const [selectedAmount, setSelectedAmount] = useState<number | null>(100);
  const [customAmount, setCustomAmount] = useState("");
  const [isCustom, setIsCustom] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [paymentResult, setPaymentResult] = useState<{ status: string; credits?: number } | null>(null);
  const [airwallexAvailable, setAirwallexAvailable] = useState(false);
  const [showGatewayModal, setShowGatewayModal] = useState(false);

  useEffect(() => {
    fetch("/api/airwallex/status")
      .then((r) => r.json())
      .then((d) => setAirwallexAvailable(d.available))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!embedded && paymentStatus === "success" && orderNumber) {
      setVerifying(true);
      (async () => {
        try {
          const res = await fetch(
            `/api/stripe/verify-payment?order=${orderNumber}`,
            { credentials: "include" },
          );
          const data = await res.json();
          setPaymentResult(data);
          if (data.status === "paid") {
            queryClient.invalidateQueries({ queryKey: getGetMeQueryKey() });
          }
        } catch {
          setPaymentResult({ status: "error" });
        }
        setVerifying(false);
      })();
    } else if (!embedded && paymentStatus === "cancel") {
      setPaymentResult({ status: "cancel" });
    }
  }, [embedded, paymentStatus, orderNumber, queryClient]);

  const effectiveAmount = isCustom ? parseInt(customAmount, 10) || 0 : (selectedAmount ?? 0);

  const handleCheckout = async () => {
    if (effectiveAmount < 10) {
      setError("最低充值金額為 NT$10");
      return;
    }
    if (effectiveAmount > 100000) {
      setError("單次最高充值 NT$100,000");
      return;
    }

    if (airwallexAvailable) {
      setShowGatewayModal(true);
      return;
    }

    await doCheckout("stripe");
  };

  const doCheckout = async (gateway: "stripe" | "airwallex") => {
    setShowGatewayModal(false);
    setLoading(true);
    setError("");

    const endpoint = gateway === "airwallex"
      ? "/api/airwallex/create-checkout"
      : "/api/stripe/create-checkout";

    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ amount: effectiveAmount }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.message || "建立付款失敗");
      }

      const data = await res.json();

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
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "付款失敗，請稍後再試");
    }

    setLoading(false);
  };

  if (verifying) {
    return (
      <div className="flex flex-col items-center justify-center py-20 space-y-4">
        <Loader2 className="w-10 h-10 animate-spin text-primary" />
        <p className="text-lg text-muted-foreground">正在確認付款狀態...</p>
      </div>
    );
  }

  if (paymentResult) {
    return (
      <div className="max-w-lg mx-auto py-12">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="bg-card rounded-[2rem] p-10 shadow-lg shadow-black/[0.03] border border-border/50 text-center space-y-6"
        >
          {paymentResult.status === "paid" ? (
            <>
              <div className="w-16 h-16 rounded-full bg-green-100 flex items-center justify-center mx-auto">
                <Check className="w-8 h-8 text-green-600" />
              </div>
              <h2 className="text-2xl font-display font-bold text-foreground">充值成功！</h2>
              <p className="text-muted-foreground">
                已成功充值 <span className="font-bold text-primary">{paymentResult.credits}</span> 點積分到您的帳號。
              </p>
              <p className="text-sm text-muted-foreground">目前積分餘額：{user?.credits ?? 0} 點</p>
              <BeautifulButton variant="primary" onClick={() => window.location.href = `${import.meta.env.BASE_URL}tools`}>
                開始使用 AI 工具
              </BeautifulButton>
            </>
          ) : paymentResult.status === "cancel" ? (
            <>
              <div className="w-16 h-16 rounded-full bg-yellow-100 flex items-center justify-center mx-auto">
                <AlertCircle className="w-8 h-8 text-yellow-600" />
              </div>
              <h2 className="text-2xl font-display font-bold text-foreground">付款已取消</h2>
              <p className="text-muted-foreground">您已取消此次付款，帳號未被扣款。</p>
              <BeautifulButton variant="primary" onClick={() => setPaymentResult(null)}>
                重新充值
              </BeautifulButton>
            </>
          ) : (
            <>
              <div className="w-16 h-16 rounded-full bg-orange-100 flex items-center justify-center mx-auto">
                <AlertCircle className="w-8 h-8 text-orange-600" />
              </div>
              <h2 className="text-2xl font-display font-bold text-foreground">付款處理中</h2>
              <p className="text-muted-foreground">您的付款正在處理中，積分將在確認後自動到帳。</p>
              <BeautifulButton variant="secondary" onClick={() => setPaymentResult(null)}>
                返回
              </BeautifulButton>
            </>
          )}
        </motion.div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl space-y-8">
      <div>
        {embedded ? (
          <h2 className="text-xl font-display font-bold text-foreground">積分充值</h2>
        ) : (
          <h1 className="text-2xl sm:text-3xl font-display font-bold text-foreground">積分充值</h1>
        )}
        <p className="mt-2 text-muted-foreground">充值積分以使用 AI 工具與進階功能。</p>
        <OptionalServiceNotice />
      </div>

      <div className="bg-card rounded-[2rem] p-8 shadow-lg shadow-black/[0.03] border border-border/50">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
            <Coins className="w-5 h-5 text-primary" />
          </div>
          <div>
            <h2 className="text-xl font-bold font-display">目前餘額</h2>
            <p className="text-2xl font-bold text-primary">{user?.credits ?? 0} 點</p>
          </div>
        </div>

        <div className="border-t border-border/50 pt-6">
          <h3 className="text-lg font-bold font-display mb-4 flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-primary" />
            選擇充值金額（新臺幣 TWD）
          </h3>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
            {PRESET_AMOUNTS.map((amount) => (
              <motion.button
                key={amount}
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.97 }}
                onClick={() => {
                  setSelectedAmount(amount);
                  setIsCustom(false);
                  setError("");
                }}
                className={`relative rounded-2xl p-4 border-2 transition-all text-center cursor-pointer ${
                  !isCustom && selectedAmount === amount
                    ? "border-primary bg-primary/5 shadow-md shadow-primary/10"
                    : "border-border/50 hover:border-primary/30 bg-card"
                }`}
              >
                {!isCustom && selectedAmount === amount && (
                  <div className="absolute -top-2 -right-2 w-5 h-5 rounded-full bg-primary flex items-center justify-center">
                    <Check className="w-3 h-3 text-white" />
                  </div>
                )}
                <div className="text-2xl font-bold text-foreground">NT${amount}</div>
                <div className="text-xs text-muted-foreground mt-1">≈ HK${Math.round(amount * 0.24)} ／ MYR {Math.round(amount * 0.14)}</div>
                <div className="text-sm text-muted-foreground mt-0.5">{amount} 點</div>
              </motion.button>
            ))}
          </div>

          <motion.button
            whileHover={{ scale: 1.01 }}
            whileTap={{ scale: 0.99 }}
            onClick={() => {
              setIsCustom(true);
              setSelectedAmount(null);
              setError("");
            }}
            className={`w-full rounded-2xl p-4 border-2 transition-all cursor-pointer ${
              isCustom
                ? "border-primary bg-primary/5 shadow-md shadow-primary/10"
                : "border-border/50 hover:border-primary/30 bg-card"
            }`}
          >
            <div className="flex items-center gap-3">
              <CreditCard className="w-5 h-5 text-muted-foreground" />
              <span className="font-medium text-foreground">自訂金額</span>
            </div>
            {isCustom && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                className="mt-3"
              >
                <div className="flex items-center gap-2">
                  <span className="text-lg font-bold text-muted-foreground">NT$</span>
                  <input
                    type="number"
                    min="10"
                    max="100000"
                    value={customAmount}
                    onChange={(e) => {
                      setCustomAmount(e.target.value);
                      setError("");
                    }}
                    placeholder="輸入金額（10 ~ 100,000）"
                    className="flex-1 px-4 py-2.5 rounded-xl border border-border/50 bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary text-lg"
                    autoFocus
                    onClick={(e) => e.stopPropagation()}
                  />
                </div>
                {customAmount && parseInt(customAmount, 10) > 0 && (
                  <div className="mt-2 text-left">
                    <p className="text-sm text-muted-foreground">
                      可獲得 <span className="font-bold text-primary">{parseInt(customAmount, 10)}</span> 點積分
                    </p>
                    <p className="text-xs text-muted-foreground">
                      ≈ HK${Math.round(parseInt(customAmount, 10) * 0.24).toLocaleString()} ／ MYR {Math.round(parseInt(customAmount, 10) * 0.14).toLocaleString()} ／ SGD {Math.round(parseInt(customAmount, 10) * 0.04).toLocaleString()}
                    </p>
                  </div>
                )}
              </motion.div>
            )}
          </motion.button>
        </div>

        {error && (
          <div className="mt-4 p-3 rounded-xl bg-red-50 border border-red-200 flex items-center gap-2 text-red-700 text-sm">
            <AlertCircle className="w-4 h-4" />
            {error}
          </div>
        )}

        <div className="mt-6 pt-6 border-t border-border/50">
          <div className="flex items-center justify-between mb-1">
            <span className="text-muted-foreground">充值金額</span>
            <span className="text-2xl font-bold text-foreground">
              NT${effectiveAmount > 0 ? effectiveAmount.toLocaleString() : "0"}
            </span>
          </div>
          {effectiveAmount > 0 && (
            <p className="text-xs text-muted-foreground text-right mb-4">
              ≈ HK${Math.round(effectiveAmount * 0.24).toLocaleString()} ／ MYR {Math.round(effectiveAmount * 0.14).toLocaleString()} ／ SGD {Math.round(effectiveAmount * 0.04).toLocaleString()}
            </p>
          )}
          <div className="flex items-center justify-between mb-6">
            <span className="text-muted-foreground">獲得積分</span>
            <span className="text-2xl font-bold text-primary">
              {effectiveAmount > 0 ? effectiveAmount.toLocaleString() : "0"} 點
            </span>
          </div>

          <BeautifulButton
            variant="primary"
            size="lg"
            className="w-full"
            onClick={handleCheckout}
            disabled={loading || effectiveAmount < 10}
          >
            {loading ? (
              <span className="flex items-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin" />
                正在準備付款...
              </span>
            ) : (
              <span className="flex items-center gap-2">
                <CreditCard className="w-5 h-5" />
                前往付款
              </span>
            )}
          </BeautifulButton>

          <p className="text-xs text-muted-foreground text-center mt-3">
            付款由 Stripe 安全處理，支援信用卡 / Debit Card
          </p>
          <p className="text-xs text-muted-foreground/60 text-center mt-1">
            所有價格以新臺幣（TWD）計價，其他幣值為參考匯率，實際扣款以信用卡帳單為準
          </p>
        </div>
      </div>

      {showGatewayModal && (
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
          onClick={() => setShowGatewayModal(false)}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-card rounded-2xl border border-border shadow-2xl p-6 max-w-md w-full"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-bold text-foreground mb-1 text-center">選擇付款方式</h3>
            <p className="text-sm text-muted-foreground text-center mb-5">充值 NT${effectiveAmount.toLocaleString()}</p>

            <div className="space-y-3">
              <button
                onClick={() => doCheckout("stripe")}
                className="w-full flex items-center gap-3 p-4 rounded-xl border-2 border-primary/30 hover:border-primary bg-primary/5 hover:bg-primary/10 transition-all group"
              >
                <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-primary to-accent flex items-center justify-center shrink-0">
                  <CreditCard className="w-5 h-5 text-white" />
                </div>
                <div className="text-left">
                  <p className="font-bold text-foreground text-sm">信用卡（Stripe）</p>
                  <p className="text-xs text-muted-foreground">安全加密線上刷卡</p>
                </div>
              </button>

              <button
                onClick={() => doCheckout("airwallex")}
                className="w-full flex items-center gap-3 p-4 rounded-xl border-2 border-blue-500/30 hover:border-blue-500 bg-blue-500/5 hover:bg-blue-500/10 transition-all group"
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

            <button
              onClick={() => setShowGatewayModal(false)}
              className="w-full mt-4 text-sm text-muted-foreground hover:text-foreground text-center py-2"
            >
              取消
            </button>
          </motion.div>
        </div>
      )}
    </div>
  );
}
