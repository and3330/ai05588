import { withAiReferral } from "../lib/aiReferral";
import { useEffect, useRef, useState } from "react";
import { CartAddonReminder } from "../components/CartAddonReminder";
import { CheckoutCoursePicker } from "../components/CheckoutCoursePicker";
import { CohortSelector, CohortPaymentConfirmation, useCohorts, useCohortPaymentConfirmation, canSelectPhysical, dispatchCohortPayment, newStudentPrice, isBookable, type Gateway } from "../lib/cohorts";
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
import { AddCoursesPanel, sellableAlone, STARTER_COURSE, VOUCHER_COURSE, type AddableCourse, type AddedCourse, type CoursePlans } from "../components/AddCoursesPanel";
import { addToCart, clearCart, readCart, removeFromCart, useCart } from "../lib/cart";
import { DEPARTMENTS } from "../config/academy";
import { Pay4uTutorial } from "../components/Pay4uTutorial";
import { tracking } from "../lib/tracking";
import { useSimplified } from "../lib/useSimplified";

const SHOW_ECPAY_INSTALLMENTS = true;

const VIBE_PLAN_CODE = "ai-video-startup";
/**
 * Courses a cart can hold together, with the name, line and banner the academy home uses.
 * AI 超級員工 is not among them: its packages carry class vouchers and the order endpoint
 * keeps them in an order of their own, so the cart links to its own sign-up instead.
 */
const department = (courseSlug: string) => DEPARTMENTS.find((item) => item.courseSlug === courseSlug)!;
const COMBINABLE: AddableCourse[] = ["ai-starter", "vibecoding", "ai-video"].map((slug) => {
  const dept = department(slug);
  return { slug, label: dept.name, tagline: dept.tagline, image: dept.image };
});
/**
 * AI 超級員工 is bought as a package with a class voucher, the date picked later in the
 * student portal. That is the only way it is sold now.
 */
const STAFF_COURSE = department(VOUCHER_COURSE);
const STAFF_ADDABLE: AddableCourse = {
  slug: VOUCHER_COURSE, label: STAFF_COURSE.name, tagline: STAFF_COURSE.tagline, image: STAFF_COURSE.image,
  note: "含一張選課券，付款後到學員後台選上課日期，不另收費。",
};
/** The product that holds the AI 超級員工 packages; the course itself is VOUCHER_COURSE. */
const STAFF_PRODUCT = "ai-staff-packages";
/** A course code from a link or the cart, as the product the checkout loads. */
const productOf = (course: string) => (course === VOUCHER_COURSE || course === STAFF_PRODUCT ? STAFF_PRODUCT : course);
/** AI 創業家 and its main plan; the plan's price is the centrally managed founder price. */
const FOUNDER_PRODUCT = "vibecoding";
const FOUNDER_PLAN = "vibe02";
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
  allowedServiceIds?: number[];
  includesPhysicalClass?: boolean;
  allowPhysicalAddon?: boolean;
  grantsCourseCodes?: string[];
  seatDeliveryMode?: "physical" | "live" | null;
  /** How many people one purchase covers (三人同行 = 3); the buyer names the others. */
  partySize?: number;
};

type Campaign = {
  slug: string;
  title: string;
  subtitle?: string | null;
  originalPrice: number;
  deadline: string;
  currency?: string;
};

type Service = {
  id: number;
  slug: string;
  name: string;
  description?: string | null;
  price: number;
  currency: string;
};

const STEP_CARD = "rounded-2xl border border-border bg-card p-5 sm:p-7";

/** Heading of one of the three steps: cart, your details, confirm and pay. */
function StepHead({ n, title, note }: { n: number; title: string; note?: string }) {
  return (
    <div className="mb-5 flex items-start gap-3">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-primary to-accent text-sm font-black text-white" aria-hidden="true">{n}</span>
      <div className="min-w-0">
        <h2 className="text-xl font-black leading-8">{title}</h2>
        {note && <p className="mt-0.5 text-sm text-muted-foreground">{note}</p>}
      </div>
    </div>
  );
}

type ServicesLoadState = "idle" | "loading" | "ready" | "error";

