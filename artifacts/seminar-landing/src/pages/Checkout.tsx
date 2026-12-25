import { withAiReferral } from "../lib/aiReferral";
import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Check, CheckCircle, ArrowRight, ArrowLeft, ShieldCheck, Loader2, Crown, Star, BookOpen, Cpu, Users, Headphones, RefreshCw, Gift, Eye, EyeOff, MessageCircle, Phone, CreditCard, Banknote, Landmark, X, UserPlus, FileText, ScrollText, Globe } from "lucide-react";
import { PurchaseAgreementContent, CONTRACT_VERSION } from "../components/PurchaseAgreement";
import { tracking } from "../lib/tracking";
import { SocialProofToast } from "../components/SocialProofToast";
import { useSimplified } from "../lib/useSimplified";
import { useCountdownTimer, CountdownTimer } from "../components/CountdownTimer";
import { activePrice, fetchCommercePricing, useEntrepreneurPrice } from "../lib/commerce-pricing";
import { CheckoutFaq } from "../components/CheckoutFaq";
import { CourseEnrollmentProgress } from "../components/CourseEnrollmentProgress";
import pay4uTutorial1 from "../../../../attached_assets/LINE_ALBUM_消費者繳款app操作教學_260825_1_1787652600258.jpg";
import pay4uTutorial2 from "../../../../attached_assets/LINE_ALBUM_消費者繳款app操作教學_260825_2_1787652600258.jpg";
import pay4uTutorial3 from "../../../../attached_assets/LINE_ALBUM_消費者繳款app操作教學_260825_3_1787652600258.jpg";
import pay4uTutorial4 from "../../../../attached_assets/LINE_ALBUM_消費者繳款app操作教學_260825_4_1787652600258.jpg";
import pay4uTutorial5 from "../../../../attached_assets/LINE_ALBUM_消費者繳款app操作教學_260825_5_1787652600257.jpg";
import pay4uTutorial6 from "../../../../attached_assets/LINE_ALBUM_消費者繳款app操作教學_260825_6_1787652600257.jpg";
import pay4uTutorial7 from "../../../../attached_assets/LINE_ALBUM_消費者繳款app操作教學_260825_7_1787652600257.jpg";
import pay4uTutorial8 from "../../../../attached_assets/LINE_ALBUM_消費者繳款app操作教學_260825_8_1787652600257.jpg";
import pay4uTutorial9 from "../../../../attached_assets/LINE_ALBUM_消費者繳款app操作教學_260825_9_1787652600253.jpg";

const SHOW_ECPAY_INSTALLMENTS = true;

const PAY4U_TUTORIAL_IMAGES = [
  pay4uTutorial1,
  pay4uTutorial2,
  pay4uTutorial3,
  pay4uTutorial4,
  pay4uTutorial5,
  pay4uTutorial6,
  pay4uTutorial7,
  pay4uTutorial8,
  pay4uTutorial9,
];

const features = [
  "17 堂完整影音課程",
  "AI 自動賺錢系統全套建置",
  "所有專業網站模板包",
  "AI 自動化模板教學",
  "底層 API 商用套件",
  "完整課程講義",
  "專屬學員社群終身存取",
  "ANDY 老師 1V1 親自解答",
  "課程持續更新",
  "專屬會員平台",
  "學不會免費重修保證",
];

const highlights = [
  { icon: BookOpen, text: "17 堂課 · 4 大階段", sub: "從定位到自動賺錢" },
  { icon: Cpu, text: "AI 全自動系統", sub: "建站、收款、客服、流量" },
  { icon: Users, text: "共享平台流量", sub: "一上架就有曝光" },
  { icon: Headphones, text: "老師親自解答", sub: "1V1 專屬顧問服務" },
];

const COUNTRY_CODES = [
  { code: "+886", label: "🇹🇼 +886", country: "台灣" },
  { code: "+852", label: "🇭🇰 +852", country: "香港" },
  { code: "+60", label: "🇲🇾 +60", country: "馬來西亞" },
  { code: "+65", label: "🇸🇬 +65", country: "新加坡" },
  { code: "+86", label: "🇨🇳 +86", country: "中國大陸" },
  { code: "+853", label: "🇲🇴 +853", country: "澳門" },
  { code: "+1", label: "🇺🇸 +1", country: "美國/加拿大" },
  { code: "+44", label: "🇬🇧 +44", country: "英國" },
  { code: "+81", label: "🇯🇵 +81", country: "日本" },
  { code: "+82", label: "🇰🇷 +82", country: "韓國" },
  { code: "+61", label: "🇦🇺 +61", country: "澳洲" },
  { code: "+66", label: "🇹🇭 +66", country: "泰國" },
  { code: "+84", label: "🇻🇳 +84", country: "越南" },
  { code: "+62", label: "🇮🇩 +62", country: "印尼" },
  { code: "+63", label: "🇵🇭 +63", country: "菲律賓" },
  { code: "+91", label: "🇮🇳 +91", country: "印度" },
  { code: "+64", label: "🇳🇿 +64", country: "紐西蘭" },
];

// Display currency follows the manual 台灣/海外 toggle (defaults to 台灣 / TWD).
// IMPORTANT: payment gateways (Stripe / ECPay / NewebPay) always charge in TWD —
// these are display-only conversions from the NT$ base price. Overseas visitors see
// the localised headline plus a note stating the actual NT$ charge.
const CURRENCY_META = {
  TWD: { label: "NT$", rate: 1 },
  HKD: { label: "HK$", rate: 4.09 },
  MYR: { label: "RM", rate: 7.78 },
  SGD: { label: "SGD", rate: 23.75 },
  USD: { label: "USD", rate: 31.31 },
} as const;

type CurrencyCode = keyof typeof CURRENCY_META;

function formatCurrency(twd: number, currency: CurrencyCode): string {
  const m = CURRENCY_META[currency];
  return `${m.label} ${Math.round(twd / m.rate).toLocaleString()}`;
}

import { CohortSelector, CohortPaymentConfirmation, useCohorts, useCohortPaymentConfirmation, canSelectPhysical, newStudentPrice, isBookable, type Gateway } from "../lib/cohorts";

