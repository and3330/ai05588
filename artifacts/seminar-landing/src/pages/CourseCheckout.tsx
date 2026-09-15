import { useEffect, useState } from "react";
import { Link, useLocation, useRoute } from "wouter";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft,
  ShieldCheck,
  Loader2,
  Eye,
  EyeOff,
  CreditCard,
  Banknote,
  Landmark,
  X,
  MessageCircle,
  Sparkles,
  ShoppingCart,
  ArrowRight,
  Check,
  CheckCircle,
  Gift,
  UserPlus,
  FileText,
  ScrollText,
  Info,
  ExternalLink,
} from "lucide-react";
import { CONTRACT_VERSION, PurchaseAgreementContent } from "../components/PurchaseAgreement";
import { Footer } from "../components/Footer";

const SHOW_ECPAY_INSTALLMENTS = true;

const VIBE_PLAN_CODE = "ai-video-startup";
const VIBE_FALLBACK_FEATURES = [
  "從零到上線：用 AI 完整打造一個商業系統",
  "Vibecoding 工作流：自然語言 + AI 工具的開發模式",
  "無代碼建站、金流、客服、行銷一條龍",
  "AI 創業家完整課程內容，搭配影音實戰一次到位",
];
const VIBE_FALLBACK_DESC =
  "用 AI 打造你的第一個賺錢系統。從產品發想、無代碼建站、自動化行銷到金流串接，完整教你如何把一個想法，用 AI 變成可以實際營運、產生收入的事業。";

const LINE_URL = "https://lin.ee/xTi1XBz";

const COUNTRY_CODES = [
  { code: "+886", label: "🇹🇼 +886" },
  { code: "+852", label: "🇭🇰 +852" },
  { code: "+60", label: "🇲🇾 +60" },
  { code: "+65", label: "🇸🇬 +65" },
  { code: "+86", label: "🇨🇳 +86" },
  { code: "+853", label: "🇲🇴 +853" },
  { code: "+1", label: "🇺🇸 +1" },
  { code: "+81", label: "🇯🇵 +81" },
];

type Plan = {
  id: number;
  code: string;
  title: string;
  description: string | null;
  price: number;
  originalPrice?: number | null;
  badge: string | null;
  features: string[];
};

type Campaign = {
  slug: string;
  title: string;
  subtitle?: string | null;
  originalPrice: number;
  deadline: string;
  currency?: string;
};

