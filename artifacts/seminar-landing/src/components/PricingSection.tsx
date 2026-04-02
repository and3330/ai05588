import { motion, AnimatePresence } from "framer-motion";
import { Check, ArrowRight, Crown, Zap, Gift, Loader2, Eye, EyeOff, CreditCard, Banknote, X, ShieldCheck, ScrollText, FileText, Globe, MessageCircle, Phone as PhoneIcon } from "lucide-react";
import { PurchaseAgreementContent, CONTRACT_VERSION } from "./PurchaseAgreement";
import { SignaturePad } from "./SignaturePad";

import { useState, useEffect } from "react";

export function PricingSection() {
  return (
    <section id="pricing" className="py-24 bg-background relative overflow-hidden">
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[800px] bg-primary/8 rounded-full blur-[150px] pointer-events-none" />

      <div className="container mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-100px" }}
          className="text-center mb-16"
        >
          <h2 className="text-3xl md:text-5xl font-bold text-foreground mb-6">
            選擇你的<span className="text-primary">起步方式</span>
          </h2>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            先聽說明會拿最低價，或直接購買馬上開始
          </p>
          <div className="w-24 h-1.5 bg-gradient-to-r from-primary to-accent mx-auto rounded-full mt-8" />
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-4xl mx-auto">
          <SeminarCard />
          <DirectPurchaseCard />
        </div>
      </div>
    </section>
  );
}

function SeminarCard() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 30 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-50px" }}
      transition={{ delay: 0, duration: 0.5 }}
      className="relative rounded-2xl border-2 border-blue-500/30 hover:border-blue-500/60 bg-card p-8 transition-all duration-300 hover:shadow-xl"
    >
      <div className="flex items-center gap-3 mb-6">
        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-cyan-500 flex items-center justify-center">
          <Zap className="w-5 h-5 text-white" />
        </div>
        <h3 className="text-xl font-bold text-foreground">免費說明會 + 限定優惠</h3>
      </div>

      <div className="mb-2">
        <span className="text-sm text-muted-foreground line-through mr-2">NT$ 18,900</span>
      </div>
      <div className="mb-1">
        <span className="text-4xl font-black text-foreground">NT$ 0</span>
        <span className="text-sm text-muted-foreground ml-2">說明會免費</span>
      </div>
      <div className="mb-6">
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-green-500/10 text-green-600 text-sm font-bold">
          <Gift className="w-3.5 h-3.5" />
          說明會專屬隱藏優惠
        </span>
      </div>

      <ul className="space-y-3 mb-8">
        {[
          "50 分鐘線上直播說明會",
          "AI 一人公司完整藍圖",
          "現場示範系統搭建",
          "說明會後獨享最低隱藏優惠價",
          "所有素材包全部贈送",
        ].map((feature, fi) => (
          <li key={fi} className="flex items-start gap-3">
            <div className="w-5 h-5 rounded-full bg-gradient-to-br from-blue-500 to-cyan-500 flex items-center justify-center shrink-0 mt-0.5">
              <Check className="w-3 h-3 text-white" />
            </div>
            <span className="text-sm text-foreground">{feature}</span>
          </li>
        ))}
      </ul>

      <a
        href="#register"
        className="group w-full inline-flex items-center justify-center gap-2 px-6 py-4 rounded-xl font-bold transition-all duration-300 hover:-translate-y-1 cursor-pointer bg-card border-2 border-blue-500/50 text-foreground hover:bg-blue-500/10"
      >
        先免費聽說明會
        <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
      </a>
    </motion.div>
  );
}