export default function Checkout({ source, autoPartnerCode }: { source?: string; autoPartnerCode?: string } = {}) {
  const [physicalPlan, setPhysicalPlan] = useState<{ price?: number; includesPhysicalClass?: boolean; allowPhysicalAddon?: boolean; grantsCourseCodes?: string[] } | null>(null);
  const [physicalPlanError, setPhysicalPlanError] = useState("");
  const [physicalPlanLoading, setPhysicalPlanLoading] = useState(true);
  const includesPhysicalClass = physicalPlan?.includesPhysicalClass === true;
  const physicalAllowed = canSelectPhysical(physicalPlan ?? undefined);
  const cohortState = useCohorts(physicalAllowed ? physicalPlan?.grantsCourseCodes ?? ["vibecoding"] : [], "", String(includesPhysicalClass));
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/products/vibecoding", { signal: controller.signal }).then(async response => {
      const data = await response.json();
      if (!response.ok || !Array.isArray(data.plans)) throw new Error(data.message || "無法確認實體課加購資格");
      const plan = data.plans.find((p: { code: string }) => p.code === "seminar");
      // The backend still supports the legacy seminar code when it has no DB
      // plan row. Preserve that route and its default-allowed optional seats;
      // newer catalogue plans must not silently replace the buyer's plan code.
      setPhysicalPlan(plan ?? { allowPhysicalAddon: true, grantsCourseCodes: ["vibecoding"] });
    }).catch(e => { if (!controller.signal.aborted) setPhysicalPlanError(e instanceof Error ? e.message : "無法確認實體課加購資格"); })
      .finally(() => { if (!controller.signal.aborted) setPhysicalPlanLoading(false); });
    return () => controller.abort();
  }, []);
  async function payPhysical(gateway: Gateway, installment?: number) {
    if (!cohortState.selectedId && !includesPhysicalClass) return false;
    setShowPaymentModal(false);
    setShowInstallmentTutorial(false);
    setLoading(true);
    try {
      if (!physicalAllowed) throw new Error("此方案不開放加購實體課");
      if (!name.trim() || !email.trim() || !countryCode || !phone.trim() || password.length < 6) throw new Error("請重新確認所有聯絡資料與密碼");
      if (!cohortState.selected || !isBookable(cohortState.selected)) throw new Error("請重新選擇開放報名的梯次");
      if (!agreedToContract) throw new Error("請同意購課合約");
      if (gateway === "ecpay" && physicalPayableTotal < 5000) throw new Error("綠界信用卡分期最低金額為 TWD 5,000，請選擇其他付款方式");
      await physicalPayment.pay({ cohortId: cohortState.selected.id, mode: "bundle", planCode: "seminar", gateway, installment,
        name: name.trim(), email: email.trim(), phone: `${countryCode}${phone.trim().replace(/^0+/, "")}`, password,
        contractVersion: CONTRACT_VERSION, partnerCode: hasPartnerCode ? partnerApplied?.code : undefined,
        referralCode: referralCodeInput.trim() || localStorage.getItem("referral_code") || undefined, source: checkoutSource }, physicalPayableTotal);
    } catch (e) { setError(e instanceof Error ? e.message : "付款失敗"); }
    finally { setLoading(false); }
    return true;
  }
  const checkoutSource = withAiReferral(
    source ||
    (typeof window !== "undefined"
      ? new URLSearchParams(window.location.search).get("src") || ""
      : "")) || undefined;
  const [simplified, setSimplified] = useState(
    typeof window !== "undefined" && new URLSearchParams(window.location.search).get("lang") === "cn",
  );
  useSimplified(simplified);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [countryCode, setCountryCode] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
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
  const [showContactChoice, setShowContactChoice] = useState(false);
  const [showContractModal, setShowContractModal] = useState(false);
  const [showInstallmentTutorial, setShowInstallmentTutorial] = useState(false);
  const [installmentTutorialStep, setInstallmentTutorialStep] = useState(0);
  const [agreedToContract, setAgreedToContract] = useState(false);
  const [preOrderId, setPreOrderId] = useState<number | null>(null);
  const [preOrderCreated, setPreOrderCreated] = useState(false);
  const [airwallexAvailable, setAirwallexAvailable] = useState(false);
  const [currency, setCurrency] = useState<CurrencyCode>("TWD");
  const apiBase = "/api";
  // Overseas = non-TWD region. These visitors can only pay via Stripe / Airwallex;
  // all TWD-only local methods (藍新、綠界分期、和潤現金分期) are hidden and other
  // currencies / 支付寶 / 微信 are routed to customer service (LINE or WhatsApp).
  const isOverseas = currency !== "TWD";
  // 倒數結束後，這頁的價格（含送往後端的收款金額）真的調漲 NT$100。
  const remaining = useCountdownTimer();
  const priceExpired = remaining !== null && remaining <= 0;
  // 標準價只來自 /api/commerce-pricing；未載入、停售或讀取失敗時 basePrice 為 0 並阻擋付款（不使用硬碼備援價）。
  const entPricing = useEntrepreneurPrice();
  const standardPrice = entPricing.price;
  const basePrice = includesPhysicalClass && physicalPlan?.price != null ? physicalPlan.price : (standardPrice ?? 0);
  const priceReady = (includesPhysicalClass && physicalPlan?.price != null) || standardPrice != null;
  const physicalPayableTotal = (partnerApplied?.finalPrice ?? basePrice) + (includesPhysicalClass || !cohortState.selected ? 0 : newStudentPrice(cohortState.selected));
  const physicalPayment = useCohortPaymentConfirmation(JSON.stringify([
    physicalPlan, cohortState.selectedId, cohortState.selected, physicalPayableTotal, name, email, countryCode,
    phone, password, agreedToContract, partnerApplied, hasPartnerCode, referralCodeInput, checkoutSource,
  ]));
  useEffect(() => { cohortState.setSelectedId(""); setShowPaymentModal(false); }, [physicalAllowed, includesPhysicalClass]);

  // 保留優惠狀態變更時的付款連結清除機制；標準新客價不再依倒數改變。
  // 預購單（其金額會與實際收款金額不符，導致 ATM 等非即時付款對帳失敗無法開通），
  // 並清掉用舊底價算出的合作碼折扣，確保畫面顯示價與實際收款價一致。
  const prevPriceExpiredRef = useRef(priceExpired);
  useEffect(() => {
    if (prevPriceExpiredRef.current === priceExpired) return;
    prevPriceExpiredRef.current = priceExpired;
    setPreOrderCreated(false);
    setPreOrderId(null);
    // 關閉付款方式視窗，強制以新價格重新送出、重建預購單
    setShowPaymentModal(false);
    setShowInstallmentTutorial(false);
    setShowContactChoice(false);
    if (partnerApplied) {
      setPartnerApplied(null);
      setPartnerError("優惠時間已變更，請重新套用合作碼");
    }
  }, [priceExpired, partnerApplied]);

  function closePaymentModal() {
    setShowPaymentModal(false);
    setShowContactChoice(false);
  }

  function openInstallmentTutorial() {
    setShowPaymentModal(false);
    setInstallmentTutorialStep(0);
    setShowInstallmentTutorial(true);
  }

  function closeInstallmentTutorial() {
    setShowInstallmentTutorial(false);
    setShowPaymentModal(true);
  }

  useEffect(() => {
    tracking.viewContent("checkout");
  }, []);

  useEffect(() => {
    const stored = localStorage.getItem("referral_code");
    if (stored) {
      setReferralCodeInput(stored);
      setHasReferralCode(true);
    }
    fetch(`${apiBase}/airwallex/status`)
      .then((r) => r.json())
      .then((d) => setAirwallexAvailable(d.available))
      .catch(() => {});
  }, []);

  type AppliedPartner = { code: string; discountAmount: number; finalPrice: number; partnerName: string | null };

  async function runPartnerValidation(rawCode: string): Promise<{ applied: AppliedPartner | null; message: string }> {
    const code = rawCode.trim().toUpperCase();
    if (!code) return { applied: null, message: "請輸入合作碼" };
    if (!priceReady || basePrice <= 0) return { applied: null, message: "價格尚未載入，請稍後再試" };
    try {
      const res = await fetch(`${apiBase}/partner/validate/${encodeURIComponent(code)}?basePrice=${basePrice}&planCode=seminar`);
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
      if (preOrderCreated) {
        setPreOrderCreated(false);
        setPreOrderId(null);
      }
    } finally {
      setPartnerValidating(false);
    }
  }

  // 從廣告頁（如 VSL 感恩節）帶入的優惠碼：進結帳區即自動驗證並套用，
  // 使用者不必再手動輸入一次。優惠倒數結束（priceExpired）則不自動套用。
  const autoAppliedRef = useRef(false);
  useEffect(() => {
    if (!autoPartnerCode || autoAppliedRef.current || priceExpired) return;
    autoAppliedRef.current = true;
    setHasPartnerCode(true);
    setPartnerCodeInput(autoPartnerCode);
    (async () => {
      setPartnerValidating(true);
      const { applied, message } = await runPartnerValidation(autoPartnerCode);
      setPartnerValidating(false);
      if (applied) {
        setPartnerApplied(applied);
        setPartnerError("");
        if (preOrderCreated) {
          setPreOrderCreated(false);
          setPreOrderId(null);
        }
      } else {
        setPartnerError(message);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoPartnerCode, priceExpired]);

  function clearPartnerCode() {
    setPartnerApplied(null);
    setPartnerCodeInput("");
    setPartnerError("");
    if (preOrderCreated) {
      setPreOrderCreated(false);
      setPreOrderId(null);
    }
  }

  async function handleFormSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (physicalPlanLoading) { setError("正在確認方案，請稍後再試"); return; }
    if (!priceReady || !Number.isSafeInteger(basePrice) || basePrice <= 0) {
      setError(entPricing.loading ? "正在載入價格，請稍後再試" : "目前無法取得有效價格或方案未開放，未建立付款。請重新整理後再試。"); return;
    }
    if (!(includesPhysicalClass && physicalPlan?.price != null)) {
      // 付款前向伺服器重新確認標準價；與畫面不同時停止並更新畫面，不靜默改用新價格。
      try {
        const fresh = activePrice((await fetchCommercePricing(true)).entrepreneur);
        if (fresh !== basePrice) {
          entPricing.retry();
          setError(fresh == null ? "此方案目前已停止販售，未建立付款。" : `價格已更新為 NT$ ${fresh.toLocaleString()}，畫面已更新，請確認後再送出。`);
          return;
        }
      } catch {
        setError("無法向伺服器確認最新價格，未建立付款。請稍後再試。"); return;
      }
    }
    if (includesPhysicalClass && (!cohortState.selected || !isBookable(cohortState.selected))) {
      setError("此方案含實體課，請先選擇開放報名的梯次"); return;
    }
    if (cohortState.selectedId && (!physicalAllowed || !cohortState.selected || !isBookable(cohortState.selected))) {
      setError("請重新確認可加購的實體課梯次"); return;
    }

    const fullPhone = `${countryCode}${phone.trim().replace(/^0+/, '')}`;
    if (!name.trim() || !email.trim() || !countryCode || !phone.trim() || !password) {
      setError("請填寫所有欄位（包含手機國碼）");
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

    // Ensure a typed-but-unapplied partner code is validated & applied before
    // checkout, so the discounted price is always used instead of being silently
    // ignored and charging full price.
    let effectivePartner = hasPartnerCode && partnerApplied ? partnerApplied : null;
    let partnerCodeJustApplied = false;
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
      effectivePartner = applied;
      partnerCodeJustApplied = true;
    }

    if (cohortState.selectedId) { setShowPaymentModal(true); return; }
    // Reuse an existing pre-order only when the discount didn't just change.
    if (preOrderCreated && !partnerCodeJustApplied) {
      setShowPaymentModal(true);
      return;
    }

    setLoading(true);
    try {
      const effectiveRefCode = referralCodeInput.trim().toUpperCase() || localStorage.getItem("referral_code") || undefined;
      if (effectiveRefCode) {
        localStorage.setItem("referral_code", effectiveRefCode);
        fetch(`${apiBase}/referral/track`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: email.trim(), referralCode: effectiveRefCode, source: "checkout_input" }),
        }).catch(() => {});
      }

      const partnerCodeForOrder = effectivePartner ? effectivePartner.code : undefined;

      const res = await fetch(`${apiBase}/stripe/pre-order`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          phone: fullPhone,
          password,
          plan: "seminar",
          referralCode: effectiveRefCode,
          partnerCode: partnerCodeForOrder,
          contractVersion: CONTRACT_VERSION,
          source: checkoutSource,
          priceExpired,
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
          content_name: "AI創業家｜用AI打造你的第一個賺錢系統",
          currency: "TWD",
          value: basePrice,
        });
      }
      if (typeof window.gtag === "function") {
        window.gtag("event", "begin_checkout", {
          currency: "TWD",
          value: basePrice,
          items: [{ item_name: "AI創業家｜用AI打造你的第一個賺錢系統", price: basePrice }],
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
    if (await payPhysical("stripe")) return;
    setShowPaymentModal(false);
    setLoading(true);
    try {
      const effectiveRefCode = referralCodeInput.trim().toUpperCase() || localStorage.getItem("referral_code") || undefined;
      const fullPhone = `${countryCode}${phone.trim().replace(/^0+/, '')}`;

      const res = await fetch(`${apiBase}/stripe/landing-checkout`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          phone: fullPhone,
          password,
          plan: "seminar",
          referralCode: effectiveRefCode,
          partnerCode: hasPartnerCode && partnerApplied ? partnerApplied.code : undefined,
          contractVersion: CONTRACT_VERSION,
          preOrderId,
          priceExpired,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.message || "建立付款連結失敗");
        return;
      }

      if (data.url) {
        if (typeof window.fbq === "function") {
          window.fbq("track", "AddPaymentInfo", {
            content_name: "AI創業家｜用AI打造你的第一個賺錢系統",
            currency: "TWD",
            value: basePrice,
          });
        }
        if (typeof window.gtag === "function") {
          window.gtag("event", "add_payment_info", {
            currency: "TWD",
            value: basePrice,
            payment_type: "credit_card",
            items: [{ item_name: "AI創業家｜用AI打造你的第一個賺錢系統", price: basePrice }],
          });
        }
        window.location.href = data.url;
      }
    } catch {
      setError("網路錯誤，請稍後再試");
    } finally {
      setLoading(false);
    }
  }

  async function handleAirwallexPayment() {
    if (await payPhysical("airwallex")) return;
    setShowPaymentModal(false);
    setLoading(true);
    try {
      const effectiveRefCode = referralCodeInput.trim().toUpperCase() || localStorage.getItem("referral_code") || undefined;
      const fullPhone = `${countryCode}${phone.trim().replace(/^0+/, '')}`;

      const res = await fetch(`${apiBase}/airwallex/landing-checkout`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          phone: fullPhone,
          password,
          plan: "seminar",
          referralCode: effectiveRefCode,
          partnerCode: hasPartnerCode && partnerApplied ? partnerApplied.code : undefined,
          contractVersion: CONTRACT_VERSION,
          preOrderId,
          priceExpired,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.message || "建立付款連結失敗");
        return;
      }

      if (typeof window.fbq === "function") {
        window.fbq("track", "AddPaymentInfo", {
          content_name: "AI創業家｜用AI打造你的第一個賺錢系統",
          currency: "TWD",
          value: basePrice,
        });
      }
      if (typeof window.gtag === "function") {
        window.gtag("event", "add_payment_info", {
          currency: "TWD",
          value: basePrice,
          payment_type: "airwallex",
          items: [{ item_name: "AI創業家｜用AI打造你的第一個賺錢系統", price: basePrice }],
        });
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

  async function handleEcpayInstallmentPayment(months: 3 | 6) {
    if (await payPhysical("ecpay", months)) return;
    setShowPaymentModal(false);
    setLoading(true);
    try {
      const effectiveRefCode = referralCodeInput.trim().toUpperCase() || localStorage.getItem("referral_code") || undefined;
      const fullPhone = `${countryCode}${phone.trim().replace(/^0+/, '')}`;

      const res = await fetch(`${apiBase}/ecpay/installment-checkout`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          phone: fullPhone,
          password,
          plan: "seminar",
          installment: months,
          referralCode: effectiveRefCode,
          partnerCode: hasPartnerCode && partnerApplied ? partnerApplied.code : undefined,
          contractVersion: CONTRACT_VERSION,
          preOrderId,
          priceExpired,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.message || "建立綠界分期付款失敗");
        setLoading(false);
        return;
      }

      if (typeof window.fbq === "function") {
        window.fbq("track", "AddPaymentInfo", {
          content_name: "AI創業家｜用AI打造你的第一個賺錢系統",
          currency: "TWD",
          value: basePrice,
        });
      }
      if (typeof window.gtag === "function") {
        window.gtag("event", "add_payment_info", {
          currency: "TWD",
          value: basePrice,
          payment_type: `ecpay_installment_${months}`,
          items: [{ item_name: "AI創業家｜用AI打造你的第一個賺錢系統", price: basePrice }],
        });
      }

      const { apiUrl, params } = data as { apiUrl: string; params: Record<string, string> };
      const form = document.createElement("form");
      form.method = "POST";
      form.action = apiUrl;
      form.acceptCharset = "UTF-8";
      form.style.display = "none";
      for (const [k, v] of Object.entries(params)) {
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

  async function handleNewebpayPayment() {
    if (await payPhysical("newebpay")) return;
    setShowPaymentModal(false);
    setLoading(true);
    try {
      const effectiveRefCode = referralCodeInput.trim().toUpperCase() || localStorage.getItem("referral_code") || undefined;
      const fullPhone = `${countryCode}${phone.trim().replace(/^0+/, '')}`;

      const res = await fetch(`${apiBase}/newebpay/checkout`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          phone: fullPhone,
          password,
          plan: "seminar",
          referralCode: effectiveRefCode,
          partnerCode: hasPartnerCode && partnerApplied ? partnerApplied.code : undefined,
          contractVersion: CONTRACT_VERSION,
          preOrderId,
          priceExpired,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.message || "建立藍新金流付款失敗");
        setLoading(false);
        return;
      }

      if (typeof window.fbq === "function") {
        window.fbq("track", "AddPaymentInfo", {
          content_name: "AI創業家｜用AI打造你的第一個賺錢系統",
          currency: "TWD",
          value: basePrice,
        });
      }
      if (typeof window.gtag === "function") {
        window.gtag("event", "add_payment_info", {
          currency: "TWD",
          value: basePrice,
          payment_type: "newebpay_atm",
          items: [{ item_name: "AI創業家｜用AI打造你的第一個賺錢系統", price: basePrice }],
        });
      }

      const { apiUrl, params } = data as { apiUrl: string; params: Record<string, string> };
      const form = document.createElement("form");
      form.method = "POST";
      form.action = apiUrl;
      form.acceptCharset = "UTF-8";
      form.style.display = "none";
      for (const [k, v] of Object.entries(params)) {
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

  async function handleInstallmentPayment() {
    if (await payPhysical("pay4u")) return;
    if (loading) return;
    setShowInstallmentTutorial(false);
    setLoading(true);
    try {
      const effectiveRefCode = referralCodeInput.trim().toUpperCase() || localStorage.getItem("referral_code") || undefined;
      const fullPhone = `${countryCode}${phone.trim().replace(/^0+/, '')}`;

      const res = await fetch(`${apiBase}/pay4u/landing-checkout`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          phone: fullPhone,
          password,
          plan: "seminar",
          referralCode: effectiveRefCode,
          partnerCode: hasPartnerCode && partnerApplied ? partnerApplied.code : undefined,
          contractVersion: CONTRACT_VERSION,
          preOrderId,
          priceExpired,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.message || "建立無卡分期申請失敗");
        return;
      }

      if (data.url) {
        if (typeof window.fbq === "function") {
          window.fbq("track", "AddPaymentInfo", {
            content_name: "AI創業家｜用AI打造你的第一個賺錢系統",
            currency: "TWD",
            value: basePrice,
          });
        }
        if (typeof window.gtag === "function") {
          window.gtag("event", "add_payment_info", {
            currency: "TWD",
            value: basePrice,
            payment_type: "installment_pay4u",
            items: [{ item_name: "AI創業家｜用AI打造你的第一個賺錢系統", price: basePrice }],
          });
        }
        window.location.href = data.url;
      }
    } catch {
      setError("網路錯誤，請稍後再試");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-background relative overflow-hidden">
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[800px] bg-primary/8 rounded-full blur-[150px] pointer-events-none" />
      <div className="absolute bottom-0 right-0 w-[500px] h-[500px] bg-accent/8 rounded-full blur-[120px] pointer-events-none" />
      <div className="relative z-10 container mx-auto px-4 sm:px-6 lg:px-8 py-12 md:py-20">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="text-center mb-12"
        >
          <img
            src="https://ictapro.b-cdn.net/ChatGPT%20Image%202026%E5%B9%B45%E6%9C%8819%E6%97%A5%20%E4%B8%8B%E5%8D%8804_13_47.png"
            alt="AI 創業家｜用 AI 打造你的第一個賺錢系統"
            className="w-full max-w-3xl mx-auto mb-8 rounded-2xl shadow-xl shadow-primary/10 border border-border"
            loading="eager"
          />
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 border border-primary/20 text-primary mb-6">
            <Crown className="w-4 h-4" />
            <span className="text-sm font-bold tracking-wide">說明會限定優惠</span>
          </div>
          <h1 className="text-3xl md:text-5xl font-black text-foreground mb-4 leading-tight">
            AI 創業家<br className="hidden md:block" />
            <span className="bg-gradient-to-r from-primary via-accent to-primary bg-clip-text text-transparent">用 AI 打造你的第一個賺錢系統</span>
          </h1>
          <p className="text-lg text-muted-foreground max-w-xl mx-auto">
            不寫程式，用 AI 建立你的收入機器。17 堂課帶你完成完整佈局。
          </p>
          {!source && <CourseEnrollmentProgress />}
        </motion.div>

        <div className="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
          <motion.div
            initial={{ opacity: 0, x: -30 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.6, delay: 0.2 }}
            className="space-y-6"
          >
            <div className="grid grid-cols-2 gap-4">
              {highlights.map((h, i) => (
                <div key={i} className="p-4 rounded-xl bg-card border border-border">
                  <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-primary/20 to-accent/20 flex items-center justify-center mb-3">
                    <h.icon className="w-5 h-5 text-primary" />
                  </div>
                  <h3 className="text-sm font-bold text-foreground mb-0.5">{h.text}</h3>
                  <p className="text-xs text-muted-foreground">{h.sub}</p>
                </div>
              ))}
            </div>

            <div className="bg-card border border-border rounded-2xl p-6">
              <h3 className="text-lg font-bold text-foreground mb-4 flex items-center gap-2">
                <Gift className="w-5 h-5 text-accent" />
                報名即享全部內容
              </h3>
              <ul className="space-y-2.5">
                {features.map((feature, fi) => (
                  <li key={fi} className="flex items-start gap-3">
                    <div className="w-5 h-5 rounded-full bg-gradient-to-br from-primary to-accent flex items-center justify-center shrink-0 mt-0.5">
                      <Check className="w-3 h-3 text-white" />
                    </div>
                    <span className="text-sm text-foreground">{feature}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="flex items-center gap-3 px-5 py-4 rounded-xl bg-gradient-to-r from-primary/5 to-accent/5 border border-primary/20">
              <ShieldCheck className="w-6 h-6 text-primary shrink-0" />
              <div>
                <p className="text-sm font-bold text-foreground">學不會？免費重來！</p>
                <p className="text-xs text-muted-foreground">認真學完仍做不出來，免費重修直到學會</p>
              </div>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, x: 30 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.6, delay: 0.3 }}
          >
            <div className="sticky top-8 rounded-2xl border-2 border-primary/40 bg-card p-8 shadow-xl shadow-primary/5 ring-1 ring-primary/10">
              <CountdownTimer remaining={remaining} />
              <div className="text-center mb-6">
                <div className="flex items-center justify-center gap-1 mb-3">
                  {[...Array(5)].map((_, i) => (
                    <Star key={i} className="w-4 h-4 text-yellow-500 fill-yellow-500" />
                  ))}
                </div>
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-orange-500/10 text-orange-600 text-xs font-bold mb-3">
                  前 1000 名學員優惠
                </div>
                <div className="inline-flex items-center px-5 py-2 rounded-full bg-red-500 text-white text-2xl font-black shadow-lg mb-3">新客優惠</div>
                {!priceReady && (
                  <div role={entPricing.loading ? "status" : "alert"} className="mb-2 rounded-lg bg-muted px-3 py-2 text-sm" data-testid="text-price-unavailable">
                    {entPricing.loading ? "價格載入中…" : <>無法取得價格，暫停付款。<button type="button" className="underline font-bold" onClick={entPricing.retry}>重新載入</button></>}
                  </div>
                )}
                <div className="mb-1">
                  {!priceReady ? null : partnerApplied ? (
                    <>
                      <span className="text-2xl font-bold text-muted-foreground line-through mr-2">{formatCurrency(basePrice, currency)}</span>
                      <span className="text-5xl font-black text-primary">{formatCurrency(partnerApplied.finalPrice, currency)}</span>
                    </>
                  ) : (
                    <span className="text-5xl font-black text-foreground">{formatCurrency(basePrice, currency)}</span>
                  )}
                </div>
                {partnerApplied && (
                  <p className="text-sm text-primary font-bold">
                    🎁 合作碼 {partnerApplied.code} 折抵 {formatCurrency(partnerApplied.discountAmount, currency)}
                    {partnerApplied.partnerName && <span className="text-muted-foreground font-normal">（{partnerApplied.partnerName}）</span>}
                  </p>
                )}
                <p className="text-sm text-muted-foreground">說明會限定優惠價</p>
                <p className="text-xs text-muted-foreground mt-1">
                  {(() => {
                    const twd = partnerApplied ? partnerApplied.finalPrice : basePrice;
                    if (currency === "TWD") {
                      const hkd = Math.round(twd / 4.09);
                      const myr = Math.round(twd / 7.78);
                      const sgd = Math.round(twd / 23.75);
                      const usd = Math.round(twd / 31.31);
                      return `約 HK$${hkd.toLocaleString()} ／ MYR ${myr.toLocaleString()} ／ SGD ${sgd.toLocaleString()} ／ USD ${usd.toLocaleString()}`;
                    }
                    const parts = [`實際以台幣 ${formatCurrency(twd, "TWD")} 收款`];
                    if (currency !== "USD") parts.push(`約 ${formatCurrency(twd, "USD")}`);
                    return parts.join(" ／ ");
                  })()}
                </p>
                <p className="text-xs text-accent font-bold mt-3 animate-pulse">
                  🎁 限時再贈送價值 30 萬的完整變現封包檔案直接下載！
                </p>
              </div>

              <div className="w-full h-px bg-border my-6" />

              {physicalPlanLoading ? <p role="status" className="my-4 text-sm">正在確認實體課加購資格…</p>
                : physicalPlanError ? <p role="alert" className="my-4 text-sm">{physicalPlanError}</p>
                : physicalAllowed ? <CohortSelector state={cohortState} onlineTotal={partnerApplied?.finalPrice ?? basePrice} includedInPlan={includesPhysicalClass} />
                : <p className="my-4 text-sm text-muted-foreground" data-testid="physical-addon-disabled">此方案不開放加購實體課。</p>}
              <CohortPaymentConfirmation state={physicalPayment} onError={setError} validate={() => !physicalAllowed || !cohortState.selected || !isBookable(cohortState.selected) || !agreedToContract || !name.trim() || !email.trim() || !countryCode || !phone.trim() || password.length < 6 ? "請重新確認方案、梯次、聯絡資料與購課合約" : null} />
              <form onSubmit={handleFormSubmit} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-foreground mb-1.5">你的姓名</label>
                  <input
                    type="text"
                    placeholder="例：王小明"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full px-4 py-3 rounded-xl border border-border bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 text-sm"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-foreground mb-1.5">你的 Email</label>
                  <input
                    type="email"
                    placeholder="例：you@email.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-4 py-3 rounded-xl border border-border bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 text-sm"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-foreground mb-1.5">手機號碼</label>
                  <div className="flex gap-2">
                    <select
                      value={countryCode}
                      onChange={(e) => setCountryCode(e.target.value)}
                      className="px-3 py-3 rounded-xl border border-border bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 text-sm shrink-0 w-[120px]"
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
                      onChange={(e) => setPhone(e.target.value)}
                      className="flex-1 px-4 py-3 rounded-xl border border-border bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 text-sm"
                      required
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-foreground mb-1.5">設定登入密碼</label>
                  <div className="relative">
                    <input
                      type={showPassword ? "text" : "password"}
                      placeholder="至少 6 個字元"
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
                  <p className="text-xs text-muted-foreground mt-1">付款後即可用此密碼登入學員後台</p>
                </div>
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
                      className="mt-0.5 w-4 h-4 rounded border-border text-primary focus:ring-primary/50 cursor-pointer"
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
                      className="mt-0.5 w-4 h-4 rounded border-border text-primary focus:ring-primary/50 cursor-pointer"
                    />
                    <span className="flex-1">
                      <span className="text-sm font-medium text-foreground flex items-center gap-1.5">
                        <Gift className="w-3.5 h-3.5 text-primary" />
                        我有活動合作碼
                      </span>
                      <span className="block text-xs text-muted-foreground font-normal mt-0.5">輸入活動合作碼可獲得專屬折扣</span>
                    </span>
                  </label>

                  {hasPartnerCode && (
                    <div className="mt-3 space-y-2">
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="text"
                          placeholder="輸入活動合作碼"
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
                            移除合作碼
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
                              <><CheckCircle className="w-4 h-4" /> 套用合作碼</>
                            )}
                          </button>
                        )}
                      </div>
                      {partnerError && <p className="text-xs text-red-500">{partnerError}</p>}
                      {partnerApplied && (
                        <p className="text-xs text-green-600 font-medium flex items-center gap-1">
                          <CheckCircle className="w-3 h-3" />
                          已套用合作碼，折抵 NT$ {partnerApplied.discountAmount.toLocaleString()}
                        </p>
                      )}
                    </div>
                  )}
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

                {error && (
                  <p className="text-red-500 text-sm text-center">{error}</p>
                )}

                <button
                  type="submit"
                  disabled={loading || !agreedToContract || !priceReady}
                  className="group w-full inline-flex items-center justify-center gap-2 px-6 py-4 rounded-xl font-bold transition-all duration-300 hover:-translate-y-1 bg-gradient-to-r from-primary to-accent text-white shadow-lg shadow-primary/25 hover:shadow-xl hover:shadow-primary/40 disabled:opacity-60 disabled:cursor-not-allowed disabled:hover:translate-y-0 text-lg"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" />
                      處理中...
                    </>
                  ) : (
                    <>
                      立即報名，馬上開始
                      <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
                    </>
                  )}
                </button>
              </form>

              <p className="text-center text-xs text-muted-foreground mt-4">
                付款後系統自動建立帳號，登入資訊會寄到你的 Email
              </p>

              <div className="mt-6 flex items-center justify-center gap-4 text-xs text-muted-foreground">
                <span className="flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5" /> 安全加密付款
                </span>
                <span className="flex items-center gap-1">
                  <RefreshCw className="w-3.5 h-3.5" /> 課程終身更新
                </span>
              </div>

              <div className="mt-6 bg-muted/40 rounded-xl p-4 border border-border/60">
                <p className="text-xs font-semibold text-foreground mb-2">購買課程後，即享以下免費服務：</p>
                <ul className="text-xs text-muted-foreground space-y-1">
                  <li className="flex items-center gap-1.5">
                    <Check className="w-3 h-3 text-green-500 shrink-0" /> 全部線上課程內容
                  </li>
                  <li className="flex items-center gap-1.5">
                    <Check className="w-3 h-3 text-green-500 shrink-0" /> 贈送積分點數
                  </li>
                  <li className="flex items-center gap-1.5">
                    <Check className="w-3 h-3 text-green-500 shrink-0" /> 免費資源下載
                  </li>
                  <li className="flex items-center gap-1.5">
                    <Check className="w-3 h-3 text-green-500 shrink-0" /> 老師文字輔導
                  </li>
                </ul>
                <p className="text-[11px] text-muted-foreground/70 mt-2.5 leading-relaxed">
                  學員後台中的其他加值功能（如 AI 工具、積分儲值等）皆為自行選擇是否使用，非強制消費，有需要再使用即可。
                </p>
              </div>
            </div>
          </motion.div>
        </div>

        <CheckoutFaq />

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.5 }}
          className="text-center mt-16 space-y-6"
        >
          <div className="bg-card rounded-2xl p-6 border border-border/50 shadow-sm max-w-md mx-auto">
            <p className="text-muted-foreground mb-3">
              還有問題嗎？可以直接問官方
            </p>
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
          <p className="text-sm text-muted-foreground">
            AI大學|AI University · ANDY 小安老師 · KIDVEST ACADEMY LIMITED 越富教育科技事業有限公司（香港）
          </p>
        </motion.div>
      </div>
      <AnimatePresence>
        {showPaymentModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md"
            onClick={closePaymentModal}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              transition={{ duration: 0.2 }}
              className="bg-card rounded-2xl border border-border shadow-2xl p-6 sm:p-8 max-w-md w-full relative max-h-[90vh] overflow-y-auto"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                onClick={closePaymentModal}
                className="absolute top-4 right-4 text-muted-foreground hover:text-foreground transition-colors"
              >
                <X className="w-5 h-5" />
              </button>

              <h3 className="text-xl font-bold text-foreground mb-2 text-center">
                {showContactChoice ? "轉接客服" : "選擇付款方式"}
              </h3>
              <p className="text-sm text-muted-foreground text-center mb-6">
                {showContactChoice ? "請選擇聯繫方式，專人協助你完成付款" : "請選擇你偏好的付款方式"}
              </p>

              {cohortState.selected && <div className="mb-5 rounded-xl border border-border p-3 text-sm space-y-2" data-testid="legacy-payment-payable-total">
                <div className="flex justify-between gap-3"><span>線上課程與方案</span><span>{formatCurrency(partnerApplied?.finalPrice ?? basePrice, "TWD")}</span></div>
                <div className="flex justify-between gap-3"><span>{cohortState.selected.deliveryMode === "live" ? "直播課" : "實體課"}：{cohortState.selected.name}</span><span>{includesPhysicalClass ? "已含於方案" : formatCurrency(newStudentPrice(cohortState.selected), "TWD")}</span></div>
                <div className="flex justify-between border-t border-border pt-2 font-bold"><span>應付總額（TWD）</span><span>{formatCurrency(physicalPayableTotal, "TWD")}</span></div>
              </div>}

              {!showContactChoice && (
                <div className="flex flex-col items-center gap-1.5 mb-6">
                  <div className="inline-flex rounded-lg border border-border p-0.5">
                    <button
                      type="button"
                      onClick={() => setCurrency("TWD")}
                      className={`px-4 py-1.5 text-xs font-semibold rounded-md transition-colors ${!isOverseas ? "bg-primary text-white" : "text-muted-foreground hover:text-foreground"}`}
                    >
                      台灣地區
                    </button>
                    <button
                      type="button"
                      onClick={() => setCurrency((c) => (c === "TWD" ? "USD" : c))}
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
              )}

              {showContactChoice ? (
                <div className="space-y-3">
                  <a
                    href="https://lin.ee/xTi1XBz"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full flex items-center gap-4 p-4 rounded-xl border-2 border-[#06C755]/40 hover:border-[#06C755] bg-[#06C755]/5 hover:bg-[#06C755]/10 transition-all duration-200 group"
                  >
                    <div className="w-12 h-12 rounded-xl bg-[#06C755] flex items-center justify-center shrink-0">
                      <MessageCircle className="w-6 h-6 text-white" />
                    </div>
                    <div className="text-left">
                      <p className="font-bold text-foreground">LINE 聯繫客服</p>
                      <p className="text-xs text-muted-foreground">支付寶、微信、其他幣別，專人協助</p>
                    </div>
                    <ArrowRight className="w-5 h-5 text-muted-foreground ml-auto shrink-0 group-hover:translate-x-1 transition-all" />
                  </a>

                  <a
                    href="https://wa.me/85251648207"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full flex items-center gap-4 p-4 rounded-xl border-2 border-[#25D366]/40 hover:border-[#25D366] bg-[#25D366]/5 hover:bg-[#25D366]/10 transition-all duration-200 group"
                  >
                    <div className="w-12 h-12 rounded-xl bg-[#25D366] flex items-center justify-center shrink-0">
                      <Phone className="w-6 h-6 text-white" />
                    </div>
                    <div className="text-left">
                      <p className="font-bold text-foreground">WhatsApp 聯繫客服</p>
                      <p className="text-xs text-muted-foreground">支付寶、微信、其他幣別，專人協助</p>
                    </div>
                    <ArrowRight className="w-5 h-5 text-muted-foreground ml-auto shrink-0 group-hover:translate-x-1 transition-all" />
                  </a>

                  <button
                    onClick={() => setShowContactChoice(false)}
                    className="w-full inline-flex items-center justify-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors mt-1"
                  >
                    <ArrowLeft className="w-4 h-4" /> 返回付款方式
                  </button>
                </div>
              ) : (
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
                    <p className="text-xs text-muted-foreground">Stripe 安全加密線上刷卡，即時開通</p>
                  </div>
                  <ArrowRight className="w-5 h-5 text-muted-foreground group-hover:text-primary ml-auto shrink-0 group-hover:translate-x-1 transition-all" />
                </button>

                {airwallexAvailable && (
                  <button
                    onClick={handleAirwallexPayment}
                    className="w-full flex items-center gap-4 p-4 rounded-xl border-2 border-sky-500/30 hover:border-sky-500 bg-sky-500/5 hover:bg-sky-500/10 transition-all duration-200 group"
                  >
                    <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-sky-500 to-blue-500 flex items-center justify-center shrink-0">
                      <CreditCard className="w-6 h-6 text-white" />
                    </div>
                    <div className="text-left">
                      <p className="font-bold text-foreground group-hover:text-sky-600 transition-colors">Airwallex 信用卡一次付清</p>
                      <p className="text-xs text-muted-foreground">馬來西亞、新加坡等海外信用卡適用</p>
                    </div>
                    <ArrowRight className="w-5 h-5 text-muted-foreground group-hover:text-sky-600 ml-auto shrink-0 group-hover:translate-x-1 transition-all" />
                  </button>
                )}

                {!isOverseas && (<>
                <button
                  onClick={handleNewebpayPayment}
                  className="w-full flex items-center gap-4 p-4 rounded-xl border-2 border-teal-500/30 hover:border-teal-500 bg-teal-500/5 hover:bg-teal-500/10 transition-all duration-200 group"
                >
                  <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-teal-500 to-cyan-500 flex items-center justify-center shrink-0">
                    <Landmark className="w-6 h-6 text-white" />
                  </div>
                  <div className="text-left">
                    <p className="font-bold text-foreground group-hover:text-teal-600 transition-colors">藍新金流付款</p>
                    <p className="text-xs text-muted-foreground">信用卡一次付清、ATM轉帳、超商繳費</p>
                  </div>
                  <ArrowRight className="w-5 h-5 text-muted-foreground group-hover:text-teal-600 ml-auto shrink-0 group-hover:translate-x-1 transition-all" />
                </button>

                {SHOW_ECPAY_INSTALLMENTS && (<>
                <button
                  onClick={() => handleEcpayInstallmentPayment(3)}
                  className="w-full flex items-center gap-4 p-4 rounded-xl border-2 border-blue-500/30 hover:border-blue-500 bg-blue-500/5 hover:bg-blue-500/10 transition-all duration-200 group"
                >
                  <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-blue-500 to-cyan-500 flex items-center justify-center shrink-0">
                    <CreditCard className="w-6 h-6 text-white" />
                  </div>
                  <div className="text-left">
                    <p className="font-bold text-foreground group-hover:text-blue-600 transition-colors">綠界信用卡分 3 期</p>
                    <p className="text-xs text-muted-foreground">線上即時刷卡，分 3 期付款</p>
                  </div>
                  <ArrowRight className="w-5 h-5 text-muted-foreground group-hover:text-blue-600 ml-auto shrink-0 group-hover:translate-x-1 transition-all" />
                </button>

                <button
                  onClick={() => handleEcpayInstallmentPayment(6)}
                  className="w-full flex items-center gap-4 p-4 rounded-xl border-2 border-indigo-500/30 hover:border-indigo-500 bg-indigo-500/5 hover:bg-indigo-500/10 transition-all duration-200 group"
                >
                  <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-indigo-500 to-blue-500 flex items-center justify-center shrink-0">
                    <CreditCard className="w-6 h-6 text-white" />
                  </div>
                  <div className="text-left">
                    <p className="font-bold text-foreground group-hover:text-indigo-600 transition-colors">綠界信用卡分 6 期</p>
                    <p className="text-xs text-muted-foreground">線上即時刷卡，分 6 期付款</p>
                  </div>
                  <ArrowRight className="w-5 h-5 text-muted-foreground group-hover:text-indigo-600 ml-auto shrink-0 group-hover:translate-x-1 transition-all" />
                </button>
                </>)}

                <button
                  onClick={openInstallmentTutorial}
                  className="w-full flex items-center gap-4 p-4 rounded-xl border-2 border-green-500/30 hover:border-green-500 bg-green-500/5 hover:bg-green-500/10 transition-all duration-200 group"
                >
                  <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-green-500 to-emerald-500 flex items-center justify-center shrink-0">
                    <Banknote className="w-6 h-6 text-white" />
                  </div>
                  <div className="text-left">
                    <p className="font-bold text-foreground group-hover:text-green-600 transition-colors">和潤現金無卡分期</p>
                    <p className="text-xs text-muted-foreground">線上申辦無卡分期，免信用卡</p>
                  </div>
                  <ArrowRight className="w-5 h-5 text-muted-foreground group-hover:text-green-600 ml-auto shrink-0 group-hover:translate-x-1 transition-all" />
                </button>
                </>)}

                <button
                  onClick={() => setShowContactChoice(true)}
                  className="w-full flex items-center gap-4 p-4 rounded-xl border-2 border-purple-500/30 hover:border-purple-500 bg-purple-500/5 hover:bg-purple-500/10 transition-all duration-200 group"
                >
                  <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-purple-500 to-indigo-500 flex items-center justify-center shrink-0">
                    <Globe className="w-6 h-6 text-white" />
                  </div>
                  <div className="text-left">
                    <p className="font-bold text-foreground group-hover:text-purple-600 transition-colors">
                      {isOverseas ? "其他幣別轉接客服" : "其他支付方式"}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {isOverseas ? "支付寶、微信、其他幣別，專人協助" : "銀行轉帳、支付寶、微信、其他國家"}
                    </p>
                  </div>
                  <ArrowRight className="w-5 h-5 text-muted-foreground group-hover:text-purple-600 ml-auto shrink-0 group-hover:translate-x-1 transition-all" />
                </button>
              </div>
              )}

              <p className="text-center text-xs text-muted-foreground mt-4">
                <ShieldCheck className="w-3.5 h-3.5 inline mr-1" />
                所有付款資訊皆受安全加密保護
              </p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {showInstallmentTutorial && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[10000] flex items-center justify-center p-3 sm:p-5 bg-black/80 backdrop-blur-md"
            onClick={closeInstallmentTutorial}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 16 }}
              transition={{ duration: 0.2 }}
              className="bg-card rounded-2xl border border-border shadow-2xl w-full max-w-lg max-h-[94vh] flex flex-col overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-4 px-4 py-3 sm:px-5 border-b border-border">
                <div>
                  <p className="font-bold text-foreground">現金無卡分期繳款教學</p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    步驟 {installmentTutorialStep + 1} / {PAY4U_TUTORIAL_IMAGES.length}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={closeInstallmentTutorial}
                  aria-label="關閉繳款教學"
                  className="p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex-1 min-h-0 overflow-auto bg-muted/30 p-3 sm:p-4">
                <img
                  key={PAY4U_TUTORIAL_IMAGES[installmentTutorialStep]}
                  src={PAY4U_TUTORIAL_IMAGES[installmentTutorialStep]}
                  alt={`現金無卡分期繳款教學步驟 ${installmentTutorialStep + 1}`}
                  className="block mx-auto max-w-full max-h-[64vh] object-contain rounded-xl shadow-sm"
                />
              </div>

              <div className="px-4 py-3 sm:px-5 sm:py-4 border-t border-border bg-card">
                <div className="flex justify-center gap-1.5 mb-3" aria-hidden="true">
                  {PAY4U_TUTORIAL_IMAGES.map((_, index) => (
                    <span
                      key={index}
                      className={`h-1.5 rounded-full transition-all ${
                        index === installmentTutorialStep ? "w-6 bg-green-500" : "w-1.5 bg-muted-foreground/30"
                      }`}
                    />
                  ))}
                </div>

                {installmentTutorialStep < PAY4U_TUTORIAL_IMAGES.length - 1 ? (
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => setInstallmentTutorialStep((step) => Math.max(0, step - 1))}
                      disabled={installmentTutorialStep === 0}
                      className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-border font-semibold text-sm disabled:opacity-40 disabled:cursor-not-allowed hover:bg-muted transition-colors"
                    >
                      <ArrowLeft className="w-4 h-4" />
                      上一步
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setInstallmentTutorialStep((step) =>
                          Math.min(PAY4U_TUTORIAL_IMAGES.length - 1, step + 1),
                        )
                      }
                      className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-green-600 hover:bg-green-700 text-white font-bold text-sm transition-colors"
                    >
                      下一步
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <p className="text-center text-sm font-semibold text-foreground">是否確定送出現金無卡分期申請？</p>
                    <button
                      type="button"
                      onClick={handleInstallmentPayment}
                      disabled={loading}
                      className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-green-600 hover:bg-green-700 text-white font-bold transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
                    >
                      {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <CheckCircle className="w-5 h-5" />}
                      我了解了！確定送出
                    </button>
                    <button
                      type="button"
                      onClick={() => setInstallmentTutorialStep(PAY4U_TUTORIAL_IMAGES.length - 2)}
                      className="w-full px-4 py-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
                    >
                      返回上一步
                    </button>
                  </div>
                )}
              </div>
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
      <SocialProofToast action="購買本次課程" />
    </div>
  );
}