export default function CourseCheckout() {
  const [, navigate] = useLocation();
  const [matchesProductCheckout, routeParams] = useRoute("/course/:productSlug/checkout");
  // wouter routes are case-insensitive, so normalize the slug before asking
  // the case-sensitive API for the catalogue.
  // The shared address is /checkout?course=<code>. With no course named it sells AI 創業家,
  // which is what /checkout and /webout have always sold, so existing ad links keep working.
  const [matchesShared] = useRoute("/checkout");
  const [matchesWebout] = useRoute("/webout");
  const entryParams = new URLSearchParams(window.location.search);
  const sharedCourse = (entryParams.get("course") || "").split(",")[0].trim().toLowerCase();
  const productSlug = matchesProductCheckout
    ? routeParams?.productSlug?.toLowerCase()
    : matchesShared || matchesWebout
      ? (/^[a-z0-9-]+$/.test(sharedCourse) ? productOf(sharedCourse)
        // The cart icon opens /checkout?cart=1: start from what is in the cart. A plain
        // /checkout is an ad link and always means AI 創業家.
        : (entryParams.get("cart") ? (() => { const first = readCart().find((item) => item.course === VOUCHER_COURSE || COMBINABLE.some((course) => course.slug === item.course)); return first ? productOf(first.course) : undefined; })() : undefined) ?? FOUNDER_PRODUCT)
      : undefined;
  // Where the buyer came from, kept in the values the older founder page recorded
  // ("webout", or whatever ?src= carried); otherwise the page names itself.
  const entrySource = matchesWebout ? "webout" : (entryParams.get("src") || "").trim().slice(0, 40) || undefined;
  const checkoutSource = withAiReferral(entrySource || `product_checkout:${productSlug || "ai-video"}`);
  useSimplified(entryParams.get("lang") === "cn");
  async function payPhysical(gateway: Gateway, installment?: number) {
    // Every gateway enters here before its online fallback. A missing required
    // cohort (or a stale selection) must consume the attempt, never fall through.
    const validation = validateForm();
    if (validation) {
      setShowPaymentModal(false);
      setError(validation);
      return true;
    }
    if (extras.length > 0) {
      setShowPaymentModal(false); setLoading(true); setError("");
      try {
        if (gateway === "ecpay" && orderTotalTwd < 5000) throw new Error("綠界信用卡分期最低金額為 TWD 5,000，請選擇其他付款方式");
        // Voucher packages choose their date after payment, including in a cart.
        // Use the same date requirement as form validation, not the included-seat flag.
        if (requiredCohortMissing) throw new Error("請先選擇開放報名的梯次");
        if (attendanceMissing) throw new Error("請先勾選 AI 超級員工的參加條款");
        const res = await fetch("/api/course-bundles/checkout", { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            items: [
              { planCode: selectedPlan!.code, cohortId: cohortState.selected?.id, addonIds: selectedEligibleAddonIds },
              ...extras.map((item) => ({ planCode: item.plan.code, cohortId: item.cohort?.id })),
            ],
            ...(packageInCart ? { attendanceConsent: true, attendancePolicyVersion: attendancePolicy!.version } : {}),
            gateway, installment, name: name.trim(), email: email.trim(), phone: fullPhone(), password, contractVersion: CONTRACT_VERSION,
            referralCode: effectiveReferralCode(), source: checkoutSource }) });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.message || "建立付款失敗，未完成任何扣款");
        if (!Number.isSafeInteger(data.amountTwd) || data.amountTwd <= 0) throw new Error("伺服器未提供有效應付金額，未前往付款");
        if (data.amountTwd !== orderTotalTwd) throw new Error(`伺服器確認的應付金額為 TWD ${data.amountTwd.toLocaleString()}，與頁面顯示不同，尚未付款，請重新整理後確認。`);
        const id = data.bundleId ?? data.registrationId;
        if (id != null && data.statusToken) { try { sessionStorage.setItem(`bundle-status:${id}`, data.statusToken); } catch { /* token also in session */ } }
        // The order now holds these courses; the cart starts empty next time.
        clearCart();
        dispatchCohortPayment({ ...(data.checkout?.type ? data.checkout : data), registrationId: undefined, statusToken: undefined });
      } catch (e) { setError(e instanceof Error ? e.message : "付款失敗"); }
      finally { setLoading(false); }
      return true;
    }
    const starterSnapshotCheckout = selectedPlan?.code === "vibecoding-starter-six";
    if (!cohortState.selectedId && !includesPhysicalClass && !seatVoucherPlan && !starterSnapshotCheckout && !partyPlan) return false;
    setShowPaymentModal(false); setLoading(true); setError("");
    if (seatVoucherPlan || starterSnapshotCheckout || partyPlan) {
      // Voucher plans: sell the package now, learner picks a date later in the portal. Party plans
      // go this way too, carrying the companions.
      try {
        if (gateway === "ecpay" && payableTotal < 500000) throw new Error("綠界信用卡分期最低金額為 TWD 5,000，請選擇其他付款方式");
        // Re-validate the partner code right now for this exact plan; never trust stale state.
        let partnerCode: string | undefined;
        if (hasPartnerCode && partnerCodeInput.trim() && !partyPlan) {
          const { applied, message } = await runPartnerValidation(partnerCodeInput);
          if (!applied) throw new Error(`合作碼無效：${message}。尚未建立訂單。`);
          if (!partnerApplied || applied.code !== partnerApplied.code || applied.finalPrice !== partnerApplied.finalPrice) {
            setPartnerApplied(applied);
            throw new Error("合作碼折扣已更新，請確認新金額後再付款。尚未建立訂單。");
          }
          partnerCode = applied.code;
        }
        const res = await fetch("/api/course-bundles/checkout", { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ items: [{ planCode: selectedPlan!.code, addonIds: selectedEligibleAddonIds,
              ...(partyPlan ? { companions: companionRows.map((row) => ({ name: row.name.trim(), email: row.email.trim() })) } : {}) }], gateway, installment, partnerCode: partyPlan ? undefined : partnerCode,
            ...(packageInCart && attendancePolicy ? { attendanceConsent: true, attendancePolicyVersion: attendancePolicy.version } : {}),
            name: name.trim(), email: email.trim(), phone: fullPhone(), password, contractVersion: CONTRACT_VERSION,
            referralCode: effectiveReferralCode(), source: checkoutSource }) });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.message || "建立付款失敗，未完成任何扣款");
        if (!Number.isSafeInteger(data.amountTwd) || data.amountTwd <= 0) throw new Error("伺服器未提供有效應付金額，未前往付款");
        if (data.amountTwd !== payableTotal / 100) throw new Error(`伺服器確認的應付金額為 TWD ${data.amountTwd.toLocaleString()}，與頁面顯示不同，尚未付款，請重新整理後確認。`);
        const id = data.bundleId ?? data.registrationId;
        if (id != null && data.statusToken) { try { sessionStorage.setItem(`bundle-status:${id}`, data.statusToken); } catch { /* token also in session */ } }
        dispatchCohortPayment({ ...(data.checkout?.type ? data.checkout : data), registrationId: undefined, statusToken: undefined });
      } catch (e) { setError(e instanceof Error ? e.message : "付款失敗"); }
      finally { setLoading(false); }
      return true;
    }
    try {
      if (!cohortState.selected || !isBookable(cohortState.selected)) throw new Error("請重新選擇開放報名的梯次");
      if (gateway === "ecpay" && payableTotal < 500000) throw new Error("綠界信用卡分期最低金額為 TWD 5,000，請選擇其他付款方式");
      await physicalPayment.pay({ cohortId: cohortState.selected.id, mode: "bundle", planCode: selectedPlan?.code, gateway, installment,
        addonIds: selectedEligibleAddonIds, name: name.trim(), email: email.trim(), phone: fullPhone(), password,
        contractVersion: CONTRACT_VERSION, partnerCode: hasPartnerCode ? partnerApplied?.code : undefined,
        referralCode: effectiveReferralCode(), source: checkoutSource }, payableTotal / 100);
    } catch (e) { setError(e instanceof Error ? e.message : "付款失敗"); }
    finally { setLoading(false); }
    return true;
  }
  const isGenericCheckout = !!productSlug && productSlug !== "ai-video";
  const params = new URLSearchParams(window.location.search);
  const requestedPlanCode = params.get("plan")?.trim() || "";
  const starterEntry = requestedPlanCode === "vibecoding-starter-six";

  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [productTitle, setProductTitle] = useState("");
  const [plans, setPlans] = useState<Plan[]>([]);
  const [selectedCode, setSelectedCode] = useState<string>("");
  const [loadingCampaign, setLoadingCampaign] = useState(true);
  const [catalogueReload, setCatalogueReload] = useState(0);
  const [choosingPrimary, setChoosingPrimary] = useState(entryParams.get("choose") === "1");
  const [primaryRemoved, setPrimaryRemoved] = useState(entryParams.get("choose") === "1");
  const staffPrimary = productSlug === STAFF_PRODUCT;
  const thisCourse = staffPrimary ? STAFF_ADDABLE : COMBINABLE.find((course) => course.slug === productSlug);
  const addable = thisCourse ? [...COMBINABLE.filter((course) => course.slug !== productSlug), ...(staffPrimary ? [] : [STAFF_ADDABLE])] : [];
  const dualEligible = !starterEntry && addable.length > 0;
  // The other courses of the order are the rest of the cart. A link can name them too
  // (?course=a,b,c, or the older ?mode=dual, which meant AI 創業家 + AI 商業影音課).
  const cart = useCart();
  useEffect(() => {
    if (!dualEligible) return;
    const named = (params.get("course") || "").split(",").slice(1).map((slug) => slug.trim().toLowerCase());
    if (params.get("mode") === "dual") named.push(productSlug === "vibecoding" ? "ai-video" : "vibecoding");
    for (const slug of named) if (addable.some((course) => course.slug === slug) && !readCart().some((item) => item.course === slug)) addToCart({ course: slug });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dualEligible, productSlug]);
  // What buying several courses takes off, and whether it is allowed at all; set in the admin.
  const [pairOffer, setPairOffer] = useState<{ enabled: boolean; discountTwd: number; tripleDiscountTwd: number; quadDiscountTwd: number; starterAddonPriceTwd: number; starterFreeFromCourses: number } | null>(null);
  useEffect(() => {
    if (!dualEligible) return;
    let alive = true;
    fetch("/api/course-bundles/offer")
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => {
        if (!alive || !data || typeof data.enabled !== "boolean") return;
        const two = Math.max(0, Number(data.discountTwd) || 0);
        const three = Number.isSafeInteger(data.tripleDiscountTwd) && data.tripleDiscountTwd >= 0 ? data.tripleDiscountTwd : two;
        const four = Number.isSafeInteger(data.quadDiscountTwd) && data.quadDiscountTwd >= 0 ? data.quadDiscountTwd : three;
        // The entry course next to other courses: its add-on price, and from how many courses it is free.
        const starterAddonPriceTwd = Number.isSafeInteger(data.starterAddonPriceTwd) && data.starterAddonPriceTwd >= 0 ? data.starterAddonPriceTwd : 1000;
        const starterFreeFromCourses = Number.isSafeInteger(data.starterFreeFromCourses) && data.starterFreeFromCourses >= 2 ? data.starterFreeFromCourses : 3;
        setPairOffer({ enabled: data.enabled, discountTwd: two, tripleDiscountTwd: three, quadDiscountTwd: four, starterAddonPriceTwd, starterFreeFromCourses });
      })
      .catch(() => {});
    return () => { alive = false; };
  }, [dualEligible]);
  // The terms a package buyer agrees to, and whether they have.
  const [attendancePolicy, setAttendancePolicy] = useState<{ version: string; text: string } | null>(null);
  const [attendanceAgreed, setAttendanceAgreed] = useState(false);
  // Plans of the other courses, for the cards and for pricing the cart's lines.
  const [coursePlans, setCoursePlans] = useState<Record<string, CoursePlans>>({});
  useEffect(() => {
    if (!dualEligible) return;
    const controller = new AbortController();
    setCoursePlans(Object.fromEntries(addable.map((course) => [course.slug, "loading" as const])));
    // Packages are listed by their own endpoint, which also knows whether this buyer gets the alumni price.
    fetch("/api/staff-packages", { credentials: "include", signal: controller.signal })
      .then(async (response) => {
        const data = await response.json().catch(() => ({}));
        if (!response.ok || !Array.isArray(data.packages)) throw new Error("packages");
        const alumni = data.isAlumni === true;
        setCoursePlans((current) => ({ ...current, [VOUCHER_COURSE]: (data.packages as { planCode: string; title: string; deliveryMode: "physical" | "live"; newStudentPriceTwd: number; alumniPriceTwd: number; isActive: boolean }[])
          .filter((pack) => pack.isActive)
          .map((pack) => ({ code: pack.planCode, title: pack.title, price: alumni && pack.alumniPriceTwd > 0 ? pack.alumniPriceTwd : pack.newStudentPriceTwd,
            description: alumni ? "已套用舊生價" : null, seatDeliveryMode: pack.deliveryMode, grantsCourseCodes: [VOUCHER_COURSE] })) }));
        const policy = data.attendancePolicy;
        if (policy && typeof policy.version === "string" && typeof policy.text === "string") setAttendancePolicy({ version: policy.version, text: policy.text });
      })
      .catch(() => { if (!controller.signal.aborted) setCoursePlans((current) => ({ ...current, [VOUCHER_COURSE]: "error" })); });
    for (const course of addable.filter((entry) => entry.slug !== VOUCHER_COURSE)) {
      fetch(`/api/products/${encodeURIComponent(course.slug)}`, { signal: controller.signal })
        .then(async (response) => {
          const data = await response.json().catch(() => ({}));
          if (!response.ok || !Array.isArray(data.plans)) throw new Error("plans");
          setCoursePlans((current) => ({ ...current, [course.slug]: data.plans }));
        })
        .catch(() => { if (!controller.signal.aborted) setCoursePlans((current) => ({ ...current, [course.slug]: "error" })); });
    }
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dualEligible, productSlug]);

  const [name, setName] = useState("");
  // Party plans: the other people the buyer is paying for.
  const [companions, setCompanions] = useState<{ name: string; email: string }[]>([]);
  const [email, setEmail] = useState("");
  const [countryCode, setCountryCode] = useState("+886");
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
  const [services, setServices] = useState<Service[]>([]);
  const [servicesLoadState, setServicesLoadState] = useState<ServicesLoadState>("idle");
  const [servicesError, setServicesError] = useState("");
  const [selectedAddonIds, setSelectedAddonIds] = useState<number[]>([]);
  const [showAddonModal, setShowAddonModal] = useState(false);
  const servicesRequestId = useRef(0);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [showVibeModal, setShowVibeModal] = useState(false);
  const [showPay4uTutorial, setShowPay4uTutorial] = useState(false);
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
    if (productSlug === FOUNDER_PRODUCT) tracking.viewContent("checkout");
  }, [productSlug]);

  useEffect(() => {
    const stored = localStorage.getItem("referral_code");
    if (stored) {
      setReferralCodeInput(stored);
      setHasReferralCode(true);
    }
  }, []);

  useEffect(() => {
    if (!productSlug) {
      setError("找不到此產品，未建立任何付款。");
      setLoadingCampaign(false);
      return;
    }

    let cancelled = false;
    const controller = new AbortController();
    setLoadingCampaign(true);
    setError("");
    // Do not leave a prior catalogue selectable while a new one is loading.
    setPlans([]);
    setSelectedCode("");

    fetch(`/api/products/${encodeURIComponent(productSlug)}`, { signal: controller.signal })
      .then(async (r) => {
        const data = await r.json().catch(() => ({}));
        if (!r.ok) {
          throw new Error(r.status === 404
            ? "找不到此產品，未建立任何付款。"
            : data.message || "無法載入產品資料，未建立任何付款。");
        }
        if (data.product?.slug !== productSlug) {
          throw new Error("產品資料不符，未建立任何付款。");
        }
        const activePlans = Array.isArray(data.plans) ? data.plans as Plan[] : [];
        if (activePlans.length === 0) {
          throw new Error("此課程目前沒有可購買的方案，未建立任何付款。");
        }
        const requestedPlan = requestedPlanCode
          ? activePlans.find((plan) => plan.code === requestedPlanCode)
          : undefined;
        // A supplied plan is only a preselection. It must be an exact active
        // plan for this product; never replace an invalid URL with another plan.
        if (requestedPlanCode && !requestedPlan) {
          throw new Error("此結帳連結的方案無效、已下架或不屬於此產品，未建立任何付款。");
        }
        if (cancelled) return;
        setCampaign(data.product);
        setProductTitle(data.product.title);
        setPlans(starterEntry && requestedPlan ? [requestedPlan] : activePlans);
        const aiVideoDefault = activePlans.find((plan) => plan.code === "ai-video-bundle");
        const founderDefault = productSlug === FOUNDER_PRODUCT ? activePlans.find((plan) => plan.code === FOUNDER_PLAN) : undefined;
        setSelectedCode(requestedPlan?.code || (productSlug === "ai-video" ? aiVideoDefault?.code : undefined) || founderDefault?.code || activePlans[0].code);
      })
      .catch((loadError) => {
        if (!cancelled && loadError instanceof Error && loadError.name !== "AbortError") {
          setError(loadError.message);
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingCampaign(false);
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [productSlug, requestedPlanCode, catalogueReload]);

  // Region is chosen manually via the 台灣/海外 toggle (defaults to 台灣).
  // No IP geo-detection — it mislabelled many local visitors as overseas.
  useEffect(() => {
    fetch("/api/airwallex/status")
      .then((r) => r.json())
      .then((d) => setAirwallexAvailable(d.available))
      .catch(() => {});
  }, []);

  const selectedPlan = plans.find((p) => p.code === selectedCode);
  const physicalAllowed = canSelectPhysical(selectedPlan);
  const includesPhysicalClass = selectedPlan?.includesPhysicalClass === true;
  const seatVoucherPlan = (selectedPlan?.seatDeliveryMode === "physical" || selectedPlan?.seatDeliveryMode === "live");
  // A party plan is bought on its own: no other courses, no partner code; each companion gets the course too.
  const partySize = Math.max(1, selectedPlan?.partySize ?? 1);
  const partyPlan = partySize > 1;
  const companionRows = Array.from({ length: partySize - 1 }, (_, index) => companions[index] ?? { name: "", email: "" });
  const setCompanion = (index: number, field: "name" | "email", value: string) => {
    setCompanions(companionRows.map((row, i) => (i === index ? { ...row, [field]: value } : row)));
    setError("");
  };
  const cohortState = useCohorts(selectedPlan && includesPhysicalClass && !seatVoucherPlan
    ? selectedPlan.grantsCourseCodes ?? [productSlug || "ai-video"]
    : [], "", String(includesPhysicalClass));
  const requiredCohortMissing = includesPhysicalClass && !seatVoucherPlan && (
    cohortState.loading || !!cohortState.error || !cohortState.selected || !isBookable(cohortState.selected)
  );
  const onlinePlan = plans.find((plan) => !plan.includesPhysicalClass);
  const packagePrices = staffPrimary && Array.isArray(coursePlans[VOUCHER_COURSE]) ? coursePlans[VOUCHER_COURSE] : [];
  const priceOf = (plan: { code: string; price: number }) => packagePrices.find((entry) => entry.code === plan.code)?.price ?? plan.price;
  const alumniPackagePrice = !!selectedPlan && priceOf(selectedPlan) !== selectedPlan.price;
  const basePrice = selectedPlan ? priceOf(selectedPlan) : 0;
  const finalPrice = partnerApplied ? partnerApplied.finalPrice : basePrice;
  const currency = campaign?.currency || "";
  const formatPlanMoney = (amount: number) => `${currency ? `${currency} ` : ""}${amount.toLocaleString()}`;
  // Services and service baskets are integer minor units, whereas product
  // plans intentionally remain the legacy major-unit price from the API.
  const formatServiceMoney = (amount: number) => `${currency ? `${currency} ` : ""}${(amount / 100).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
  const summaryOriginalPrice = staffPrimary || selectedPlan?.code === "vibecoding-starter-six" ? 0 : isGenericCheckout
    ? selectedPlan?.originalPrice ?? campaign?.originalPrice ?? 0
    : campaign?.originalPrice ?? 0;
  const allowedAddonIds = new Set(selectedPlan?.allowedServiceIds || []);
  const eligibleServices = services.filter(
    (service) => allowedAddonIds.has(service.id) && service.currency === currency,
  );
  const selectedAddons = eligibleServices.filter((service) => selectedAddonIds.includes(service.id));
  const addonTotal = selectedAddons.reduce((total, service) => total + service.price, 0);
  // Partner validation returns the same course-plan finalPrice used by every
  // legacy gateway. Apply that verified course subtotal before adding services;
  // the server validates this commercial term again when creating the basket.
  const discountedCourseSubtotal = Math.round(finalPrice * 100);
  const basketTotal = discountedCourseSubtotal + addonTotal;
  const physicalTotal = includesPhysicalClass || !physicalAllowed ? 0 : (cohortState.selected ? newStudentPrice(cohortState.selected) : 0) * 100;
  const payableTotal = basketTotal + physicalTotal;
  // Other courses can join the order when this plan sells exactly one course and holds no
  // seat voucher, and multi-course orders are switched on. The order endpoint applies the same rules.
  const firstGrants = selectedPlan?.grantsCourseCodes ?? (productSlug ? [productSlug] : []);
  const canPair = dualEligible && pairOffer?.enabled === true && !!selectedPlan && firstGrants.length === 1 && !partyPlan;
  const extras: AddedCourse[] = canPair ? cart.items.flatMap((item) => {
    const course = addable.find((entry) => entry.slug === item.course);
    const list = coursePlans[item.course];
    if (!course || firstGrants.includes(item.course) || !Array.isArray(list)) return [];
    const sellable = list.filter((plan) => sellableAlone(plan, item.course));
    // A line added without a plan (from a course card elsewhere) opens on the first online plan.
    const plan = sellable.find((entry) => entry.code === item.plan) ?? (item.plan ? undefined : sellable.find((entry) => !entry.includesPhysicalClass));
    if (!plan || (plan.includesPhysicalClass && !plan.seatDeliveryMode && !item.cohortId)) return [];
    return [{ slug: course.slug, label: course.label, plan, cohort: item.cohortId ? { id: item.cohortId, name: item.cohortName ?? "", place: item.cohortPlace ?? "" } : null }];
  }) : [];
  // The package's terms apply whether it is this page's own course or one of the other lines.
  const packageInCart = (staffPrimary && seatVoucherPlan) || extras.some((item) => item.slug === VOUCHER_COURSE);
  const attendanceMissing = packageInCart && !(attendancePolicy && attendanceAgreed);
  const extrasTwd = extras.reduce((sum, item) => sum + item.plan.price, 0);
  const courseCount = 1 + extras.length;
  // 幼幼班 next to other courses is an add-on: it has its own price there (free from a set
  // number of courses) and does not count toward the multi-course tiers. Same rule as the server.
  const starterPrimary = firstGrants.length === 1 && firstGrants[0] === STARTER_COURSE;
  const starterOwnTwd = starterPrimary ? basePrice : extras.find((item) => item.slug === STARTER_COURSE)?.plan.price ?? 0;
  const starterInOrder = extras.length > 0 && !!pairOffer && (starterPrimary || extras.some((item) => item.slug === STARTER_COURSE));
  const starterNowTwd = !starterInOrder ? starterOwnTwd
    : courseCount >= pairOffer!.starterFreeFromCourses ? 0 : Math.min(pairOffer!.starterAddonPriceTwd, starterOwnTwd);
  const starterSavingTwd = starterOwnTwd - starterNowTwd;
  const tierCourses = courseCount - (starterInOrder ? 1 : 0);
  // Two, three, and four-or-more courses each have one amount; it never exceeds the plan prices.
  const pairDiscountTwd = tierCourses < 2 || !pairOffer ? 0
    : Math.min(tierCourses >= 4 ? pairOffer.quadDiscountTwd : tierCourses === 3 ? pairOffer.tripleDiscountTwd : pairOffer.discountTwd, basePrice + extrasTwd - starterSavingTwd);
  const orderTotalTwd = payableTotal / 100 + extrasTwd - starterSavingTwd - pairDiscountTwd;
  const starterSavingLabel = starterNowTwd === 0 ? "AI 小學免費送" : `AI 小學加購價 ${formatPlanMoney(starterNowTwd)}`;
  const formattedPayableTotal = extras.length > 0
    ? formatPlanMoney(orderTotalTwd)
    : addonTotal > 0
    ? formatServiceMoney(payableTotal)
    : formatPlanMoney(payableTotal / 100);
  // The course this page opened on is a line of the cart as well.
  useEffect(() => {
    if (!primaryRemoved && thisCourse && selectedCode && firstGrants.length === 1) addToCart({ course: thisCourse.slug, plan: selectedCode });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [thisCourse?.slug, selectedCode]);
  const selectedEligibleAddonIds = selectedAddons.map((service) => service.id);
  const pay4uCashInstalment = productSlug === FOUNDER_PRODUCT && selectedPlan?.code === FOUNDER_PLAN
    && selectedAddons.length === 0 && !includesPhysicalClass && !cohortState.selected && !seatVoucherPlan && extras.length === 0;
  const hasSelectedAddons = selectedEligibleAddonIds.length > 0;
  const physicalPayment = useCohortPaymentConfirmation(JSON.stringify([
    productSlug, selectedCode, physicalAllowed, includesPhysicalClass, cohortState.selectedId, cohortState.selected,
    payableTotal, selectedEligibleAddonIds, name, email, countryCode, phone, password,
    agreed, agreedToContract, partnerApplied, referralCodeInput, hasReferralCode, hasPartnerCode,
  ]));

  function validateForm(): string | null {
    if (!selectedPlan) return "請先選擇方案";
    if (!physicalAllowed && cohortState.selectedId) return "此方案不開放加購實體課，請重新確認方案";
    if (requiredCohortMissing) return "此方案含實體課，請先選擇開放報名的梯次，或改選純線上方案";
    if (cohortState.selectedId && (cohortState.loading || !!cohortState.error || !cohortState.selected || !isBookable(cohortState.selected))) {
      return "請重新選擇開放報名的梯次";
    }
    if (!name.trim() || !email.trim() || !countryCode || !phone.trim() || !password) {
      return "請填寫所有欄位（包含手機國碼）";
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return "請填寫有效的 Email";
    if (password.length < 6) return "密碼至少需要 6 個字元";
    if (partyPlan) {
      const emails = companionRows.map((row) => row.email.trim().toLowerCase());
      if (companionRows.some((row) => !row.name.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(row.email.trim()))) return `請填寫另外 ${partySize - 1} 位同行者的姓名與 Email`;
      if (new Set(emails).size !== emails.length || emails.includes(email.trim().toLowerCase())) return "同行者的 Email 不可重複，也不能跟你自己的相同";
    }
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

  // Do not turn an included seat into a paid add-on on switching to online.
  useEffect(() => {
    cohortState.setSelectedId("");
    setShowAddonModal(false);
    setShowPaymentModal(false);
  }, [includesPhysicalClass, physicalAllowed]);

  useEffect(() => {
    setError("");
  }, [cohortState.selectedId, selectedCode]);

  function openPaymentModal(skipAddons = false) {
    const validation = validateForm();
    if (validation) {
      setError(validation);
      setShowAddonModal(false);
      return;
    }
    if (skipAddons) setSelectedAddonIds([]);
    setShowAddonModal(false);
    setShowPaymentModal(true);
  }

  // Changing plans can make a previously selected service ineligible. Keep
  // customer details intact, but never carry an ineligible add-on forward.
  useEffect(() => {
    servicesRequestId.current += 1;
    setSelectedAddonIds((ids) => ids.filter((id) => allowedAddonIds.has(id)));
    setServices([]);
    setServicesLoadState("idle");
    setServicesError("");
  }, [selectedCode, plans]);

  async function loadServices() {
    const requestId = ++servicesRequestId.current;
    setServicesLoadState("loading");
    setServicesError("");
    // Do not display a previous response while rechecking the active catalogue.
    setServices([]);
    try {
      const res = await fetch("/api/services");
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !Array.isArray(data.services)) {
        throw new Error(data.message || "無法載入可加購服務。");
      }
      if (requestId !== servicesRequestId.current) return;
      const activeServices = data.services as Service[];
      setServices(activeServices);
      setSelectedAddonIds((ids) => ids.filter((id) => activeServices.some(
          (service) => service.id === id
          && allowedAddonIds.has(id)
          && service.currency === currency,
      )));
      setServicesLoadState("ready");
    } catch (loadError) {
      if (requestId !== servicesRequestId.current) return;
      setServicesLoadState("error");
      setServicesError(loadError instanceof Error ? loadError.message : "無法載入可加購服務。");
    }
  }

  function toggleAddon(serviceId: number) {
    const id = serviceId;
    setSelectedAddonIds((ids) => ids.includes(id) ? ids.filter((value) => value !== id) : [...ids, id]);
  }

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
    if (attendanceMissing) {
      setError("請先勾選 AI 超級員工的參加條款");
      return;
    }
    if (typeof window.fbq === "function") {
      window.fbq("track", "InitiateCheckout", {
        content_name: selectedPlan?.title || (isGenericCheckout ? productTitle : "AI 影音實戰"),
        currency,
        value: finalPrice,
      });
    }
    if (typeof window.gtag === "function") {
      window.gtag("event", "begin_checkout", { currency, value: finalPrice, items: [{ item_name: selectedPlan?.title || productTitle, price: finalPrice }] });
    }
    // Remember who referred this buyer even if they leave before paying.
    const referral = effectiveReferralCode();
    if (referral) {
      localStorage.setItem("referral_code", referral);
      fetch("/api/referral/track", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), referralCode: referral, source: "checkout_input" }) }).catch(() => {});
    }
    if ((selectedPlan?.allowedServiceIds?.length ?? 0) === 0) {
      setSelectedAddonIds([]);
      setShowPaymentModal(true);
      return;
    }
    setShowAddonModal(true);
    void loadServices();
  }

  const fullPhone = () => `${countryCode}${phone.trim().replace(/^0+/, "")}`;

  const effectiveReferralCode = () =>
    referralCodeInput.trim().toUpperCase() || localStorage.getItem("referral_code") || undefined;

  async function handleStripePay() {
    if (await payPhysical("stripe")) return;
    if (!selectedPlan) return;
    setShowPaymentModal(false);
    setLoading(true);
    setError("");
    if (typeof window.fbq === "function") {
      window.fbq("track", "AddPaymentInfo", {
        content_name: selectedPlan.title,
        currency,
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
          source: isGenericCheckout ? checkoutSource : undefined,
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

  async function handleAddonBasketPay() {
    if (await payPhysical("stripe")) return;
    if (!selectedPlan || selectedEligibleAddonIds.length === 0) return;
    setShowPaymentModal(false);
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/checkout/course", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productSlug,
          planId: selectedPlan.id,
          addonIds: selectedEligibleAddonIds,
          name: name.trim(),
          email: email.trim(),
          phone: fullPhone(),
          password,
          contractVersion: CONTRACT_VERSION,
          referralCode: effectiveReferralCode(),
          partnerCode: hasPartnerCode && partnerApplied ? partnerApplied.code : undefined,
          source: isGenericCheckout ? checkoutSource : withAiReferral("ai_video_checkout"),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.checkoutUrl) {
        setError(data.message || "建立信用卡付款連結失敗，未建立任何付款。");
        setLoading(false);
        return;
      }
      // The server creates the Stripe Checkout Session and controls its return
      // URL/order verification. No success state is inferred from this browser.
      window.location.assign(data.checkoutUrl);
    } catch {
      setError("網路錯誤，請稍後再試。未建立任何付款。");
      setLoading(false);
    }
  }

  async function handleEcpayInstallmentPay(months: 3 | 6) {
    if (await payPhysical("ecpay", months)) return;
    if (!selectedPlan) return;
    setShowPaymentModal(false);
    setLoading(true);
    setError("");
    if (typeof window.fbq === "function") {
      window.fbq("track", "AddPaymentInfo", {
        content_name: selectedPlan.title,
        currency,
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

  // Cash instalment through PAY4U. The server endpoint charges the founder price for the
  // founder course and takes no plan of its own, so the request is exactly the one the
  // older founder page sent (plan "seminar"), and the button only shows when that is
  // what is being bought.
  async function handlePay4uPay() {
    if (await payPhysical("pay4u")) return;
    if (!selectedPlan || loading) return;
    setShowPay4uTutorial(false);
    setShowPaymentModal(false);
    setLoading(true);
    setError("");
    try {
      const body = {
        name: name.trim(),
        email: email.trim(),
        phone: fullPhone(),
        password,
        plan: "seminar",
        referralCode: effectiveReferralCode(),
        partnerCode: hasPartnerCode && partnerApplied ? partnerApplied.code : undefined,
        contractVersion: CONTRACT_VERSION,
      };
      const pre = await fetch("/api/stripe/pre-order", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...body, source: withAiReferral(entrySource ?? "") || undefined }) });
      const preData = await pre.json().catch(() => ({}));
      if (!pre.ok) { setError(preData.message || "建立訂單失敗"); return; }
      const res = await fetch("/api/pay4u/landing-checkout", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...body, preOrderId: preData.preOrderId }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { setError(data.message || "建立無卡分期申請失敗"); return; }
      if (data.url) {
        if (typeof window.fbq === "function") window.fbq("track", "AddPaymentInfo", { content_name: selectedPlan.title, currency: "TWD", value: finalPrice });
        if (typeof window.gtag === "function") window.gtag("event", "add_payment_info", { currency: "TWD", value: finalPrice, payment_type: "installment_pay4u", items: [{ item_name: selectedPlan.title, price: finalPrice }] });
        window.location.href = data.url;
      }
    } catch {
      setError("網路錯誤，請稍後再試");
    } finally {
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
          source: isGenericCheckout ? checkoutSource : withAiReferral("ai_video_checkout"),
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
    if (await payPhysical("newebpay")) return;
    if (!selectedPlan) return;
    setShowPaymentModal(false);
    setLoading(true);
    setError("");
    if (typeof window.fbq === "function") {
      window.fbq("track", "AddPaymentInfo", {
        content_name: selectedPlan.title,
        currency,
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
    if (await payPhysical("airwallex")) return;
    if (!selectedPlan) return;
    setShowPaymentModal(false);
    setLoading(true);
    setError("");
    if (typeof window.fbq === "function") {
      window.fbq("track", "AddPaymentInfo", {
        content_name: selectedPlan.title,
        currency,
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

  function resetPrimarySelection() {
    if (thisCourse) removeFromCart(thisCourse.slug);
    setSelectedCode("");
    setSelectedAddonIds([]);
    cohortState.setSelectedId("");
    setCompanions([]);
    setHasPartnerCode(false);
    setPartnerCodeInput("");
    setPartnerApplied(null);
    setPartnerError("");
    setAgreed(false);
    setAgreedToContract(false);
    setAttendanceAgreed(false);
    setShowPaymentModal(false);
    setShowAddonModal(false);
    setShowContractModal(false);
    setShowPay4uTutorial(false);
    setError("");
  }

  if (choosingPrimary) {
    return (
      <div className="min-h-screen bg-background text-foreground">
        <CheckoutCoursePicker
          removed={primaryRemoved}
          onCancel={() => setChoosingPrimary(false)}
          onChoose={(slug) => {
            resetPrimarySelection();
            const nextParams = new URLSearchParams(window.location.search);
            // Old plan/date/dual-link preselections must not leak into the new course.
            for (const key of ["plan", "mode", "cart", "cohortId", "cohort", "choose"]) nextParams.delete(key);
            nextParams.set("course", slug);
            setLoadingCampaign(true);
            setCampaign(null);
            setCatalogueReload((value) => value + 1);
            navigate(`/checkout?${nextParams.toString()}`);
            setPrimaryRemoved(false);
            setChoosingPrimary(false);
            window.scrollTo({ top: 0 });
          }}
        />
        <Footer />
      </div>
    );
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
          <div className="flex items-center justify-center gap-4">
            <button type="button" onClick={() => setChoosingPrimary(true)} className="min-h-11 text-primary underline">
              改選其他課程
            </button>
            <button
              type="button"
              onClick={() => setCatalogueReload((value) => value + 1)}
              className="text-primary underline"
            >
              重試
            </button>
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
            <p className="text-sm font-medium text-muted-foreground mb-2">結帳</p>
            <h1 className="text-2xl sm:text-3xl font-black">{starterEntry ? "AI創業家入門版" : productTitle}</h1>
            {starterEntry ? <p className="mt-2 text-sm text-muted-foreground">{(() => { const sp = plans.find((p) => p.code === "vibecoding-starter-six"); return sp && Number.isFinite(sp.price) && sp.price > 0 ? `${formatPlanMoney(sp.price)}，` : ""; })()}僅前六堂錄播課程，不含完整版與每月直播。</p>
              : campaign.subtitle && <p className="mt-2 text-sm text-muted-foreground">{campaign.subtitle}</p>}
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

      <>
      <div className="max-w-5xl mx-auto px-4 py-8 sm:py-10 grid md:grid-cols-5 gap-6 md:gap-8">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="md:col-span-3 min-w-0 space-y-5"
        >
          {canPair && pairOffer && <CartAddonReminder />}
          <section className={STEP_CARD} data-testid="step-cart">
          <StepHead n={1} title="購物車" note={plans.length > 1 ? "選一個方案，右邊會算好總金額。" : "確認你要買的課程。"} />

          {/* Plan picker */}
          <div className="space-y-2.5 mb-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-bold">{isGenericCheckout ? productTitle : "AI 商業影音課"}</p>
              <div className="flex gap-2">
                <button type="button" disabled={loading || partnerValidating} data-testid="change-primary-course" onClick={() => setChoosingPrimary(true)} className="min-h-11 rounded-lg border border-border px-3 text-sm font-bold text-primary hover:bg-muted focus-visible:outline disabled:opacity-50">更換主課程</button>
                <button type="button" disabled={loading || partnerValidating} data-testid="remove-primary-course" onClick={() => {
                  resetPrimarySelection();
                  setPrimaryRemoved(true);
                  setChoosingPrimary(true);
                  const nextParams = new URLSearchParams(window.location.search);
                  for (const key of ["course", "plan", "mode", "cart", "cohortId", "cohort"]) nextParams.delete(key);
                  nextParams.set("choose", "1");
                  navigate(`/checkout?${nextParams.toString()}`);
                }} className="min-h-11 rounded-lg border border-border px-3 text-sm text-destructive hover:bg-muted focus-visible:outline disabled:opacity-50">移除</button>
              </div>
            </div>
            {plans.map((p) => {
              const selected = p.code === selectedCode;
              // A package shows the price this buyer pays, with no struck-through figure beside it.
              const originalPrice = staffPrimary || p.code === "vibecoding-starter-six" ? 0 : isGenericCheckout ? p.originalPrice ?? campaign.originalPrice : campaign.originalPrice;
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
                      onClick={() => setSelectedCode(p.code)}
                    data-testid={`course-plan-${p.id}`}
                      className={`w-full text-left p-4 ${isVibe ? "pb-1" : ""} focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary rounded-xl`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap mb-1">
                          <span className="font-black text-base">{p.title}</span>
                          {p.includesPhysicalClass && <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-primary/10 text-primary">{p.seatDeliveryMode === "live" ? "含直播選課券" : p.seatDeliveryMode === "physical" ? "含實體選課券" : "含實體課"}</span>}
                          {(p.partySize ?? 1) > 1 && <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-900" data-testid="party-badge">{p.partySize} 人同行</span>}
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
                          <div className="text-xs text-muted-foreground line-through">{formatPlanMoney(originalPrice)}</div>
                        )}
                        <div className="text-xl font-black text-primary">{formatPlanMoney(priceOf(p))}</div>
                        {(p.partySize ?? 1) > 1 && <div className="text-[11px] font-bold text-muted-foreground">{p.partySize} 人合計，每人約 {formatPlanMoney(Math.round(priceOf(p) / (p.partySize ?? 1)))}</div>}
                        {savings > 0 && (
                          <div className="text-[10px] text-red-500 font-bold">省 {formatPlanMoney(savings)}</div>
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

          {seatVoucherPlan
            ? <p className="my-4 rounded-xl border border-primary/30 bg-primary/5 p-3 text-sm" data-testid="text-seat-voucher-plan">此方案含一張{selectedPlan?.seatDeliveryMode === "live" ? "直播課" : "實體課"}選課券。付款後到學員後台「選課與報名」自行選擇日期，不另收費；選課券效期一年。</p>
            : includesPhysicalClass
            ? <CohortSelector state={cohortState} onlineTotal={basketTotal / 100} includedInPlan={includesPhysicalClass} />
            : null}
          <CohortPaymentConfirmation state={physicalPayment} onError={setError} validate={validateForm} />
          {requiredCohortMissing && (
            <div className="mb-4 text-sm" role="status">
              <p>此方案含實體課，請先選擇開放報名的梯次才能購買。</p>
              {onlinePlan && <button type="button" className="text-primary underline mt-2" onClick={() => setSelectedCode(onlinePlan.code)}>改選純線上方案</button>}
            </div>
          )}
          {extras.length > 0 && (
            <ul className="mt-2 space-y-3 border-t border-border pt-5" data-testid="cart-extra-lines">
              {extras.map((item) => (
                <li key={item.slug} data-testid={`cart-line-${item.slug}`}>
                  <p className="mb-2 text-sm font-bold">{item.label}</p>
                  <div className="flex items-center gap-3 rounded-xl border-2 border-primary bg-primary/5 p-4">
                    <span className="min-w-0 flex-1">
                      <span className="block font-black">{item.plan.title}</span>
                      {item.cohort && <span className="mt-0.5 block text-xs text-muted-foreground">梯次：{item.cohort.name}{item.cohort.place ? `・${item.cohort.place}` : ""}</span>}
                      {item.plan.seatDeliveryMode && <span className="mt-0.5 block text-xs text-muted-foreground">含一張{item.plan.seatDeliveryMode === "live" ? "直播" : "實體"}選課券，付款後到學員後台選日期</span>}
                    </span>
                    {item.slug === STARTER_COURSE && starterSavingTwd > 0
                      ? <span className="shrink-0 text-right" data-testid="cart-starter-price"><span className="block text-xs text-muted-foreground line-through">{formatPlanMoney(item.plan.price)}</span><span className="block text-xl font-black text-primary">{starterNowTwd === 0 ? "免費" : formatPlanMoney(starterNowTwd)}</span></span>
                      : <span className="shrink-0 text-xl font-black text-primary">{formatPlanMoney(item.plan.price)}</span>}
                    <button type="button" onClick={() => { removeFromCart(item.slug); setError(""); setShowPaymentModal(false); }} className="shrink-0 text-sm font-bold text-muted-foreground underline hover:text-foreground" data-testid={`cart-remove-${item.slug}`}>移除</button>
                  </div>
                </li>
              ))}
            </ul>
          )}
          {canPair && (
            <div id="checkout-add-courses" className="scroll-mt-20">
            <AddCoursesPanel
              courses={addable.filter((course) => !firstGrants.includes(course.slug))}
              plans={coursePlans}
              added={extras}
              cartCount={courseCount}
              tierCount={tierCourses}
              starterInCart={starterPrimary || extras.some((item) => item.slug === STARTER_COURSE)}
              offer={pairOffer}
              startOpen={true}
              onAdd={(added) => {
                addToCart({ course: added.slug, plan: added.plan.code, ...(added.cohort ? { cohortId: added.cohort.id, cohortName: added.cohort.name, cohortPlace: added.cohort.place } : {}) });
                // An order of several courses takes no partner code, so one typed earlier is dropped.
                setHasPartnerCode(false); setPartnerCodeInput(""); setPartnerApplied(null); setPartnerError("");
                setError(""); setShowPaymentModal(false); setShowAddonModal(false);
              }}
              onRemove={(slug) => { removeFromCart(slug); setError(""); setShowPaymentModal(false); }}
            />
            </div>
          )}
          </section>

          <form onSubmit={handleSubmit} className="space-y-5">
            <section className={`${STEP_CARD} space-y-4`} data-testid="step-details">
            <StepHead n={2} title="你的資料" note="用來開通課程和寄通知。已經有帳號的話，填原本的 Email 和密碼。" />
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
                  className="min-w-0 flex-1 px-4 py-3 rounded-xl border border-border bg-background focus:outline-none focus:ring-2 focus:ring-primary/50 text-sm"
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
              <p className="text-xs text-muted-foreground mt-1">之後用這組 Email 和密碼登入上課。付款後會寄開課通知給你。</p>
            </div>
            {partyPlan && (
              <div className="rounded-2xl border border-primary/30 bg-primary/5 p-4 space-y-3" data-testid="party-companions">
                <div>
                  <p className="text-sm font-black">同行者資料（另外 {partySize - 1} 位）</p>
                  <p className="text-xs text-muted-foreground mt-0.5">付款後每個人都會收到通知信，用自己的 Email 登入上課{seatVoucherPlan ? "，也各有一張選課券可以自己選日期" : ""}。還沒有帳號的人，信裡會有設定密碼的連結。</p>
                </div>
                {companionRows.map((row, index) => (
                  <div key={index} className="grid gap-2 sm:grid-cols-2">
                    <input type="text" placeholder={`同行者 ${index + 1} 姓名`} value={row.name} autoComplete="off"
                      onChange={(e) => setCompanion(index, "name", e.target.value)} data-testid={`party-name-${index}`}
                      className="w-full min-w-0 px-4 py-3 rounded-xl border border-border bg-background focus:outline-none focus:ring-2 focus:ring-primary/50 text-sm" required />
                    <input type="email" placeholder={`同行者 ${index + 1} Email`} value={row.email} autoComplete="off"
                      onChange={(e) => setCompanion(index, "email", e.target.value)} data-testid={`party-email-${index}`}
                      className="w-full min-w-0 px-4 py-3 rounded-xl border border-border bg-background focus:outline-none focus:ring-2 focus:ring-primary/50 text-sm" required />
                  </div>
                ))}
              </div>
            )}
            </section>

            <section className={`${STEP_CARD} space-y-4`} data-testid="step-confirm">
            <StepHead n={3} title="確認並付款" note="有推薦碼或折扣碼在這裡輸入，沒有就直接往下。" />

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
            {(extras.length > 0 || partyPlan) && <p className="rounded-xl border border-border bg-muted/30 p-3 text-xs text-muted-foreground" data-testid="partner-code-off">{partyPlan ? "同行方案已經是優惠價，不能再用合作折扣碼。" : "一次買多門課時不能再用合作折扣碼。"}</p>}
            <div className={`rounded-xl border border-border bg-muted/30 p-3 ${extras.length > 0 || partyPlan ? "hidden" : ""}`}>
              <label className="flex items-start gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={hasPartnerCode}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setHasPartnerCode(checked);
                    if (!checked) clearPartnerCode();
                  }}
                  data-testid="partner-code-toggle"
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
                      data-testid="partner-code-input"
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
                        data-testid="partner-code-apply"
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
                      已套用折扣碼 {partnerApplied.code}，折抵 {formatPlanMoney(partnerApplied.discountAmount)}
                      {partnerApplied.partnerName && <span className="text-muted-foreground font-normal">（{partnerApplied.partnerName}）</span>}
                    </p>
                  )}
                </div>
              )}
            </div>

            {packageInCart && attendancePolicy && (
              <label className="flex items-start gap-2 cursor-pointer select-none rounded-xl border border-sky-200 bg-sky-50 px-3 py-2.5" data-testid="attendance-terms">
                <input type="checkbox" checked={attendanceAgreed} onChange={(event) => { setAttendanceAgreed(event.target.checked); setError(""); }}
                  data-testid="checkout-attendance-agreement" className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer rounded border-border" />
                <span className="text-xs leading-relaxed text-sky-950"><b>AI 超級員工參加條款：</b>{attendancePolicy.text}</span>
              </label>
            )}

            {/* Terms agreement */}
            <label className="flex items-start gap-2 cursor-pointer select-none px-3 py-2.5 rounded-xl bg-muted/30">
              <input
                type="checkbox"
                checked={agreed}
                onChange={(e) => setAgreed(e.target.checked)}
                  data-testid="checkout-terms-agreement"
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
                  data-testid="checkout-contract-agreement"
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
              disabled={loading || requiredCohortMissing}
              className="w-full inline-flex items-center justify-center gap-2 px-6 py-4 rounded-xl font-black text-base bg-gradient-to-r from-primary to-accent text-white shadow-lg shadow-primary/25 hover:shadow-xl hover:shadow-primary/40 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <>
                  <ShoppingCart className="w-5 h-5" />
                  選擇付款方式・{formattedPayableTotal}
                </>
              )}
            </button>
            <p className="text-center text-xs text-muted-foreground">下一步才會選信用卡、轉帳或分期，現在還不會扣款。</p>
            </section>
          </form>
        </motion.div>

        {/* Order summary */}
        <div className="md:col-span-2 min-w-0">
          <div className="rounded-2xl border border-border bg-card p-5 sm:p-6 sticky top-6">
            <div className="text-xs text-muted-foreground mb-1">購物車</div>
            <h2 className="text-lg font-black mb-3">{selectedPlan?.title || "—"}</h2>

            <div className="space-y-1.5 pb-4 border-b border-border">
              {(!isGenericCheckout || summaryOriginalPrice > (selectedPlan?.price ?? 0)) && (
                <div className="flex items-baseline justify-between text-sm">
                  <span className="text-muted-foreground">原價</span>
                  <span className="line-through text-muted-foreground">{formatPlanMoney(summaryOriginalPrice)}</span>
                </div>
              )}
              <div className="flex items-baseline justify-between">
                <span className="text-sm font-bold">{isGenericCheckout ? "方案售價" : "募資優惠價"}</span>
                <span className={`font-black text-primary ${partnerApplied ? "text-lg line-through opacity-60" : "text-3xl"}`}>{formatPlanMoney(basePrice)}</span>
              </div>
              {partnerApplied && (
                <div className="flex items-baseline justify-between pt-1">
                  <span className="text-sm font-bold text-green-600 flex items-center gap-1">
                    <Gift className="w-3.5 h-3.5" /> 折扣後
                  </span>
                  <span className="text-3xl font-black text-green-600">{formatPlanMoney(finalPrice)}</span>
                </div>
              )}
              {selectedPlan && summaryOriginalPrice > selectedPlan.price && (
                <div className="inline-block mt-1 px-2 py-0.5 rounded-full bg-red-500/10 text-red-500 text-xs font-bold">
                  省 {formatPlanMoney(summaryOriginalPrice - selectedPlan.price)} ・約 {Math.round((selectedPlan.price / summaryOriginalPrice) * 10)} 折
                </div>
              )}
              {partnerApplied && (
                <div className="mt-1 text-xs text-green-600 font-medium">
                  合作碼 {partnerApplied.code} 再折 {formatPlanMoney(partnerApplied.discountAmount)}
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

            {selectedAddons.length > 0 && (
              <div className="border-t border-border mt-4 pt-4 space-y-2">
                <p className="text-sm font-bold">已加購服務</p>
                {selectedAddons.map((service) => (
                  <div key={String(service.id)} className="flex items-baseline justify-between gap-3 text-sm">
                    <span className="text-muted-foreground">{service.name}</span>
                    <span className="font-medium shrink-0">{formatServiceMoney(service.price)}</span>
                  </div>
                ))}
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="text-muted-foreground">服務小計</span>
                  <span className="font-medium shrink-0">{formatServiceMoney(addonTotal)}</span>
                </div>
              </div>
            )}

            {cohortState.selected && (
              <div className="border-t border-border mt-4 pt-4 flex justify-between gap-3 text-sm">
                <span>{cohortState.selected.deliveryMode === "live" ? "直播課" : "實體課"}：{cohortState.selected.name}</span>
                <span className="shrink-0">{includesPhysicalClass ? "已含於方案" : formatPlanMoney(physicalTotal / 100)}</span>
              </div>
            )}
            {alumniPackagePrice && <p className="mt-2 text-xs font-bold text-green-600" data-testid="summary-alumni-price">已套用舊生價</p>}
            {extras.length > 0 && (
              <div className="border-t border-border mt-4 pt-4 space-y-2 text-sm" data-testid="summary-extra-line">
                {extras.map((item) => <div key={item.slug} className="flex items-baseline justify-between gap-3"><span className="min-w-0">{item.label}・{item.plan.title}</span><span className="shrink-0 font-bold">{formatPlanMoney(item.plan.price)}</span></div>)}
                {starterSavingTwd > 0 && <div className="flex items-baseline justify-between gap-3 font-bold text-green-600" data-testid="summary-starter-saving"><span>{starterSavingLabel}</span><span>- {formatPlanMoney(starterSavingTwd)}</span></div>}
                {pairDiscountTwd > 0 && <div className="flex items-baseline justify-between gap-3 font-bold text-green-600" data-testid="summary-pair-discount"><span>{tierCourses} 門一起買</span><span>- {formatPlanMoney(pairDiscountTwd)}</span></div>}
              </div>
            )}
            <div className="border-t border-border mt-4 pt-4 flex items-baseline justify-between" data-testid="checkout-payable-total" aria-live="polite">
              <span className="font-bold">應付總額</span>
              <span className="text-2xl font-black">{formattedPayableTotal}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Optional service add-ons are loaded from the public catalogue only
          after the required checkout details and agreements are complete. */}
      <AnimatePresence>
        {showAddonModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-0 sm:p-4"
            onClick={() => setShowAddonModal(false)}
          >
            <motion.div
              initial={{ y: 30, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 30, opacity: 0 }}
              onClick={(event) => event.stopPropagation()}
              className="w-full sm:max-w-lg bg-background rounded-t-3xl sm:rounded-3xl border border-border shadow-2xl max-h-[92vh] overflow-y-auto"
              role="dialog"
              aria-modal="true"
              aria-labelledby="addon-heading"
            >
              <div className="sticky top-0 bg-background/95 backdrop-blur border-b border-border px-5 py-4 flex items-center justify-between">
                <div>
                  <p className="text-xs text-muted-foreground">選填</p>
                  <h3 id="addon-heading" className="text-lg font-black">是否加購服務？</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAddonModal(false)}
                  className="w-8 h-8 rounded-full hover:bg-muted flex items-center justify-center"
                  aria-label="返回填寫資料"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 space-y-3">
                <p className="text-sm text-muted-foreground">
                  以下只顯示目前方案可加購、且仍在販售中的服務。服務不會預先勾選。
                </p>
                {servicesLoadState === "loading" && (
                  <div className="py-10 flex flex-col items-center gap-3 text-sm text-muted-foreground">
                    <Loader2 className="w-6 h-6 animate-spin text-primary" />
                    載入可加購服務中…
                  </div>
                )}
                {servicesLoadState === "error" && (
                  <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-600">
                    <p>{servicesError}</p>
                    <button type="button" onClick={() => void loadServices()} className="mt-2 font-bold underline">
                      重試載入
                    </button>
                  </div>
                )}
                {servicesLoadState === "ready" && eligibleServices.length === 0 && (
                  <div className="rounded-xl border border-border bg-muted/30 p-4 text-sm text-muted-foreground">
                    此方案目前沒有可加購的服務。你可以直接繼續選擇付款方式。
                  </div>
                )}
                {servicesLoadState === "ready" && eligibleServices.map((service) => {
                  const checked = selectedAddonIds.includes(service.id);
                  return (
                    <label
                      key={String(service.id)}
                      className={`block rounded-xl border-2 p-4 cursor-pointer transition-colors ${
                        checked ? "border-primary bg-primary/5" : "border-border hover:border-primary/40"
                      }`}
                    >
                      <div className="flex gap-3">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleAddon(service.id)}
                          data-testid={`addon-service-${service.id}`}
                          className="mt-1 w-4 h-4 rounded border-border text-primary focus:ring-primary/50 shrink-0"
                        />
                        <span className="flex-1 min-w-0">
                          <span className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                            <span className="font-bold">{service.name}</span>
                            <span className="font-black text-primary shrink-0">{formatServiceMoney(service.price)}</span>
                          </span>
                          {service.description && (
                            <span className="block mt-1 text-sm text-muted-foreground">{service.description}</span>
                          )}
                        </span>
                      </div>
                    </label>
                  );
                })}

                <div className="rounded-xl border border-border bg-muted/20 px-4 py-3 flex items-center justify-between gap-3">
                  <span className="text-sm font-bold">目前總額</span>
                  <span className="text-xl font-black" data-testid="addon-payable-total">{formattedPayableTotal}</span>
                </div>
                {cohortState.selected && <p className="text-sm">{cohortState.selected.deliveryMode === "live" ? "直播課" : "實體課"}：{cohortState.selected.name} · {includesPhysicalClass ? "已含於方案" : formatPlanMoney(physicalTotal / 100)}</p>}
                <p className="text-xs text-muted-foreground">最終金額、幣別與服務資格由伺服器於建立付款時確認。</p>
              </div>

              <div className="border-t border-border p-4 sm:p-5 flex flex-col-reverse sm:flex-row gap-2">
                <button
                  type="button"
                  onClick={() => openPaymentModal(true)}
                  data-testid="addon-skip"
                  className="flex-1 px-4 py-3 rounded-xl border-2 border-border font-bold text-sm hover:border-primary/40 transition-colors"
                >
                  跳過加購
                </button>
                <button
                  type="button"
                  disabled={servicesLoadState === "loading"}
                  onClick={() => openPaymentModal()}
                  data-testid="addon-continue"
                  className="flex-1 px-4 py-3 rounded-xl bg-gradient-to-r from-primary to-accent text-white font-black text-sm disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {hasSelectedAddons ? "繼續付款" : "繼續選擇付款方式"}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Payment Modal */}
      <AnimatePresence>
        {showPay4uTutorial && <Pay4uTutorial loading={loading} onConfirm={() => void handlePay4uPay()} onClose={() => setShowPay4uTutorial(false)} />}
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
                {hasSelectedAddons && !includesPhysicalClass ? (
                  <>
                    <div className="rounded-xl border border-primary/30 bg-primary/5 p-4">
                      <div className="flex items-center gap-2 font-black">
                        <CreditCard className="w-5 h-5 text-primary" />
                        含加購服務：信用卡付款
                      </div>
                      <p className="mt-1 text-sm text-muted-foreground">
                        加購服務訂單會使用 Stripe Checkout 信用卡付款；不會改用其他付款方式。
                      </p>
                    </div>
                    <div className="space-y-2 rounded-xl border border-border p-4 text-sm">
                      <div className="flex justify-between gap-3">
                        <span className="text-muted-foreground">課程方案</span>
                        <span>{formatServiceMoney(discountedCourseSubtotal)}</span>
                      </div>
                      {partnerApplied && (
                        <div className="flex justify-between gap-3 text-green-700">
                          <span>合作碼 {partnerApplied.code}</span>
                          <span>已折抵 {formatPlanMoney(partnerApplied.discountAmount)}</span>
                        </div>
                      )}
                      {selectedAddons.map((service) => (
                        <div key={String(service.id)} className="flex justify-between gap-3">
                          <span className="text-muted-foreground">{service.name}</span>
                          <span>{formatServiceMoney(service.price)}</span>
                        </div>
                      ))}
                      {cohortState.selected && (
                        <div className="flex justify-between gap-3">
                          <span>{cohortState.selected.deliveryMode === "live" ? "直播課" : "實體課"}：{cohortState.selected.name}</span>
                          <span>{includesPhysicalClass ? "已含於方案" : formatPlanMoney(physicalTotal / 100)}</span>
                        </div>
                      )}
                      {extras.map((item) => <div key={item.slug} className="flex justify-between gap-3"><span>{item.label}・{item.plan.title}</span><span>{formatPlanMoney(item.plan.price)}</span></div>)}
                  {starterSavingTwd > 0 && <div className="flex justify-between gap-3 text-green-600"><span>{starterSavingLabel}</span><span>- {formatPlanMoney(starterSavingTwd)}</span></div>}
                  {pairDiscountTwd > 0 && <div className="flex justify-between gap-3 text-green-600"><span>{tierCourses} 門一起買</span><span>- {formatPlanMoney(pairDiscountTwd)}</span></div>}
                  <div className="border-t border-border pt-2 flex justify-between gap-3 font-black" data-testid="payment-payable-total">
                        <span>應付總額</span>
                        <span>{formattedPayableTotal}</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handleAddonBasketPay}
                      disabled={loading}
                      data-testid="addon-stripe-pay"
                      className="w-full flex items-center gap-3 p-4 rounded-2xl bg-gradient-to-r from-primary to-accent text-white font-bold hover:shadow-lg hover:shadow-primary/30 transition-all disabled:opacity-50"
                    >
                      {loading ? <Loader2 className="w-6 h-6 shrink-0 animate-spin" /> : <CreditCard className="w-6 h-6 shrink-0" />}
                      <div className="flex-1 text-left">
                        <p className="text-base">前往 Stripe 信用卡付款</p>
                        <p className="text-xs text-white/80 font-normal">安全加密刷卡，包含課程與已選服務</p>
                      </div>
                      <ArrowRight className="w-5 h-5 shrink-0" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowPaymentModal(false);
                        setShowAddonModal(true);
                      }}
                      disabled={loading}
                      className="w-full text-sm font-bold text-primary hover:underline disabled:opacity-50"
                    >
                      返回修改加購服務
                    </button>
                  </>
                ) : (
                  <>
                <div className="rounded-xl border border-border p-4 space-y-2 text-sm">
                  <div className="flex justify-between gap-3"><span>{selectedPlan?.title}</span><span>{formatPlanMoney(finalPrice)}</span></div>
                  {cohortState.selected && <div className="flex justify-between gap-3"><span>{cohortState.selected.deliveryMode === "live" ? "直播課" : "實體課"}：{cohortState.selected.name}</span><span>{includesPhysicalClass ? "已含於方案" : formatPlanMoney(physicalTotal / 100)}</span></div>}
                  {selectedAddons.map(service => <div key={service.id} className="flex justify-between gap-3"><span>{service.name}</span><span>{formatServiceMoney(service.price)}</span></div>)}
                  {extras.map((item) => <div key={item.slug} className="flex justify-between gap-3"><span>{item.label}・{item.plan.title}</span><span>{formatPlanMoney(item.plan.price)}</span></div>)}
                  {starterSavingTwd > 0 && <div className="flex justify-between gap-3 text-green-600"><span>{starterSavingLabel}</span><span>- {formatPlanMoney(starterSavingTwd)}</span></div>}
                  {pairDiscountTwd > 0 && <div className="flex justify-between gap-3 text-green-600"><span>{tierCourses} 門一起買</span><span>- {formatPlanMoney(pairDiscountTwd)}</span></div>}
                  <div className="border-t border-border pt-2 flex justify-between gap-3 font-black" data-testid="payment-payable-total"><span>應付總額</span><span>{formattedPayableTotal}</span></div>
                </div>
                <div className="flex flex-col items-center gap-1.5 pb-1">
                  <div className="inline-flex rounded-lg border border-border p-0.5">
                    <button
                      type="button"
                      onClick={() => setIsOverseas(false)} data-testid="toggle-domestic"
                      className={`px-4 py-1.5 text-xs font-semibold rounded-md transition-colors ${!isOverseas ? "bg-primary text-white" : "text-muted-foreground hover:text-foreground"}`}
                    >
                      台灣地區
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsOverseas(true)} data-testid="toggle-overseas"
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
                  data-testid="plain-stripe-pay"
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
                    onClick={handleAirwallexPay} data-testid="pay-airwallex"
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
                      onClick={handleNewebpayPay} data-testid="pay-newebpay"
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
                      onClick={() => handleEcpayInstallmentPay(3)} data-testid="pay-ecpay-3"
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
                      onClick={() => handleEcpayInstallmentPay(6)} data-testid="pay-ecpay-6"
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

                    {pay4uCashInstalment && (
                      <button type="button" onClick={() => { setShowPaymentModal(false); setShowPay4uTutorial(true); }} data-testid="pay-pay4u-cash"
                        className="w-full flex items-center gap-3 p-4 rounded-2xl bg-card border-2 border-green-500/40 hover:border-green-500 hover:bg-green-500/5 transition-all">
                        <Banknote className="w-6 h-6 text-green-600 shrink-0" />
                        <div className="flex-1 text-left">
                          <p className="text-base font-bold">和潤現金無卡分期</p>
                          <p className="text-xs text-muted-foreground font-normal">線上申辦無卡分期，免信用卡</p>
                        </div>
                        <ArrowRight className="w-5 h-5 text-green-600 shrink-0" />
                      </button>
                    )}

                    {(includesPhysicalClass || cohortState.selected || seatVoucherPlan || partyPlan || extras.length > 0) && (
                      <button type="button" onClick={() => void payPhysical("pay4u")} data-testid="pay-pay4u" className="w-full p-4 rounded-2xl border-2 border-border text-left">
                        <p className="text-base font-bold">Pay4U 付款</p>
                        <p className="text-xs text-muted-foreground">無卡分期 3 期，免信用卡；審核通過並完成付款後開通課程</p>
                      </button>
                    )}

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
                  </>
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
                    data-testid="checkout-contract-agreement"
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

      </>
      <section aria-labelledby="checkout-contact-heading" className="mx-auto max-w-5xl px-4 pb-10">
        <div className="rounded-2xl border border-border bg-card p-5 text-center sm:p-7">
          <h2 id="checkout-contact-heading" className="text-lg font-bold">訂購有問題？聯絡官方客服</h2>
          <p className="mt-2 text-sm text-muted-foreground">課程、方案或付款問題，都可以透過以下方式詢問。</p>
          <div className="mt-5 flex flex-col justify-center gap-3 sm:flex-row">
            <a
              href="https://lin.ee/xTi1XBz"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#087C3C] px-6 py-3 font-bold text-white hover:bg-[#066332] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary"
            >
              <MessageCircle aria-hidden="true" className="h-5 w-5" />
              官方 LINE
              <span className="sr-only">（另開新視窗）</span>
            </a>
            <a
              href="https://wa.me/85251648207"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#075E54] px-6 py-3 font-bold text-white hover:bg-[#064C44] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary"
            >
              <MessageCircle aria-hidden="true" className="h-5 w-5" />
              WhatsApp 客服
              <span className="sr-only">（另開新視窗）</span>
            </a>
          </div>
        </div>
      </section>
      <Footer />
    </div>
  );
}