function DirectPurchaseCard() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [showContractModal, setShowContractModal] = useState(false);
  const [agreedToContract, setAgreedToContract] = useState(false);
  const [signatureData, setSignatureData] = useState<string | null>(null);
  const [preOrderId, setPreOrderId] = useState<number | null>(null);
  const [preOrderCreated, setPreOrderCreated] = useState(false);
  const [airwallexAvailable, setAirwallexAvailable] = useState(false);
  const [showWechatAlipayModal, setShowWechatAlipayModal] = useState(false);

  const apiBase = "/api";

  useEffect(() => {
    fetch(`${apiBase}/airwallex/status`)
      .then((r) => r.json())
      .then((d) => setAirwallexAvailable(d.available))
      .catch(() => {});
  }, []);

  async function handleFormSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    if (!name.trim() || !email.trim() || !phone.trim() || !password) {
      setError("請填寫所有欄位");
      return;
    }

    if (password.length < 6) {
      setError("密碼至少需要 6 個字元");
      return;
    }

    if (!agreedToContract) {
      setError("請先閱讀並同意購課合約書");
      return;
    }

    if (!signatureData) {
      setError("請在合約上簽名");
      return;
    }

    if (preOrderCreated) {
      setShowPaymentModal(true);
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`${apiBase}/stripe/pre-order`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          phone: phone.trim(),
          password,
          plan: "direct",
          contractVersion: CONTRACT_VERSION,
          signatureData,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.message || "建立訂單失敗");
        return;
      }

      setPreOrderId(data.preOrderId);
      setPreOrderCreated(true);

      if (typeof window.fbq === "function") {
        window.fbq("track", "InitiateCheckout", {
          content_name: "AI一人公司｜打造你的自動賺錢系統",
          currency: "TWD",
          value: 7980,
        });
      }
      if (typeof window.gtag === "function") {
        window.gtag("event", "begin_checkout", {
          currency: "TWD",
          value: 7980,
          items: [{ item_name: "AI一人公司｜打造你的自動賺錢系統", price: 7980 }],
        });
      }

      setShowPaymentModal(true);
    } catch {
      setError("網路錯誤，請稍後再試");
    } finally {
      setLoading(false);
    }
  }

  async function handleCreditCardPayment() {
    setShowPaymentModal(false);
    setLoading(true);
    try {
      const res = await fetch(`${apiBase}/stripe/landing-checkout`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          phone: phone.trim(),
          password,
          plan: "direct",
          contractVersion: CONTRACT_VERSION,
          preOrderId,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.message || "建立付款連結失敗");
        return;
      }

      if (data.url) {
        window.location.href = data.url;
      }
    } catch {
      setError("網路錯誤，請稍後再試");
    } finally {
      setLoading(false);
    }
  }

  async function handleAirwallexPayment() {
    setShowPaymentModal(false);
    setLoading(true);
    try {
      const res = await fetch(`${apiBase}/airwallex/landing-checkout`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          phone: phone.trim(),
          password,
          plan: "direct",
          contractVersion: CONTRACT_VERSION,
          preOrderId,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.message || "建立付款連結失敗");
        return;
      }

      const { init } = await import("@airwallex/components-sdk");
      const { payments } = await init({
        env: "prod",
        enabledElements: ["payments"],
      });
      payments.redirectToCheckout({
        intent_id: data.intent_id,
        client_secret: data.client_secret,
        currency: data.currency,
        country_code: "TW",
        successUrl: data.successUrl,
      });
    } catch {
      setError("網路錯誤，請稍後再試");
    } finally {
      setLoading(false);
    }
  }

  function handleInstallmentPayment() {
    setShowPaymentModal(false);
    window.open("https://lin.ee/xTi1XBz", "_blank");
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 30 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-50px" }}
      transition={{ delay: 0.15, duration: 0.5 }}
      className="relative rounded-2xl border-2 border-primary/40 hover:border-primary bg-card p-8 transition-all duration-300 hover:shadow-xl ring-2 ring-primary/20"
    >
      <div className="absolute -top-4 left-1/2 -translate-x-1/2 px-4 py-1.5 rounded-full bg-gradient-to-r from-primary to-accent text-white text-sm font-bold shadow-lg">
        不想等，直接開始
      </div>

      <div className="flex items-center gap-3 mb-6">
        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary to-accent flex items-center justify-center">
          <Crown className="w-5 h-5 text-white" />
        </div>
        <h3 className="text-xl font-bold text-foreground">直接購買完整課程</h3>
      </div>

      <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-orange-500/10 text-orange-600 text-xs font-bold mb-2">
        4/3 - 4/25 第二波早鳥優惠價
      </div>
      <div className="mb-2">
        <span className="text-sm text-muted-foreground line-through mr-2">NT$ 18,900</span>
        <span className="inline-flex items-center px-2 py-0.5 rounded bg-red-500/10 text-red-500 text-xs font-bold">省 NT$10,920</span>
      </div>
      <div className="mb-1">
        <span className="text-4xl font-black text-foreground">NT$ 7,980</span>
      </div>
      <p className="text-xs text-muted-foreground mb-6">
        約 HK$1,950 ／ MYR 1,110 ／ SGD 335
      </p>

      <ul className="space-y-3 mb-6">
        {[
          "17 堂完整影音課程",
          "AI 自動賺錢系統全套建置",
          "所有素材包免費贈送",
          "專屬學員社群終身存取",
          "ANDY 老師親自技術支援",
          "課程持續更新",
          "1V1 專屬顧問服務",
        ].map((feature, fi) => (
          <li key={fi} className="flex items-start gap-3">
            <div className="w-5 h-5 rounded-full bg-gradient-to-br from-primary to-accent flex items-center justify-center shrink-0 mt-0.5">
              <Check className="w-3 h-3 text-white" />
            </div>
            <span className="text-sm text-foreground">{feature}</span>
          </li>
        ))}
      </ul>

      <form onSubmit={handleFormSubmit} className="space-y-3">
        <input
          type="text"
          placeholder="你的姓名"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="w-full px-4 py-3 rounded-xl border border-border bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 text-sm"
          required
        />
        <input
          type="email"
          placeholder="你的 Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="w-full px-4 py-3 rounded-xl border border-border bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 text-sm"
          required
        />
        <input
          type="tel"
          placeholder="手機號碼"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          className="w-full px-4 py-3 rounded-xl border border-border bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 text-sm"
          required
        />
        <div className="relative">
          <input
            type={showPassword ? "text" : "password"}
            placeholder="設定登入密碼（至少 6 字元）"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full px-4 py-3 rounded-xl border border-border bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 text-sm pr-12"
            required
            minLength={6}
          />
          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
          >
            {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        </div>
        <div className="space-y-2">
          <button
            type="button"
            onClick={() => setShowContractModal(true)}
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-primary/30 text-primary hover:bg-primary/5 transition-colors text-sm font-medium"
          >
            <ScrollText className="w-4 h-4" />
            查看購課合約書
          </button>
          <label className="flex items-start gap-2.5 cursor-pointer select-none group/check">
            <input
              type="checkbox"
              checked={agreedToContract}
              onChange={(e) => setAgreedToContract(e.target.checked)}
              className="mt-0.5 w-4 h-4 rounded border-border text-primary focus:ring-primary/50 cursor-pointer accent-primary"
            />
            <span className="text-xs text-muted-foreground group-hover/check:text-foreground transition-colors leading-relaxed">
              我已閱讀並同意{" "}
              <button
                type="button"
                onClick={(e) => { e.preventDefault(); setShowContractModal(true); }}
                className="text-primary underline underline-offset-2 hover:text-primary/80"
              >
                購課合約書
              </button>
            </span>
          </label>
        </div>
        <SignaturePad onSignatureChange={setSignatureData} />
        {error && (
          <p className="text-red-500 text-sm text-center">{error}</p>
        )}
        <button
          type="submit"
          disabled={loading || !agreedToContract || !signatureData}
          className="group w-full inline-flex items-center justify-center gap-2 px-6 py-4 rounded-xl font-bold transition-all duration-300 hover:-translate-y-1 bg-gradient-to-r from-primary to-accent text-white shadow-lg shadow-primary/25 hover:shadow-xl hover:shadow-primary/40 disabled:opacity-60 disabled:cursor-not-allowed disabled:hover:translate-y-0"
        >
          {loading ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin" />
              處理中...
            </>
          ) : (
            <>
              立即購買，馬上開始
              <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
            </>
          )}
        </button>
      </form>

      <p className="text-center text-xs text-muted-foreground mt-3">
        付款後即可用此密碼登入學員後台
      </p>

      <AnimatePresence>
        {showPaymentModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md"
            onClick={() => setShowPaymentModal(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              transition={{ duration: 0.2 }}
              className="bg-card rounded-2xl border border-border shadow-2xl p-6 sm:p-8 max-w-md w-full relative"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                onClick={() => setShowPaymentModal(false)}
                className="absolute top-4 right-4 text-muted-foreground hover:text-foreground transition-colors"
              >
                <X className="w-5 h-5" />
              </button>

              <h3 className="text-xl font-bold text-foreground mb-2 text-center">選擇付款方式</h3>
              <p className="text-sm text-muted-foreground text-center mb-6">請選擇你偏好的付款方式</p>

              <div className="space-y-3">
                <button
                  onClick={handleCreditCardPayment}
                  className="w-full flex items-center gap-4 p-4 rounded-xl border-2 border-primary/30 hover:border-primary bg-primary/5 hover:bg-primary/10 transition-all duration-200 group"
                >
                  <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-primary to-accent flex items-center justify-center shrink-0">
                    <CreditCard className="w-6 h-6 text-white" />
                  </div>
                  <div className="text-left">
                    <p className="font-bold text-foreground group-hover:text-primary transition-colors">信用卡一次付清</p>
                    <p className="text-xs text-muted-foreground">安全加密線上刷卡，即時開通</p>
                  </div>
                  <ArrowRight className="w-5 h-5 text-muted-foreground group-hover:text-primary ml-auto shrink-0 group-hover:translate-x-1 transition-all" />
                </button>

                {airwallexAvailable && (
                  <button
                    onClick={handleAirwallexPayment}
                    className="w-full flex items-center gap-4 p-4 rounded-xl border-2 border-blue-500/30 hover:border-blue-500 bg-blue-500/5 hover:bg-blue-500/10 transition-all duration-200 group"
                  >
                    <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-blue-500 to-cyan-500 flex items-center justify-center shrink-0">
                      <Globe className="w-6 h-6 text-white" />
                    </div>
                    <div className="text-left">
                      <p className="font-bold text-foreground group-hover:text-blue-600 transition-colors">國際信用卡刷卡</p>
                      <p className="text-xs text-muted-foreground">支援多幣種、國際信用卡 / 銀聯卡</p>
                    </div>
                    <ArrowRight className="w-5 h-5 text-muted-foreground group-hover:text-blue-600 ml-auto shrink-0 group-hover:translate-x-1 transition-all" />
                  </button>
                )}

                <button
                  onClick={handleInstallmentPayment}
                  className="w-full flex items-center gap-4 p-4 rounded-xl border-2 border-green-500/30 hover:border-green-500 bg-green-500/5 hover:bg-green-500/10 transition-all duration-200 group"
                >
                  <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-green-500 to-emerald-500 flex items-center justify-center shrink-0">
                    <Banknote className="w-6 h-6 text-white" />
                  </div>
                  <div className="text-left">
                    <p className="font-bold text-foreground group-hover:text-green-600 transition-colors">現金分期付款</p>
                    <p className="text-xs text-muted-foreground">台灣地區適用，透過 LINE 安排分期</p>
                  </div>
                  <ArrowRight className="w-5 h-5 text-muted-foreground group-hover:text-green-600 ml-auto shrink-0 group-hover:translate-x-1 transition-all" />
                </button>

                <button
                  onClick={() => { setShowPaymentModal(false); setShowWechatAlipayModal(true); }}
                  className="w-full flex items-center gap-4 p-4 rounded-xl border-2 border-orange-500/30 hover:border-orange-500 bg-orange-500/5 hover:bg-orange-500/10 transition-all duration-200 group"
                >
                  <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#07C160] to-[#1677FF] flex items-center justify-center shrink-0">
                    <span className="text-white text-lg font-bold">¥</span>
                  </div>
                  <div className="text-left">
                    <p className="font-bold text-foreground group-hover:text-orange-600 transition-colors">微信支付 / 支付寶</p>
                    <p className="text-xs text-muted-foreground">聯繫客服安排付款</p>
                  </div>
                  <ArrowRight className="w-5 h-5 text-muted-foreground group-hover:text-orange-600 ml-auto shrink-0 group-hover:translate-x-1 transition-all" />
                </button>
              </div>

              <p className="text-center text-xs text-muted-foreground mt-4">
                <ShieldCheck className="w-3.5 h-3.5 inline mr-1" />
                所有付款資訊皆受安全加密保護
              </p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showWechatAlipayModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md"
            onClick={() => setShowWechatAlipayModal(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              transition={{ duration: 0.2 }}
              className="bg-card rounded-2xl border border-border shadow-2xl p-6 sm:p-8 max-w-sm w-full relative"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                onClick={() => setShowWechatAlipayModal(false)}
                className="absolute top-4 right-4 text-muted-foreground hover:text-foreground transition-colors"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="text-center mb-6">
                <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[#07C160] to-[#1677FF] flex items-center justify-center mx-auto mb-4">
                  <span className="text-white text-2xl font-bold">¥</span>
                </div>
                <h3 className="text-xl font-bold text-foreground mb-2">微信支付 / 支付寶</h3>
                <p className="text-sm text-muted-foreground">請聯繫我們的客服人員為您安排付款</p>
              </div>

              <div className="space-y-3">
                <a
                  href="https://lin.ee/xTi1XBz"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-[#06C755] text-white font-bold hover:bg-[#05b34d] transition-all hover:-translate-y-0.5 shadow-md"
                >
                  <MessageCircle className="w-5 h-5" />
                  LINE 聯繫客服
                </a>
                <a
                  href="https://wa.me/85251648207"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-[#25D366] text-white font-bold hover:bg-[#1da851] transition-all hover:-translate-y-0.5 shadow-md"
                >
                  <PhoneIcon className="w-5 h-5" />
                  WhatsApp 聯繫客服
                </a>
              </div>

              <p className="text-center text-xs text-muted-foreground mt-5">
                客服將協助您完成微信或支付寶付款流程
              </p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showContractModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md"
            onClick={() => setShowContractModal(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              transition={{ duration: 0.2 }}
              className="bg-card rounded-2xl border border-border shadow-2xl max-w-lg w-full relative max-h-[85vh] flex flex-col"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between p-6 border-b border-border">
                <div className="flex items-center gap-2">
                  <FileText className="w-5 h-5 text-primary" />
                  <h3 className="text-lg font-bold text-foreground">購課合約書</h3>
                </div>
                <button
                  onClick={() => setShowContractModal(false)}
                  className="text-muted-foreground hover:text-foreground transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="overflow-y-auto p-6 flex-1">
                <PurchaseAgreementContent />
              </div>

              <div className="p-6 border-t border-border space-y-3">
                <label className="flex items-start gap-2.5 cursor-pointer select-none group/check">
                  <input
                    type="checkbox"
                    checked={agreedToContract}
                    onChange={(e) => setAgreedToContract(e.target.checked)}
                    className="mt-0.5 w-4 h-4 rounded border-border text-primary focus:ring-primary/50 cursor-pointer accent-primary"
                  />
                  <span className="text-sm text-muted-foreground group-hover/check:text-foreground transition-colors">
                    我已閱讀並同意上述購課合約書
                  </span>
                </label>
                <button
                  onClick={() => setShowContractModal(false)}
                  className="w-full px-4 py-3 rounded-xl font-bold text-sm bg-gradient-to-r from-primary to-accent text-white hover:opacity-90 transition-opacity"
                >
                  確認
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