export default function CourseCheckout() {
  const [, navigate] = useLocation();
  const [matchesProductCheckout, routeParams] = useRoute("/course/:productSlug/checkout");
  // Keep the original ai-video URL on its established, multi-plan checkout.
  // All other product slugs use the opt-in route below and require ?plan=.
  const productSlug = matchesProductCheckout ? routeParams?.productSlug : undefined;
  const isGenericCheckout = !!productSlug && productSlug !== "ai-video";
  const params = new URLSearchParams(window.location.search);
  const requestedPlanCode = params.get("plan")?.trim() || "";
  const initialPlan = isGenericCheckout ? requestedPlanCode : params.get("plan") || "ai-video-bundle";

  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [productTitle, setProductTitle] = useState("");
  const [plans, setPlans] = useState<Plan[]>([]);
  const [selectedCode, setSelectedCode] = useState<string>(initialPlan);
  const [loadingCampaign, setLoadingCampaign] = useState(true);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [countryCode, setCountryCode] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [agreedToContract, setAgreedToContract] = useState(false);
  const [showContractModal, setShowContractModal] = useState(false);
  const [hasReferralCode, setHasReferralCode] = useState(false);
  const [referralCodeInput, setReferralCodeInput] = useState("");
  const [hasPartnerCode, setHasPartnerCode] = useState(false);
  const [partnerCodeInput, setPartnerCodeInput] = useState("");
  const [partnerApplied, setPartnerApplied] = useState<{ code: string; discountAmount: number; finalPrice: number; partnerName: string | null } | null>(null);
  const [partnerError, setPartnerError] = useState("");
  const [partnerValidating, setPartnerValidating] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [showVibeModal, setShowVibeModal] = useState(false);
  const [airwallexAvailable, setAirwallexAvailable] = useState(false);
  const [isOverseas, setIsOverseas] = useState(false);

  useEffect(() => {
    if (typeof window.fbq === "function") {
      window.fbq("track", "ViewContent", {
        content_name: isGenericCheckout ? "產品結帳頁" : "AI 影音實戰 結帳頁",
        content_category: isGenericCheckout ? "product_checkout" : "ai_video_checkout",
      });
    }
  }, [isGenericCheckout]);

  useEffect(() => {
    const stored = localStorage.getItem("referral_code");
    if (stored) {
      setReferralCodeInput(stored);
      setHasReferralCode(true);
    }
  }, []);

  useEffect(() => {
    if (isGenericCheckout) {
      if (!productSlug || !requestedPlanCode) {
        setError("此結帳連結缺少必要的方案代碼，未建立任何付款。");
        setLoadingCampaign(false);
        return;
      }

      fetch(`/api/products/${encodeURIComponent(productSlug)}`)
        .then(async (r) => {
          const data = await r.json();
          if (!r.ok) throw new Error(r.status === 404 ? "找不到此產品，未建立任何付款。" : data.message || "無法載入產品資料，未建立任何付款。");
          if (data.product?.slug !== productSlug) throw new Error("產品資料不符，未建立任何付款。");
          const requestedPlan = (data.plans || []).find((p: Plan) => p.code === requestedPlanCode);
          if (!requestedPlan) throw new Error("此結帳連結的方案無效、已下架或不屬於此產品，未建立任何付款。");
          setCampaign(data.product);
          setProductTitle(data.product.title);
          // The generic route exposes only its named plan; it never selects a
          // fallback plan or price if the requested plan is unavailable.
          setPlans([requestedPlan]);
          setSelectedCode(requestedPlan.code);
        })
        .catch((loadError) => {
          setError(loadError instanceof Error ? loadError.message : "無法載入產品資料，未建立任何付款。");
        })
        .finally(() => setLoadingCampaign(false));
      return;
    }

    fetch("/api/crowdfunding/ai-video")
      .then((r) => r.json())
      .then((data) => {
        setCampaign(data.campaign);
        setPlans(data.plans || []);
        if (!data.plans?.find((p: Plan) => p.code === selectedCode) && data.plans?.[0]) {
          setSelectedCode(data.plans[0].code);
        }
      })
      .catch(() => setError("無法載入課程資料"))
      .finally(() => setLoadingCampaign(false));
  }, [isGenericCheckout, productSlug, requestedPlanCode]);

  // Region is chosen manually via the 台灣/海外 toggle (defaults to 台灣).
  // No IP geo-detection — it mislabelled many local visitors as overseas.
  useEffect(() => {
    fetch("/api/airwallex/status")
      .then((r) => r.json())
      .then((d) => setAirwallexAvailable(d.available))
      .catch(() => {});
  }, []);

  const selectedPlan = isGenericCheckout
    ? plans.find((p) => p.code === requestedPlanCode)
    : plans.find((p) => p.code === selectedCode) || plans[0];
  const basePrice = selectedPlan?.price ?? 0;
  const finalPrice = partnerApplied ? partnerApplied.finalPrice : basePrice;
  const pricePrefix = isGenericCheckout ? `${campaign?.currency || "TWD"} ` : "NT$ ";
  const summaryOriginalPrice = isGenericCheckout
    ? selectedPlan?.originalPrice ?? campaign?.originalPrice ?? 0
    : campaign?.originalPrice ?? 0;

  function validateForm(): string | null {
    if (!name.trim() || !email.trim() || !countryCode || !phone.trim() || !password) {
      return "請填寫所有欄位（包含手機國碼）";
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return "請填寫有效的 Email";
    if (password.length < 6) return "密碼至少需要 6 個字元";
    if (!agreed) return "請先勾選同意服務條款";
    if (!agreedToContract) return "請先閱讀並同意購課合約書";
    return null;
  }

  type AppliedPartner = { code: string; discountAmount: number; finalPrice: number; partnerName: string | null };

  async function runPartnerValidation(rawCode: string): Promise<{ applied: AppliedPartner | null; message: string }> {
    const code = rawCode.trim().toUpperCase();
    if (!code) return { applied: null, message: "請輸入合作碼" };
    if (!basePrice) return { applied: null, message: "請先選擇方案" };
    try {
      const planCode = selectedPlan?.code ? `&planCode=${encodeURIComponent(selectedPlan.code)}` : "";
      const res = await fetch(`/api/partner/validate/${encodeURIComponent(code)}?basePrice=${basePrice}${planCode}`);
      const data = await res.json();
      if (!data.valid) return { applied: null, message: data.message || "此合作碼無效" };
      return {
        applied: {
          code: data.code,
          discountAmount: data.discountAmount,
          finalPrice: data.finalPrice,
          partnerName: data.partnerName ?? null,
        },
        message: "",
      };
    } catch {
      return { applied: null, message: "驗證失敗，請稍後再試" };
    }
  }

  async function applyPartnerCode() {
    setPartnerError("");
    setPartnerValidating(true);
    try {
      const { applied, message } = await runPartnerValidation(partnerCodeInput);
      if (!applied) {
        setPartnerApplied(null);
        setPartnerError(message);
        return;
      }
      setPartnerApplied(applied);
      setPartnerError("");
    } finally {
      setPartnerValidating(false);
    }
  }

  function clearPartnerCode() {
    setPartnerApplied(null);
    setPartnerCodeInput("");
    setPartnerError("");
  }

  // Re-validate partner code when plan changes (price may have changed)
  useEffect(() => {
    if (partnerApplied) {
      setPartnerApplied(null);
      setPartnerError("方案已變更，請重新套用合作碼");
    }
  }, [selectedCode]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const err = validateForm();
    if (err) {
      setError(err);
      return;
    }
    // Ensure a typed-but-unapplied partner code is validated & applied before
    // opening the payment modal, so the discounted price is always used.
    if (hasPartnerCode && partnerCodeInput.trim() && !partnerApplied) {
      setPartnerValidating(true);
      const { applied, message } = await runPartnerValidation(partnerCodeInput);
      setPartnerValidating(false);
      if (!applied) {
        setPartnerApplied(null);
        setPartnerError(message);
        setError("合作碼無效，請更正後再試，或移除合作碼");
        return;
      }
      setPartnerApplied(applied);
      setPartnerError("");
    }
    if (typeof window.fbq === "function") {
      window.fbq("track", "InitiateCheckout", {
        content_name: selectedPlan?.title || (isGenericCheckout ? productTitle : "AI 影音實戰"),
        currency: "TWD",
        value: finalPrice,
      });
    }
    setShowPaymentModal(true);
  }

  const fullPhone = () => `${countryCode}${phone.trim().replace(/^0+/, "")}`;

  const effectiveReferralCode = () =>
    referralCodeInput.trim().toUpperCase() || localStorage.getItem("referral_code") || undefined;

  async function handleStripePay() {
    if (!selectedPlan) return;
    setShowPaymentModal(false);
    setLoading(true);
    setError("");
    if (typeof window.fbq === "function") {
      window.fbq("track", "AddPaymentInfo", {
        content_name: selectedPlan.title,
        currency: "TWD",
        value: finalPrice,
        payment_method: "stripe",
      });
    }
    try {
      const res = await fetch("/api/stripe/landing-checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          phone: fullPhone(),
          password,
          plan: selectedPlan.code,
          productSlug: isGenericCheckout ? productSlug : undefined,
          source: isGenericCheckout ? `product_checkout:${productSlug}` : undefined,
          contractVersion: CONTRACT_VERSION,
          referralCode: effectiveReferralCode(),
          partnerCode: hasPartnerCode && partnerApplied ? partnerApplied.code : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || "建立付款連結失敗");
        setLoading(false);
        return;
      }
      if (data.url) window.location.href = data.url;
    } catch {
      setError("網路錯誤，請稍後再試");
      setLoading(false);
    }
  }

  async function handleEcpayInstallmentPay(months: 3 | 6) {
    if (!selectedPlan) return;
    setShowPaymentModal(false);
    setLoading(true);
    setError("");
    if (typeof window.fbq === "function") {
      window.fbq("track", "AddPaymentInfo", {
        content_name: selectedPlan.title,
        currency: "TWD",
        value: finalPrice,
        payment_method: `ecpay_installment_${months}`,
      });
    }
    try {
      const res = await fetch("/api/ecpay/installment-checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          phone: fullPhone(),
          password,
          plan: selectedPlan.code,
          productSlug: isGenericCheckout ? productSlug : undefined,
          installment: months,
          contractVersion: CONTRACT_VERSION,
          referralCode: effectiveReferralCode(),
          partnerCode: hasPartnerCode && partnerApplied ? partnerApplied.code : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || "建立分期付款失敗");
        setLoading(false);
        return;
      }
      const { apiUrl, params: postParams } = data as { apiUrl: string; params: Record<string, string> };
      const form = document.createElement("form");
      form.method = "POST";
      form.action = apiUrl;
      form.acceptCharset = "UTF-8";
      form.style.display = "none";
      for (const [k, v] of Object.entries(postParams)) {
        const input = document.createElement("input");
        input.type = "hidden";
        input.name = k;
        input.value = String(v ?? "");
        form.appendChild(input);
      }
      document.body.appendChild(form);
      form.submit();
    } catch {
      setError("網路錯誤，請稍後再試");
      setLoading(false);
    }
  }

  // Crowdfunding payments via 藍新/Airwallex must durably link a pending purchase
  // row BEFORE charging (ATM can confirm days later). Create a fresh pre-order so
  // the row reflects the current plan + applied partner discount.
  async function createPreOrder(): Promise<number | null> {
    if (!selectedPlan) return null;
    try {
      const res = await fetch("/api/stripe/pre-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          phone: fullPhone(),
          password,
          plan: selectedPlan.code,
          productSlug: isGenericCheckout ? productSlug : undefined,
          contractVersion: CONTRACT_VERSION,
          referralCode: effectiveReferralCode(),
          partnerCode: hasPartnerCode && partnerApplied ? partnerApplied.code : undefined,
          source: isGenericCheckout ? `product_checkout:${productSlug}` : "ai_video_checkout",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || "建立訂單失敗");
        return null;
      }
      return data.preOrderId as number;
    } catch {
      setError("網路錯誤，請稍後再試");
      return null;
    }
  }

  async function handleNewebpayPay() {
    if (!selectedPlan) return;
    setShowPaymentModal(false);
    setLoading(true);
    setError("");
    if (typeof window.fbq === "function") {
      window.fbq("track", "AddPaymentInfo", {
        content_name: selectedPlan.title,
        currency: "TWD",
        value: finalPrice,
        payment_method: "newebpay",
      });
    }
    try {
      const pid = await createPreOrder();
      if (!pid) {
        setLoading(false);
        return;
      }
      const res = await fetch("/api/newebpay/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          phone: fullPhone(),
          password,
          plan: selectedPlan.code,
          productSlug: isGenericCheckout ? productSlug : undefined,
          contractVersion: CONTRACT_VERSION,
          referralCode: effectiveReferralCode(),
          partnerCode: hasPartnerCode && partnerApplied ? partnerApplied.code : undefined,
          preOrderId: pid,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || "建立藍新金流付款失敗");
        setLoading(false);
        return;
      }
      const { apiUrl, params: postParams } = data as { apiUrl: string; params: Record<string, string> };
      const form = document.createElement("form");
      form.method = "POST";
      form.action = apiUrl;
      form.acceptCharset = "UTF-8";
      form.style.display = "none";
      for (const [k, v] of Object.entries(postParams)) {
        const input = document.createElement("input");
        input.type = "hidden";
        input.name = k;
        input.value = String(v ?? "");
        form.appendChild(input);
      }
      document.body.appendChild(form);
      form.submit();
    } catch {
      setError("網路錯誤，請稍後再試");
      setLoading(false);
    }
  }

  async function handleAirwallexPay() {
    if (!selectedPlan) return;
    setShowPaymentModal(false);
    setLoading(true);
    setError("");
    if (typeof window.fbq === "function") {
      window.fbq("track", "AddPaymentInfo", {
        content_name: selectedPlan.title,
        currency: "TWD",
        value: finalPrice,
        payment_method: "airwallex",
      });
    }
    try {
      const pid = await createPreOrder();
      if (!pid) {
        setLoading(false);
        return;
      }
      const res = await fetch("/api/airwallex/landing-checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          phone: fullPhone(),
          password,
          plan: selectedPlan.code,
          productSlug: isGenericCheckout ? productSlug : undefined,
          contractVersion: CONTRACT_VERSION,
          referralCode: effectiveReferralCode(),
          partnerCode: hasPartnerCode && partnerApplied ? partnerApplied.code : undefined,
          preOrderId: pid,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || "建立付款連結失敗");
        setLoading(false);
        return;
      }
      if (data.url) window.location.href = data.url;
    } catch {
      setError("網路錯誤，請稍後再試");
      setLoading(false);
    }
  }

  const vibePlan = !isGenericCheckout ? plans.find((p) => p.code === VIBE_PLAN_CODE) : undefined;
  const vibeFeatures =
    vibePlan && vibePlan.features.length > 0 ? vibePlan.features : VIBE_FALLBACK_FEATURES;
  const vibeDesc =
    (vibePlan?.description && vibePlan.description.trim()) || VIBE_FALLBACK_DESC;

  function goToLine() {
    setShowPaymentModal(false);
    window.open(LINE_URL, "_blank", "noopener,noreferrer");
  }

  if (loadingCampaign) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!campaign || plans.length === 0) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background text-center px-6">
        <div>
          <p className="text-lg font-bold mb-2">{error || "找不到課程方案"}</p>
          {isGenericCheckout ? (
            <button onClick={() => window.history.back()} className="text-primary underline">
              返回上一頁
            </button>
          ) : (
            <button onClick={() => navigate("/course/ai-video")} className="text-primary underline">
              返回課程頁
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border">
        <div className="max-w-5xl mx-auto px-4 py-4 flex items-center justify-between gap-4">
          {isGenericCheckout ? (
            <button onClick={() => window.history.back()} className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
              <ArrowLeft className="w-4 h-4" /> 返回上一頁
            </button>
          ) : (
            <Link href="/course/ai-video" className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
              <ArrowLeft className="w-4 h-4" /> 回課程頁
            </Link>
          )}
          <span className="text-sm font-medium text-muted-foreground hidden sm:inline-flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-primary" /> 加密安全結帳
          </span>
        </div>
      </header>

      <div className="max-w-5xl mx-auto px-4 pt-6 sm:pt-8">
        {isGenericCheckout ? (
          <div className="rounded-2xl border border-border bg-card p-6 sm:p-8 shadow-lg">
            <p className="text-sm font-medium text-muted-foreground mb-2">產品結帳</p>
            <h1 className="text-2xl sm:text-3xl font-black">{productTitle}</h1>
            {campaign.subtitle && <p className="mt-2 text-sm text-muted-foreground">{campaign.subtitle}</p>}
          </div>
        ) : (
          <div className="rounded-2xl overflow-hidden border border-border shadow-lg">
            <img
              src="https://ictapro.b-cdn.net/ChatGPT%20Image%202026%E5%B9%B45%E6%9C%8819%E6%97%A5%20%E4%B8%8B%E5%8D%8804_02_30.png"
              alt="AI 影音實戰課程結帳橫幅"
              className="w-full h-auto block"
            />
          </div>
        )}
      </div>

      <div className="max-w-5xl mx-auto px-4 py-8 sm:py-10 grid md:grid-cols-5 gap-6 md:gap-8">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="md:col-span-3 rounded-2xl border border-border bg-card p-5 sm:p-7"
        >
          <h1 className="text-2xl font-black mb-1">完成你的報名</h1>
          <p className="text-sm text-muted-foreground mb-6">選擇方案 → 填寫資料 → 選擇付款方式</p>

          {/* Plan picker */}
          <div className="space-y-2.5 mb-6">
            <label className="block text-sm font-medium mb-1">選擇方案</label>
            {plans.map((p) => {
              const selected = p.code === selectedCode;
              const originalPrice = isGenericCheckout ? p.originalPrice ?? campaign.originalPrice : campaign.originalPrice;
              const savings = originalPrice - p.price;
              const isVibe = !isGenericCheckout && p.code === VIBE_PLAN_CODE;
              return (
                <div
                  key={p.code}
                  className={`rounded-xl border-2 transition-all ${
                    selected ? "border-primary bg-primary/5" : "border-border hover:border-primary/40"
                  }`}
                >
                  <button
                    type="button"
                      onClick={() => !isGenericCheckout && setSelectedCode(p.code)}
                      disabled={isGenericCheckout}
                    className={`w-full text-left p-4 ${isVibe ? "pb-1" : ""} focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary rounded-xl`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap mb-1">
                          <span className="font-black text-base">{p.title}</span>
                          {p.badge && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-red-500/10 text-red-500">
                              {p.badge}
                            </span>
                          )}
                        </div>
                        {p.description && (
                          <p className="text-xs text-muted-foreground">{p.description}</p>
                        )}
                      </div>
                      <div className="text-right shrink-0">
                        {(!isGenericCheckout || originalPrice > p.price) && (
                          <div className="text-xs text-muted-foreground line-through">{pricePrefix}{originalPrice.toLocaleString()}</div>
                        )}
                        <div className="text-xl font-black text-primary">{pricePrefix}{p.price.toLocaleString()}</div>
                        {savings > 0 && (
                          <div className="text-[10px] text-red-500 font-bold">省 NT$ {savings.toLocaleString()}</div>
                        )}
                      </div>
                    </div>
                  </button>
                  {isVibe && (
                    <div className="px-4 pb-3">
                      <button
                        type="button"
                        onClick={() => setShowVibeModal(true)}
                        aria-haspopup="dialog"
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-primary hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary rounded"
                      >
                        <Info className="w-3 h-3" />
                        什麼是 AI 創業家 Vibecoding 課程？
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-1.5">姓名</label>
              <input
                type="text"
                placeholder="例：王小明"
                value={name}
                autoComplete="name"
                onChange={(e) => setName(e.target.value)}
                className="w-full px-4 py-3 rounded-xl border border-border bg-background focus:outline-none focus:ring-2 focus:ring-primary/50 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1.5">Email</label>
              <input
                type="email"
                placeholder="例：you@email.com"
                value={email}
                autoComplete="email"
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-4 py-3 rounded-xl border border-border bg-background focus:outline-none focus:ring-2 focus:ring-primary/50 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1.5">手機號碼</label>
              <div className="flex gap-2">
                <select
                  value={countryCode}
                  onChange={(e) => setCountryCode(e.target.value)}
                  className="px-3 py-3 rounded-xl border border-border bg-background focus:outline-none focus:ring-2 focus:ring-primary/50 text-sm shrink-0 w-[110px]"
                  required
                >
                  <option value="" disabled>國碼</option>
                  {COUNTRY_CODES.map((c) => (
                    <option key={c.code} value={c.code}>{c.label}</option>
                  ))}
                </select>
                <input
                  type="tel"
                  placeholder="例：912345678"
                  value={phone}
                  autoComplete="tel-national"
                  onChange={(e) => setPhone(e.target.value)}
                  className="flex-1 px-4 py-3 rounded-xl border border-border bg-background focus:outline-none focus:ring-2 focus:ring-primary/50 text-sm"
                  required
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium mb-1.5">設定登入密碼</label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  placeholder="至少 6 個字元"
                  value={password}
                  autoComplete="new-password"
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-4 py-3 pr-12 rounded-xl border border-border bg-background focus:outline-none focus:ring-2 focus:ring-primary/50 text-sm"
                  required
                  minLength={6}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <p className="text-xs text-muted-foreground mt-1">付款後將寄送開課通知與課程觀看連結</p>
            </div>

            {/* Friend referral code */}
            <div className="rounded-xl border border-border bg-muted/30 p-3">
              <label className="flex items-start gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={hasReferralCode}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setHasReferralCode(checked);
                    if (!checked) setReferralCodeInput("");
                  }}
                  className="mt-0.5 w-4 h-4 rounded border-border text-primary focus:ring-primary/50 cursor-pointer shrink-0"
                />
                <span className="flex-1">
                  <span className="text-sm font-medium text-foreground flex items-center gap-1.5">
                    <UserPlus className="w-3.5 h-3.5 text-primary" />
                    我有好友推薦碼
                  </span>
                  <span className="block text-xs text-muted-foreground font-normal mt-0.5">輸入好友推薦碼，你跟好友都可額外獲得 200 積分</span>
                </span>
              </label>

              {hasReferralCode && (
                <div className="mt-3 space-y-2">
                  <input
                    type="text"
                    placeholder="請輸入好友推薦碼"
                    value={referralCodeInput}
                    onChange={(e) => setReferralCodeInput(e.target.value.toUpperCase())}
                    className="w-full px-3 py-2.5 rounded-lg border border-border bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 text-sm tracking-wider"
                  />
                  <p className="text-xs text-primary/80 flex items-center gap-1">
                    <Gift className="w-3 h-3" />
                    填好後直接結帳，積分將自動入帳
                  </p>
                </div>
              )}
            </div>

            {/* Partner / coupon code */}
            <div className="rounded-xl border border-border bg-muted/30 p-3">
              <label className="flex items-start gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={hasPartnerCode}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setHasPartnerCode(checked);
                    if (!checked) clearPartnerCode();
                  }}
                  className="mt-0.5 w-4 h-4 rounded border-border text-primary focus:ring-primary/50 cursor-pointer shrink-0"
                />
                <span className="flex-1">
                  <span className="text-sm font-medium text-foreground flex items-center gap-1.5">
                    <Gift className="w-3.5 h-3.5 text-primary" />
                    我有合作折扣碼
                  </span>
                  <span className="block text-xs text-muted-foreground font-normal mt-0.5">輸入合作夥伴提供的折扣碼，可享專屬折扣</span>
                </span>
              </label>

              {hasPartnerCode && (
                <div className="mt-3 space-y-2">
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      placeholder="輸入折扣碼"
                      value={partnerCodeInput}
                      onChange={(e) => setPartnerCodeInput(e.target.value.toUpperCase())}
                      disabled={!!partnerApplied}
                      className="flex-1 min-w-0 px-3 py-2.5 rounded-lg border border-border bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 text-sm tracking-wider disabled:bg-muted disabled:text-muted-foreground"
                    />
                    {partnerApplied ? (
                      <button
                        type="button"
                        onClick={clearPartnerCode}
                        className="w-full sm:w-auto px-4 py-2.5 rounded-lg border border-border text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                      >
                        移除折扣碼
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={applyPartnerCode}
                        disabled={partnerValidating || !partnerCodeInput.trim()}
                        className="w-full sm:w-auto px-4 py-2.5 rounded-lg bg-primary text-white text-sm font-bold hover:bg-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-1.5"
                      >
                        {partnerValidating ? (
                          <><Loader2 className="w-4 h-4 animate-spin" /> 驗證中</>
                        ) : (
                          <><CheckCircle className="w-4 h-4" /> 套用折扣碼</>
                        )}
                      </button>
                    )}
                  </div>
                  {partnerError && <p className="text-xs text-red-500">{partnerError}</p>}
                  {partnerApplied && (
                    <p className="text-xs text-green-600 font-medium flex items-center gap-1">
                      <CheckCircle className="w-3 h-3" />
                      已套用折扣碼 {partnerApplied.code}，折抵 {pricePrefix}{partnerApplied.discountAmount.toLocaleString()}
                      {partnerApplied.partnerName && <span className="text-muted-foreground font-normal">（{partnerApplied.partnerName}）</span>}
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* Terms agreement */}
            <label className="flex items-start gap-2 cursor-pointer select-none px-3 py-2.5 rounded-xl bg-muted/30">
              <input
                type="checkbox"
                checked={agreed}
                onChange={(e) => setAgreed(e.target.checked)}
                className="mt-0.5 w-4 h-4 rounded border-border text-primary focus:ring-primary/50 cursor-pointer shrink-0"
              />
              <span className="text-xs text-muted-foreground">
                我已閱讀並同意
                <a href="/terms" target="_blank" className="text-primary underline mx-1">服務條款</a>與
                <a href="/privacy" target="_blank" className="text-primary underline mx-1">隱私政策</a>，並了解本課程為線上數位課程，購買後恕不退費。
              </span>
            </label>

            {/* Course purchase contract */}
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => setShowContractModal(true)}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-primary/30 text-primary hover:bg-primary/5 transition-colors text-sm font-medium"
              >
                <ScrollText className="w-4 h-4" />
                查看購課合約書
              </button>
              <label className="flex items-start gap-2.5 cursor-pointer select-none px-3 py-2.5 rounded-xl bg-muted/30">
                <input
                  type="checkbox"
                  checked={agreedToContract}
                  onChange={(e) => setAgreedToContract(e.target.checked)}
                  className="mt-0.5 w-4 h-4 rounded border-border text-primary focus:ring-primary/50 cursor-pointer shrink-0 accent-primary"
                />
                <span className="text-xs text-muted-foreground leading-relaxed">
                  我已閱讀並同意
                  <button
                    type="button"
                    onClick={(e) => { e.preventDefault(); setShowContractModal(true); }}
                    className="text-primary underline underline-offset-2 hover:text-primary/80 mx-1"
                  >
                    購買課程合約書
                  </button>
                  （合約版本 {CONTRACT_VERSION}）
                </span>
              </label>
            </div>

            {error && (
              <div className="rounded-xl bg-red-500/10 border border-red-500/30 px-4 py-3 text-sm text-red-600">{error}</div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 px-6 py-4 rounded-xl font-black text-base bg-gradient-to-r from-primary to-accent text-white shadow-lg shadow-primary/25 hover:shadow-xl hover:shadow-primary/40 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <>
                  <ShoppingCart className="w-5 h-5" />
                  下一步 · 選擇付款方式
                </>
              )}
            </button>
          </form>
        </motion.div>

        {/* Order summary */}
        <div className="md:col-span-2">
          <div className="rounded-2xl border border-border bg-card p-5 sm:p-6 sticky top-6">
            <div className="text-xs text-muted-foreground mb-1">訂單摘要</div>
            <h2 className="text-lg font-black mb-3">{selectedPlan?.title || "—"}</h2>

            <div className="space-y-1.5 pb-4 border-b border-border">
              {(!isGenericCheckout || summaryOriginalPrice > (selectedPlan?.price ?? 0)) && (
                <div className="flex items-baseline justify-between text-sm">
                  <span className="text-muted-foreground">原價</span>
                  <span className="line-through text-muted-foreground">{pricePrefix}{summaryOriginalPrice.toLocaleString()}</span>
                </div>
              )}
              <div className="flex items-baseline justify-between">
                <span className="text-sm font-bold">{isGenericCheckout ? "方案售價" : "募資優惠價"}</span>
                <span className={`font-black text-primary ${partnerApplied ? "text-lg line-through opacity-60" : "text-3xl"}`}>{pricePrefix}{selectedPlan?.price.toLocaleString()}</span>
              </div>
              {partnerApplied && (
                <div className="flex items-baseline justify-between pt-1">
                  <span className="text-sm font-bold text-green-600 flex items-center gap-1">
                    <Gift className="w-3.5 h-3.5" /> 折扣後
                  </span>
                  <span className="text-3xl font-black text-green-600">{pricePrefix}{finalPrice.toLocaleString()}</span>
                </div>
              )}
              {selectedPlan && summaryOriginalPrice > selectedPlan.price && (
                <div className="inline-block mt-1 px-2 py-0.5 rounded-full bg-red-500/10 text-red-500 text-xs font-bold">
                  省 {pricePrefix}{(summaryOriginalPrice - selectedPlan.price).toLocaleString()} ・約 {Math.round((selectedPlan.price / summaryOriginalPrice) * 10)} 折
                </div>
              )}
              {partnerApplied && (
                <div className="mt-1 text-xs text-green-600 font-medium">
                  合作碼 {partnerApplied.code} 再折 {pricePrefix}{partnerApplied.discountAmount.toLocaleString()}
                </div>
              )}
            </div>

            {selectedPlan && selectedPlan.features.length > 0 && (
              <ul className="space-y-2 text-sm pt-4">
                {selectedPlan.features.map((f) => (
                  <li key={f} className="flex gap-2">
                    <Check className="w-4 h-4 text-primary shrink-0 mt-0.5" /> {f}
                  </li>
                ))}
              </ul>
            )}

            <div className="border-t border-border mt-4 pt-4 flex items-baseline justify-between">
              <span className="font-bold">應付總額</span>
              <span className="text-2xl font-black">{pricePrefix}{finalPrice.toLocaleString()}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Payment Modal */}
      <AnimatePresence>
        {showPaymentModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-0 sm:p-4"
            onClick={() => setShowPaymentModal(false)}
          >
            <motion.div
              initial={{ y: 30, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 30, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full sm:max-w-md bg-background rounded-t-3xl sm:rounded-3xl border border-border shadow-2xl max-h-[92vh] overflow-y-auto"
            >
              <div className="sticky top-0 bg-background/95 backdrop-blur border-b border-border px-5 py-4 flex items-center justify-between">
                <h3 className="text-lg font-black">選擇付款方式</h3>
                <button
                  type="button"
                  onClick={() => setShowPaymentModal(false)}
                  className="w-8 h-8 rounded-full hover:bg-muted flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 space-y-3">
                <div className="flex flex-col items-center gap-1.5 pb-1">
                  <div className="inline-flex rounded-lg border border-border p-0.5">
                    <button
                      type="button"
                      onClick={() => setIsOverseas(false)}
                      className={`px-4 py-1.5 text-xs font-semibold rounded-md transition-colors ${!isOverseas ? "bg-primary text-white" : "text-muted-foreground hover:text-foreground"}`}
                    >
                      台灣地區
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsOverseas(true)}
                      className={`px-4 py-1.5 text-xs font-semibold rounded-md transition-colors ${isOverseas ? "bg-primary text-white" : "text-muted-foreground hover:text-foreground"}`}
                    >
                      國際付款
                    </button>
                  </div>
                  {isOverseas && (
                    <p className="text-[11px] text-muted-foreground text-center">
                      在台灣？點「台灣地區」即可顯示藍新、綠界分期等本地付款方式
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleStripePay}
                  className="w-full flex items-center gap-3 p-4 rounded-2xl bg-gradient-to-r from-primary to-accent text-white font-bold hover:shadow-lg hover:shadow-primary/30 transition-all"
                >
                  <CreditCard className="w-6 h-6 shrink-0" />
                  <div className="flex-1 text-left">
                    <p className="text-base">信用卡一次付清</p>
                    <p className="text-xs text-white/80 font-normal">Stripe 安全加密刷卡，付款後寄送開課通知</p>
                  </div>
                  <ArrowRight className="w-5 h-5 shrink-0" />
                </button>

                {airwallexAvailable && (
                  <button
                    type="button"
                    onClick={handleAirwallexPay}
                    className="w-full flex items-center gap-3 p-4 rounded-2xl bg-card border-2 border-sky-500/40 hover:border-sky-500 hover:bg-sky-500/5 transition-all"
                  >
                    <CreditCard className="w-6 h-6 text-sky-600 shrink-0" />
                    <div className="flex-1 text-left">
                      <p className="text-base font-bold">Airwallex 信用卡一次付清</p>
                      <p className="text-xs text-muted-foreground font-normal">馬來西亞、新加坡等海外信用卡適用</p>
                    </div>
                    <ArrowRight className="w-5 h-5 text-sky-600 shrink-0" />
                  </button>
                )}

                {!isOverseas && (
                  <>
                    <button
                      type="button"
                      onClick={handleNewebpayPay}
                      className="w-full flex items-center gap-3 p-4 rounded-2xl bg-card border-2 border-teal-500/40 hover:border-teal-500 hover:bg-teal-500/5 transition-all"
                    >
                      <Landmark className="w-6 h-6 text-teal-600 shrink-0" />
                      <div className="flex-1 text-left">
                        <p className="text-base font-bold">藍新金流付款</p>
                        <p className="text-xs text-muted-foreground font-normal">信用卡一次付清、ATM 轉帳、超商繳費</p>
                      </div>
                      <ArrowRight className="w-5 h-5 text-teal-600 shrink-0" />
                    </button>

                    {SHOW_ECPAY_INSTALLMENTS && (<>
                    <button
                      type="button"
                      onClick={() => handleEcpayInstallmentPay(3)}
                      className="w-full flex items-center gap-3 p-4 rounded-2xl bg-card border-2 border-blue-500/40 hover:border-blue-500 hover:bg-blue-500/5 transition-all"
                    >
                      <CreditCard className="w-6 h-6 text-blue-600 shrink-0" />
                      <div className="flex-1 text-left">
                        <p className="text-base font-bold">綠界信用卡分 3 期</p>
                        <p className="text-xs text-muted-foreground font-normal">線上即時刷卡，分 3 期付款</p>
                      </div>
                      <ArrowRight className="w-5 h-5 text-blue-600 shrink-0" />
                    </button>

                    <button
                      type="button"
                      onClick={() => handleEcpayInstallmentPay(6)}
                      className="w-full flex items-center gap-3 p-4 rounded-2xl bg-card border-2 border-indigo-500/40 hover:border-indigo-500 hover:bg-indigo-500/5 transition-all"
                    >
                      <CreditCard className="w-6 h-6 text-indigo-600 shrink-0" />
                      <div className="flex-1 text-left">
                        <p className="text-base font-bold">綠界信用卡分 6 期</p>
                        <p className="text-xs text-muted-foreground font-normal">線上即時刷卡，分 6 期付款</p>
                      </div>
                      <ArrowRight className="w-5 h-5 text-indigo-600 shrink-0" />
                    </button>
                    </>)}

                    {!isGenericCheckout && (
                      <button
                        type="button"
                        onClick={goToLine}
                        className="w-full flex items-center gap-3 p-4 rounded-2xl bg-card border-2 border-border hover:border-primary/40 transition-all"
                      >
                        <Banknote className="w-6 h-6 text-primary shrink-0" />
                        <div className="flex-1 text-left">
                          <p className="text-base font-bold">和潤現金分期</p>
                          <p className="text-xs text-muted-foreground font-normal">透過 LINE 客服協助申請</p>
                        </div>
                        <MessageCircle className="w-5 h-5 text-[#06C755] shrink-0" />
                      </button>
                    )}
                  </>
                )}

                {!isGenericCheckout && (
                  <button
                    type="button"
                    onClick={goToLine}
                    className="w-full flex items-center gap-3 p-4 rounded-2xl bg-card border-2 border-border hover:border-primary/40 transition-all"
                  >
                    <Sparkles className="w-6 h-6 text-primary shrink-0" />
                    <div className="flex-1 text-left">
                      <p className="text-base font-bold">其他支付方式</p>
                      <p className="text-xs text-muted-foreground font-normal">微信、支付寶等請洽 LINE 客服</p>
                    </div>
                    <MessageCircle className="w-5 h-5 text-[#06C755] shrink-0" />
                  </button>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Vibecoding info modal */}
      <AnimatePresence>
        {showVibeModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
            onClick={() => setShowVibeModal(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              transition={{ duration: 0.2 }}
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-lg rounded-2xl bg-card border-2 border-primary/30 shadow-2xl shadow-primary/20 overflow-hidden max-h-[85vh] overflow-y-auto"
            >
              <button
                type="button"
                onClick={() => setShowVibeModal(false)}
                className="absolute top-3 right-3 w-8 h-8 rounded-full bg-muted/60 hover:bg-muted flex items-center justify-center transition-colors z-10"
                aria-label="關閉"
              >
                <X className="w-4 h-4" />
              </button>
              <div className="p-6 sm:p-8">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 border border-primary/20 text-primary text-xs font-bold mb-3">
                  <Sparkles className="w-3.5 h-3.5" />
                  雙課程合購
                </div>
                <h3 className="text-xl sm:text-2xl font-black mb-3">
                  AI 創業家 Vibecoding 課程
                </h3>
                <p className="text-sm text-muted-foreground leading-relaxed mb-4">
                  {vibeDesc}
                </p>
                <ul className="space-y-2 mb-5">
                  {vibeFeatures.map((t) => (
                    <li key={t} className="flex gap-2 text-sm">
                      <Check className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                      <span>{t}</span>
                    </li>
                  ))}
                </ul>
                <a
                  href="/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-sm font-bold text-primary hover:underline"
                >
                  了解更多 AI 創業家課程
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
              <div className="p-4 sm:p-5 border-t border-border bg-muted/20 flex flex-col sm:flex-row gap-2">
                <button
                  type="button"
                  onClick={() => setShowVibeModal(false)}
                  className="flex-1 px-4 py-2.5 rounded-xl font-bold text-sm border-2 border-border hover:border-primary/40 transition-all"
                >
                  關閉
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCode(VIBE_PLAN_CODE);
                    setShowVibeModal(false);
                  }}
                  className="flex-1 px-4 py-2.5 rounded-xl font-black text-sm bg-gradient-to-r from-primary to-accent text-white shadow-lg inline-flex items-center justify-center gap-1.5"
                >
                  <ShoppingCart className="w-4 h-4" />
                  選擇此方案
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Contract Modal */}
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
                <label className="flex items-start gap-2.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={agreedToContract}
                    onChange={(e) => setAgreedToContract(e.target.checked)}
                    className="mt-0.5 w-4 h-4 rounded border-border text-primary focus:ring-primary/50 cursor-pointer accent-primary"
                  />
                  <span className="text-sm text-muted-foreground">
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

      <Footer />
    </div>
  );
}
