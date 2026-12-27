import { withAiReferral } from "../lib/aiReferral";
import { useEffect, useRef, useState } from "react";
import { Check, Gift, ShieldCheck } from "lucide-react";
import { Footer } from "../components/Footer";
import { twd, dispatchCohortPayment, type CohortPayment, type Gateway } from "../lib/cohorts";
import { PurchaseAgreementContent, CONTRACT_VERSION } from "../components/PurchaseAgreement";

// 說明會限定方案：幾張卡片（後台可隱藏其中幾張），選一張就在同一頁填資料付款。價格由 /api/seminar-offer 決定，
// 訂單帶 seminarOfferCode 才會用這些價格；官網售價與共用結帳頁不受影響。
// AI 超級員工是含一堂課的套裝，所以要選實體或直播；上課日期付款後到學員後台再選。

type Mode = "physical" | "live";
type Card = "starter" | "middle" | "entrepreneur" | "staff" | "bundle";
const CARD_IDS: readonly Card[] = ["starter", "middle", "entrepreneur", "staff", "bundle"];
type Single = { planCode: string; title: string; voucherMode: Mode };
type Offer = { enabled: boolean; starterPriceTwd: number; middlePriceTwd: number; entrepreneurPriceTwd: number; staffPriceTwd: number; bundlePriceTwd: number; hiddenCards: Card[];
  // 小學班 and 中學班 are each sold as a class-voucher plan: the course plus one voucher, the date picked after payment.
  starter: Single | null; middle: Single | null;
  coaching: { meetings: number; days: number };
  gifts: { slug: string; title: string; voucherMode: Mode | null }[] };
type Pkg = { planCode: string; title: string; deliveryMode: Mode; newStudentPriceTwd: number; alumniPriceTwd: number; isActive: boolean };
type Catalogue = {
  packages: Pkg[]; isAlumni: boolean; policy: { version: string; text: string } | null;
  entrepreneur: { planCode: string; priceTwd: number } | null; monthlyLivePlan: string | null;
};
type User = { name: string; email: string };
type Region = "tw" | "intl";
type Applied = { code: string; discountAmount: number; finalPrice: number; basePrice: number; planCode: string };

const SEMINAR_OFFER_CODE = "seminar";
/** 大學班 bought alone (not sold on this page): with 小學班 and 中學班 it makes the "分開買" total of 大學陪跑班. */
const UNIVERSITY_ALONE_TWD = 29800;
/** What this page calls the courses; the student portal still shows the course's own title. */
const STAGE_NAME: Record<string, string> = { "ai-starter": "小學班", "ai-middle": "中學班" };
const MODE_LABEL: Record<Mode, string> = { physical: "實體課", live: "直播課" };
const MODE_NOTE: Record<Mode, string> = { physical: "到教室現場上一堂課", live: "線上同步直播上一堂課" };
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const COUNTRY_CODES = [
  { code: "+886", label: "台灣 +886" }, { code: "+852", label: "香港 +852" }, { code: "+853", label: "澳門 +853" },
  { code: "+60", label: "馬來西亞 +60" }, { code: "+65", label: "新加坡 +65" }, { code: "+86", label: "中國 +86" },
  { code: "+81", label: "日本 +81" }, { code: "+1", label: "美國／加拿大 +1" }, { code: "+61", label: "澳洲 +61" },
  { code: "+44", label: "英國 +44" },
];
const GATEWAYS: { region: Region; id: string; gateway: Gateway; paymentMethod?: string; installment?: number; label: string; note: string; min?: number; only?: Card }[] = [
  // Stripe is offered first to buyers in Taiwan too; it is the same checkout as the overseas entry below.
  { region: "tw", id: "stripe-tw", gateway: "stripe", label: "信用卡一次付清（Stripe）", note: "Stripe 安全加密刷卡，以新台幣計價" },
  { region: "tw", id: "newebpay-credit", gateway: "newebpay", paymentMethod: "credit", label: "信用卡一次付清", note: "藍新金流" },
  { region: "tw", id: "ecpay-3", gateway: "ecpay", installment: 3, label: "信用卡分 3 期", note: "綠界，最低 TWD 5,000", min: 5000 },
  { region: "tw", id: "ecpay-6", gateway: "ecpay", installment: 6, label: "信用卡分 6 期", note: "綠界，最低 TWD 5,000", min: 5000 },
  { region: "tw", id: "ecpay-12", gateway: "ecpay", installment: 12, label: "信用卡分 12 期零利率", note: "綠界，大學陪跑班專用", min: 30000, only: "bundle" },
  { region: "tw", id: "newebpay-atm", gateway: "newebpay", paymentMethod: "atm", label: "ATM 轉帳", note: "藍新金流，取得虛擬帳號後轉帳" },
  { region: "tw", id: "pay4u-3", gateway: "pay4u", installment: 3, label: "無卡分期 3 期", note: "Pay4U，免信用卡，審核後分期" },
  { region: "intl", id: "stripe", gateway: "stripe", label: "Stripe 信用卡", note: "一次付清，以新台幣計價" },
  { region: "intl", id: "airwallex", gateway: "airwallex", label: "Airwallex 信用卡", note: "一次付清，以新台幣計價" },
];
const STEP_CARD = "rounded-2xl border border-border bg-card p-5 sm:p-7";
/** Heading of a numbered step, the same as on the shared checkout. */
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
async function readJson(response: Response) { try { return await response.json(); } catch { return {}; } }

export default function SeminarOffer() {
  const [offer, setOffer] = useState<Offer | null>(null);
  const [catalogue, setCatalogue] = useState<Catalogue | null>(null);
  const [loadError, setLoadError] = useState("");
  const [reload, setReload] = useState(0);
  const [user, setUser] = useState<User | null>(null);
  const [checking, setChecking] = useState(true);
  const [card, setCard] = useState<Card | "">("");
  const [mode, setMode] = useState<Mode | "">("");
  const [step, setStep] = useState<"new" | "login">("new");
  const [name, setName] = useState(""); const [email, setEmail] = useState(""); const [password, setPassword] = useState("");
  const [country, setCountry] = useState("+886"); const [localPhone, setLocalPhone] = useState("");
  const [region, setRegion] = useState<Region>("tw"); const [method, setMethod] = useState("");
  const [agreed, setAgreed] = useState(false); const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false); const [error, setError] = useState("");
  // Discount code: single-course cards only, applied to the seminar price. Never on the big package.
  const [codeInput, setCodeInput] = useState("");
  const [applied, setApplied] = useState<Applied | null>(null);
  const [codeError, setCodeError] = useState(""); const [codeBusy, setCodeBusy] = useState(false);
  const formRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    document.title = "說明會限定方案 — AI大學|AI University";
    // A page for people who were sent the link; keep it out of search results.
    const meta = document.createElement("meta");
    meta.name = "robots"; meta.content = "noindex, nofollow";
    document.head.appendChild(meta);
    fetch("/api/auth/me", { credentials: "include" }).then(async (response) => { if (response.ok) setUser(await response.json()); })
      .catch(() => { /* an unknown session is treated as logged out; the order endpoint decides */ }).finally(() => setChecking(false));
    return () => { meta.remove(); };
  }, []);

  // Prices and what is on sale depend on the session (a returning student keeps a lower package price).
  useEffect(() => {
    const controller = new AbortController();
    setLoadError(""); setOffer(null); setCatalogue(null);
    Promise.all([
      fetch("/api/seminar-offer", { signal: controller.signal }).then(async (response) => ({ ok: response.ok, data: await readJson(response) })),
      fetch("/api/staff-packages", { credentials: "include", signal: controller.signal }).then(async (response) => ({ ok: response.ok, data: await readJson(response) })),
    ]).then(([seminar, staff]) => {
      const o = seminar.data;
      const price = (value: unknown) => Number.isSafeInteger(value) && (value as number) > 0;
      if (!seminar.ok || typeof o.enabled !== "boolean" || ![o.starterPriceTwd, o.middlePriceTwd, o.entrepreneurPriceTwd, o.staffPriceTwd, o.bundlePriceTwd].every(price) || !Array.isArray(o.gifts) || !Array.isArray(o.hiddenCards)) throw new Error("offer");
      if (!staff.ok || !Array.isArray(staff.data.packages)) throw new Error("packages");
      const d = staff.data, policy = d.attendancePolicy, ent = d.entrepreneurOffer, live = d.monthlyLiveOffer;
      const single = (raw: any, name: string): Single | null => raw && raw.available === true && typeof raw.planCode === "string" && raw.planCode && (raw.voucherMode === "physical" || raw.voucherMode === "live")
        ? { planCode: raw.planCode, title: typeof raw.title === "string" && raw.title ? raw.title : name, voucherMode: raw.voucherMode } : null;
      if (!price(o.coaching?.meetings) || !price(o.coaching?.days)) throw new Error("coaching");
      setOffer({ enabled: o.enabled, starterPriceTwd: o.starterPriceTwd, middlePriceTwd: o.middlePriceTwd, entrepreneurPriceTwd: o.entrepreneurPriceTwd, staffPriceTwd: o.staffPriceTwd, bundlePriceTwd: o.bundlePriceTwd,
        hiddenCards: CARD_IDS.filter((id) => (o.hiddenCards as unknown[]).includes(id)),
        starter: single(o.starter, "小學班"), middle: single(o.middle, "中學班"),
        coaching: { meetings: o.coaching.meetings, days: o.coaching.days },
        gifts: (o.gifts as { slug: unknown; title: unknown; voucherMode?: unknown }[]).filter((gift) => typeof gift.slug === "string" && typeof gift.title === "string")
          .map((gift) => ({ slug: gift.slug as string, title: gift.title as string, voucherMode: gift.voucherMode === "physical" || gift.voucherMode === "live" ? gift.voucherMode : null })) });
      setCatalogue({
        packages: (d.packages as Pkg[]).filter((pack) => pack.isActive), isAlumni: d.isAlumni === true,
        policy: policy && typeof policy.version === "string" && policy.version && typeof policy.text === "string" && policy.text.trim() ? { version: policy.version, text: policy.text } : null,
        entrepreneur: ent && typeof ent.planCode === "string" && ent.planCode && price(ent.priceTwd) ? { planCode: ent.planCode, priceTwd: ent.priceTwd } : null,
        monthlyLivePlan: live && live.isActive === true && typeof live.planCode === "string" ? live.planCode : null,
      });
    }).catch(() => { if (!controller.signal.aborted) setLoadError("無法載入方案，請重新整理"); });
    return () => controller.abort();
  }, [user?.email, reload]);
  useEffect(() => { setConsent(false); }, [catalogue?.policy?.version]);

  const packages = catalogue?.packages ?? [];
  const staffReady = packages.length > 0 && !!catalogue?.monthlyLivePlan;
  const available: Record<Card, boolean> = { starter: !!offer?.starter, middle: !!offer?.middle, entrepreneur: !!catalogue?.entrepreneur, staff: staffReady, bundle: staffReady };
  const pkg = packages.find((pack) => pack.deliveryMode === mode);
  const needsMode = card === "staff" || card === "bundle";
  const alumni = !!user && !!catalogue?.isAlumni;
  // Same rule as the server: a returning student keeps their own package price when it is lower.
  const staffPriceFor = (pack: Pkg | undefined) => !offer ? 0
    : alumni && pack && pack.alumniPriceTwd > 0 ? Math.min(offer.staffPriceTwd, pack.alumniPriceTwd) : offer.staffPriceTwd;
  const seminarPrice = !offer || !card ? 0 : card === "starter" ? offer.starterPriceTwd : card === "middle" ? offer.middlePriceTwd : card === "entrepreneur" ? offer.entrepreneurPriceTwd : card === "bundle" ? offer.bundlePriceTwd : staffPriceFor(pkg);
  const codeAllowed = card === "entrepreneur" || card === "staff";
  const codePlan = card === "entrepreneur" ? catalogue?.entrepreneur?.planCode ?? "" : card === "staff" ? pkg?.planCode ?? "" : "";
  // A code counts only for the plan and price it was checked against.
  const activeCode = codeAllowed && applied && applied.planCode === codePlan && applied.basePrice === seminarPrice ? applied : null;
  const expected = activeCode ? activeCode.finalPrice : seminarPrice;
  const publicStaffTwd = packages.length ? Math.max(...packages.map((pack) => pack.newStudentPriceTwd)) : 0;
  const publicEntTwd = catalogue?.entrepreneur?.priceTwd ?? 0;
  const gateway = GATEWAYS.find((entry) => entry.id === method);
  const phone = country && localPhone.trim() ? `${country} ${localPhone.trim().replace(/^0+/, "")}` : "";

  function pick(next: Card) {
    setCard(next); setError("");
    // 12 months belongs to one plan; choosing another drops it.
    if (GATEWAYS.some((entry) => entry.id === method && entry.only && entry.only !== next)) setMethod("");
    if (next !== "staff" && next !== "bundle") setMode("");
    else if (packages.length === 1) setMode(packages[0].deliveryMode);
    requestAnimationFrame(() => formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }
  async function login(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setError("");
    try {
      const response = await fetch("/api/auth/login", { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: email.trim(), password }) });
      const data = await readJson(response);
      if (!response.ok) throw new Error(data.message || "Email 或密碼不正確");
      setUser(data); setPassword(""); setStep("new");
    } catch (e) { setError(e instanceof Error ? e.message : "登入失敗"); } finally { setBusy(false); }
  }
  async function logout() {
    setError("");
    try { const response = await fetch("/api/auth/logout", { method: "POST", credentials: "include" }); if (!response.ok) throw new Error(); }
    catch { setError("登出失敗，仍以目前帳號登入。請重試，避免以錯誤帳號付款。"); return; }
    setUser(null); setPassword("");
  }
  async function checkCode(raw: string): Promise<Applied | string> {
    const code = raw.trim().toUpperCase();
    if (!code) return "請輸入優惠碼";
    if (!codeAllowed) return "此方案已是優惠價，不可再使用優惠碼";
    if (!codePlan || !(seminarPrice > 0)) return card === "staff" ? "請先選擇上課方式，再套用優惠碼" : "方案尚未載入完成";
    try {
      const response = await fetch(`/api/partner/validate/${encodeURIComponent(code)}?basePrice=${seminarPrice}&planCode=${encodeURIComponent(codePlan)}`);
      const data = await readJson(response);
      if (!response.ok || data.valid !== true || !Number.isSafeInteger(data.finalPrice) || data.finalPrice <= 0) return data.message || "此優惠碼無效、已失效，或不適用此方案";
      return { code: String(data.code ?? code), discountAmount: seminarPrice - data.finalPrice, finalPrice: data.finalPrice, basePrice: seminarPrice, planCode: codePlan };
    } catch { return "無法確認優惠碼，請稍後再試"; }
  }
  async function applyCode() {
    if (codeBusy) return;
    setCodeBusy(true); setCodeError(""); setError("");
    const result = await checkCode(codeInput);
    if (typeof result === "string") { setApplied(null); setCodeError(result); } else setApplied(result);
    setCodeBusy(false);
  }
  function clearCode() { setApplied(null); setCodeInput(""); setCodeError(""); }
  function validate(): string | null {
    if (!offer || !catalogue) return "方案尚未載入完成";
    if (!card) return "請先選擇方案";
    if (!available[card] || offer.hiddenCards.includes(card)) return "此方案目前未開放";
    if (needsMode && !pkg) return "請選擇上課方式（實體課或直播課）";
    if (!Number.isSafeInteger(expected) || expected <= 0) return "此方案價格尚未設定，暫時無法付款";
    if (!user) {
      if (!name.trim()) return "請填寫姓名";
      if (!EMAIL_RE.test(email.trim())) return "請填寫有效 Email";
      if (password.length < 6) return "密碼至少 6 個字元";
    }
    if (!country) return "請選擇手機國碼";
    if (!/^[0-9 \-]{6,15}$/.test(localPhone.trim())) return "請填寫有效手機號碼";
    if (!gateway) return "請選擇付款方式";
    if (gateway.only && gateway.only !== card) return `${gateway.label}不適用此方案，請選擇其他付款方式`;
    if (gateway.min && expected < gateway.min) return `${gateway.label}最低金額為 ${twd(gateway.min)}，請選擇其他付款方式`;
    if (needsMode && !catalogue.policy) return "參加條款載入失敗，請重新整理後再付款";
    if (needsMode && !consent) return "請勾選同意 AI 超級員工的參加條款";
    if (!agreed) return "請閱讀並同意購課合約";
    return null;
  }
  async function pay(event: React.FormEvent) {
    event.preventDefault(); if (busy) return; setError("");
    const problem = validate(); if (problem) { setError(problem); return; }
    setBusy(true);
    // A typed code that was never applied is checked now; an invalid one stops payment
    // instead of silently charging the full seminar price.
    let code = activeCode;
    if (codeAllowed && codeInput.trim() && !code) {
      const result = await checkCode(codeInput);
      if (typeof result === "string") { setCodeError(result); setError(`優惠碼未套用：${result}。請修正或清除優惠碼後再付款。`); setBusy(false); return; }
      setApplied(result); code = result;
    }
    const total = code ? code.finalPrice : seminarPrice;
    if (gateway!.min && total < gateway!.min) { setError(`${gateway!.label}最低金額為 ${twd(gateway!.min)}，請選擇其他付款方式`); setBusy(false); return; }
    try {
      const items = card === "starter" ? [{ planCode: offer!.starter!.planCode }]
        : card === "middle" ? [{ planCode: offer!.middle!.planCode }]
        : card === "entrepreneur" ? [{ planCode: catalogue!.entrepreneur!.planCode }]
        : [{ planCode: pkg!.planCode }, { planCode: catalogue!.monthlyLivePlan! }];
      const response = await fetch("/api/course-bundles/checkout", {
        method: "POST", credentials: "include", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          seminarOfferCode: SEMINAR_OFFER_CODE, bundleOfferCode: card === "bundle" ? `entrepreneur-staff-${pkg!.deliveryMode}` : undefined, items,
          gateway: gateway!.gateway, installment: gateway!.installment, paymentMethod: gateway!.paymentMethod,
          name: user ? user.name : name.trim(), email: user ? user.email : email.trim(), password: user ? undefined : password, phone,
          partnerCode: code ? code.code : undefined,
          contractVersion: CONTRACT_VERSION, referralCode: localStorage.getItem("referral_code") || undefined, source: withAiReferral(`seminar_offer:${card}`),
          ...(needsMode ? { attendanceConsent: true, attendancePolicyVersion: catalogue!.policy!.version } : {}),
        }),
      });
      const data = await readJson(response);
      if (!response.ok) throw new Error(data.message || "建立付款失敗，未完成任何扣款");
      if (!Number.isSafeInteger(data.amountTwd) || data.amountTwd <= 0) throw new Error("伺服器未提供有效應付金額，未前往付款");
      // Never send a buyer to pay an amount other than the one on the page.
      if (data.amountTwd !== total) { setReload((n) => n + 1); throw new Error(`伺服器確認的應付金額為 ${twd(data.amountTwd)}，與頁面顯示不同，尚未付款。價格已重新載入，請確認後再付款。`); }
      const id = data.bundleId ?? data.registrationId;
      if (id != null && data.statusToken) { try { sessionStorage.setItem(`bundle-status:${id}`, data.statusToken); } catch { /* token also in session */ } }
      const payment: CohortPayment = { ...(data.checkout?.type ? data.checkout : data), registrationId: undefined, statusToken: undefined };
      dispatchCohortPayment(payment);
    } catch (e) { setError(e instanceof Error ? e.message : "付款失敗"); setBusy(false); }
  }

  // Same look as the shared checkout: header bar, numbered step cards, gradient buttons, summary on the right.
  const field = "w-full px-4 py-3 rounded-xl border border-border bg-background focus:outline-none focus:ring-2 focus:ring-primary/50 text-sm disabled:opacity-60";
  const label = "block text-sm font-medium mb-1.5";
  const cta = "w-full inline-flex items-center justify-center gap-2 px-6 py-4 rounded-xl font-black text-base bg-gradient-to-r from-primary to-accent text-white shadow-lg shadow-primary/25 hover:shadow-xl hover:shadow-primary/40 transition-all disabled:opacity-50 disabled:cursor-not-allowed";
  // The package's own voucher plus one for each gift course that sells class vouchers.
  const bundleVouchers = 1 + (offer?.gifts.filter((gift) => gift.voucherMode).length ?? 0);
  const giftLabel = (gift: Offer["gifts"][number]) => {
    const name = STAGE_NAME[gift.slug] ?? gift.title;
    return gift.voucherMode ? `${name}（含${MODE_LABEL[gift.voucherMode]}選課券一張）` : name;
  };
  const starterMode = offer?.starter?.voucherMode ?? "physical";
  const middleMode = offer?.middle?.voucherMode ?? "physical";
  const allCards: { id: Card; name: string; price: number; publicPrice: number; lines: string[]; best?: boolean }[] = offer ? [
    { id: "starter", name: "小學班", price: offer.starterPriceTwd, publicPrice: 0,
      lines: [`${MODE_LABEL[starterMode]} 3 小時（選課券一張，日期付款後再選）`, "5 堂線上課程，付款後立即開通"] },
    { id: "middle", name: "中學班", price: offer.middlePriceTwd, publicPrice: 0,
      lines: ["學會用 AI 助理，做出自己的一頁式網站", "中學班線上課程（陸續開放）", `${MODE_LABEL[middleMode]}選課券一張（日期付款後再選）`, `送小學班（價值 ${twd(offer.starterPriceTwd)}）`] },
    { id: "entrepreneur", name: "AI 創業家", price: offer.entrepreneurPriceTwd, publicPrice: publicEntTwd,
      lines: ["AI 創業家完整線上課程", "付款後立即開通"] },
    { id: "staff", name: "AI 超級員工", price: offer.staffPriceTwd, publicPrice: publicStaffTwd,
      lines: ["AI 超級員工錄播課程一年", "一堂實體課或直播課（日期付款後再選）", "每月直播一年"] },
    { id: "bundle", name: "大學陪跑班", price: offer.bundlePriceTwd, publicPrice: offer.starterPriceTwd + offer.middlePriceTwd + UNIVERSITY_ALONE_TWD, best: true,
      lines: [`${offer.coaching.days} 天內 ${offer.coaching.meetings} 次陪跑會議（工作人員會跟你約時間）`, "大學班：AI 創業家網站課、AI 超級員工", `共 ${bundleVouchers} 張選課券，日期付款後再選`, "線上課可以看一年", "每月直播一年", "可用信用卡分 12 期零利率"] },
  ] : [];
  const cards = allCards.filter((entry) => !offer!.hiddenCards.includes(entry.id));
  const countText = ["", "", "兩個", "三個", "四個", "五個"][cards.length] ?? "";
  const chosen = cards.find((entry) => entry.id === card);
  const detailsStep = needsMode ? 3 : 2;

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border">
        <div className="max-w-5xl mx-auto px-4 py-4 flex items-center justify-between gap-4">
          <a href="/" className="text-sm font-black">AI 大學<span className="ml-1.5 font-medium text-muted-foreground">AI University</span></a>
          <span className="text-sm font-medium text-muted-foreground inline-flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-primary" /> 加密安全結帳
          </span>
        </div>
      </header>

      <div className="max-w-5xl mx-auto px-4 pt-6 sm:pt-8">
        <div className="rounded-2xl border border-border bg-card p-6 sm:p-8 shadow-lg">
          <p className="text-sm font-medium text-muted-foreground mb-2">說明會限定方案</p>
          <h1 className="text-2xl sm:text-3xl font-black">選一個方案，直接結帳</h1>
          <p className="mt-2 text-sm text-muted-foreground">以下是說明會學員專屬價格，只在這個頁面有效。選好方案後往下填資料付款即可。</p>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-4 py-8 sm:py-10">
        {loadError ? (
          <div role="alert" className={`${STEP_CARD} mx-auto max-w-md text-center`}>
            <p className="font-bold">{loadError}</p>
            <button type="button" onClick={() => setReload((n) => n + 1)} className="mt-4 rounded-xl border border-primary px-5 py-2.5 text-sm font-bold text-primary" data-testid="button-reload-offer">重新載入</button>
          </div>
        ) : !offer || !catalogue ? (
          <div className="grid gap-4 md:grid-cols-3" role="status" aria-label="正在載入方案">{[0, 1, 2].map((i) => <div key={i} className="h-72 animate-pulse rounded-2xl bg-muted" />)}</div>
        ) : !offer.enabled ? (
          <div className={`${STEP_CARD} mx-auto max-w-md text-center`} data-testid="seminar-offer-closed">
            <p className="text-xl font-black">說明會限定方案目前未開放</p>
            <p className="mt-2 text-sm text-muted-foreground">優惠已結束或尚未開始。仍可到官網查看課程。</p>
            <a href="/" className="mt-5 inline-block rounded-xl border border-primary px-5 py-2.5 text-sm font-bold text-primary">回到 AI 大學首頁</a>
          </div>
        ) : (
          <>
            <section className={STEP_CARD} data-testid="step-seminar-plan">
              <StepHead n={1} title="選方案" note={countText ? `${countText}方案選一個，選好後下面會出現付款資料。` : "選好方案後下面會出現付款資料。"} />
              {cards.length === 0 && <p className="text-sm text-muted-foreground" data-testid="seminar-offer-no-cards">目前沒有開放的方案。</p>}
              <div className={`grid items-stretch gap-4 ${cards.length >= 4 ? "md:grid-cols-2 lg:grid-cols-3" : cards.length === 3 ? "md:grid-cols-3" : cards.length === 2 ? "md:grid-cols-2" : "max-w-md"}`} role="radiogroup" aria-label="方案">
                {cards.map((entry) => {
                  const on = card === entry.id, open = available[entry.id];
                  return (
                    <button key={entry.id} type="button" role="radio" aria-checked={on} disabled={!open} onClick={() => pick(entry.id)} data-testid={`card-seminar-${entry.id}`}
                      className={`relative flex flex-col rounded-2xl border-2 bg-background p-5 text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 disabled:cursor-not-allowed disabled:opacity-50 ${on ? "border-primary bg-primary/5" : entry.best ? "border-primary/40 hover:border-primary" : "border-border hover:border-primary/50"}`}>
                      {entry.best && <span className="absolute -top-3 left-5 rounded-full bg-gradient-to-r from-primary to-accent px-3 py-1 text-xs font-black text-white shadow">最划算</span>}
                      <h3 className="text-base font-black leading-snug">{entry.name}</h3>
                      <p className="mt-3">
                        {entry.publicPrice > entry.price && <span className="block text-sm text-muted-foreground line-through" data-testid={`text-public-price-${entry.id}`}>{twd(entry.publicPrice)}</span>}
                        <span className="text-2xl font-black text-primary" data-testid={`text-seminar-price-${entry.id}`}>{twd(entry.price)}</span>
                      </p>
                      <ul className="mt-4 flex-1 space-y-2 text-sm leading-relaxed">
                        {entry.lines.map((line) => <li key={line} className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />{line}</li>)}
                        {entry.id === "bundle" && offer.gifts.map((gift) => (
                          <li key={gift.slug} className="flex gap-2 font-bold" data-testid={`text-seminar-gift-${gift.slug}`}><Gift className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />含 {giftLabel(gift)}</li>
                        ))}
                      </ul>
                      <span className={`mt-5 block rounded-xl py-2.5 text-center text-sm font-black ${on ? "bg-gradient-to-r from-primary to-accent text-white" : "border border-primary text-primary"}`}>
                        {!open ? "目前未開放" : on ? "已選擇" : "選這個方案"}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            <div ref={formRef} className="scroll-mt-6">
              {chosen && (
                <div className="mt-6 grid md:grid-cols-5 gap-6 md:gap-8">
                  <div className="md:col-span-3 min-w-0 space-y-5">
                    {needsMode && (
                      <section className={STEP_CARD} data-testid="step-seminar-mode">
                        <StepHead n={2} title="上課方式" note="AI 超級員工含一堂課。上課日期付款後到學員後台再選，不另收費。" />
                        <div className="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="上課方式">
                          {(["physical", "live"] as const).map((m) => {
                            const pack = packages.find((entry) => entry.deliveryMode === m), on = mode === m;
                            return (
                              <button key={m} type="button" role="radio" aria-checked={on} disabled={!pack} onClick={() => { setMode(m); setError(""); }} data-testid={`button-seminar-mode-${m}`}
                                className={`rounded-xl border-2 p-4 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${on ? "border-primary bg-primary/5" : "border-border hover:border-primary/50"}`}>
                                <span className="block text-base font-black">{MODE_LABEL[m]}</span>
                                <span className="mt-1 block text-xs text-muted-foreground">{pack ? MODE_NOTE[m] : "目前未開放"}</span>
                              </button>
                            );
                          })}
                        </div>
                      </section>
                    )}

                    <section className={`${STEP_CARD} space-y-4`} data-testid="step-seminar-details">
                      <StepHead n={detailsStep} title="你的資料" note="用來開通課程和寄通知。" />
                      {checking ? <p role="status" className="text-sm">確認登入狀態…</p> : user ? (
                        <div className="flex items-center justify-between gap-3 rounded-xl border border-border p-3 text-sm">
                          <span>已登入：<b>{user.name}</b><span className="block text-xs text-muted-foreground">{user.email}</span></span>
                          <button type="button" onClick={logout} className="shrink-0 underline" data-testid="button-seminar-switch-account">切換帳號</button>
                        </div>
                      ) : step === "login" ? (
                        <form onSubmit={login} className="space-y-3">
                          <p className="text-sm font-bold">學員登入</p>
                          <input aria-label="Email" placeholder="Email" className={field} type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} data-testid="input-seminar-login-email" />
                          <input aria-label="密碼" placeholder="密碼" className={field} type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} data-testid="input-seminar-login-password" />
                          <button disabled={busy} className="w-full rounded-xl border border-primary py-3 text-sm font-bold text-primary disabled:opacity-50" data-testid="button-seminar-login">{busy ? "登入中…" : "登入"}</button>
                          <button type="button" onClick={() => { setStep("new"); setPassword(""); setError(""); }} className="text-sm underline">我沒有帳號，直接填資料</button>
                        </form>
                      ) : (
                        <p className="text-sm text-muted-foreground">已經是學員？<button type="button" onClick={() => { setStep("login"); setPassword(""); setError(""); }} className="ml-1 font-bold text-primary underline" data-testid="button-seminar-have-account">先登入</button></p>
                      )}
                      {!checking && (user || step === "new") && (
                        <>
                          {!user && (
                            <>
                              <div><label className={label} htmlFor="so-name">姓名</label>
                                <input id="so-name" className={field} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} data-testid="input-seminar-name" /></div>
                              <div><label className={label} htmlFor="so-email">Email</label>
                                <input id="so-email" className={field} type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} data-testid="input-seminar-email" /></div>
                            </>
                          )}
                          <div>
                            <span className={label}>手機</span>
                            <div className="grid grid-cols-[minmax(0,9rem)_1fr] gap-2">
                              <select aria-label="國碼" className={field} value={country} onChange={(e) => setCountry(e.target.value)} data-testid="select-seminar-country">
                                {COUNTRY_CODES.map((entry) => <option key={entry.code} value={entry.code}>{entry.label}</option>)}
                              </select>
                              <input aria-label="手機號碼" className={field} type="tel" inputMode="tel" autoComplete="tel-national" value={localPhone} onChange={(e) => setLocalPhone(e.target.value)} data-testid="input-seminar-phone" />
                            </div>
                          </div>
                          {!user && (
                            <div><label className={label} htmlFor="so-password">設定登入密碼（至少 6 個字元）</label>
                              <input id="so-password" className={field} type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} data-testid="input-seminar-password" />
                              <p className="mt-1 text-xs text-muted-foreground">付款後用 Email 和這組密碼登入學員中心上課。</p></div>
                          )}
                        </>
                      )}
                    </section>

                    {!checking && (user || step === "new") && (
                      <form onSubmit={pay} noValidate>
                        <section className={`${STEP_CARD} space-y-4`} data-testid="step-seminar-pay">
                          <StepHead n={detailsStep + 1} title="確認並付款" note="選付款方式，勾選同意後前往付款。" />
                          <div>
                            <div className="mb-3 grid grid-cols-2 rounded-xl border border-border bg-muted/50 p-1" role="group" aria-label="付款地區">
                              {([["tw", "台灣付款"], ["intl", "海外信用卡"]] as const).map(([r, text]) => (
                                <button key={r} type="button" aria-pressed={region === r} onClick={() => { if (r !== region) { setRegion(r); setMethod(""); setError(""); } }} data-testid={`button-seminar-region-${r}`}
                                  className={`rounded-lg px-3 py-2 text-sm font-bold transition-colors ${region === r ? "bg-gradient-to-r from-primary to-accent text-white" : "text-muted-foreground"}`}>{text}</button>
                              ))}
                            </div>
                            <div className="space-y-2">
                              {GATEWAYS.filter((entry) => entry.region === region && (!entry.only || entry.only === card)).map((entry) => {
                                const disabled = !!entry.min && expected < entry.min;
                                return (
                                  <label key={entry.id} className={`flex min-h-[52px] cursor-pointer items-center gap-3 rounded-xl border px-3 py-2.5 text-sm transition-colors ${method === entry.id ? "border-primary bg-primary/5" : "border-border"} ${disabled ? "cursor-not-allowed opacity-45" : ""}`}>
                                    <input type="radio" name="so-gateway" className="accent-primary" disabled={disabled} checked={method === entry.id} onChange={() => { setMethod(entry.id); setError(""); }} data-testid={`radio-seminar-gateway-${entry.id}`} />
                                    <span className="flex-1"><b>{entry.label}</b><span className="block text-xs text-muted-foreground">{entry.note}{entry.installment === 12 ? `，每期約 ${twd(Math.round(expected / 12))}` : ""}</span></span>
                                  </label>
                                );
                              })}
                            </div>
                          </div>
                          {codeAllowed ? (
                            <div data-testid="seminar-code">
                              <label className={label} htmlFor="so-code">優惠碼（選填）</label>
                              <div className="flex gap-2">
                                <input id="so-code" className={`${field} uppercase`} autoComplete="off" value={codeInput} disabled={busy}
                                  onChange={(e) => { setCodeInput(e.target.value); setApplied(null); setCodeError(""); setError(""); }}
                                  onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void applyCode(); } }}
                                  aria-invalid={!!codeError} aria-describedby="so-code-status" data-testid="input-seminar-code" />
                                {activeCode ? (
                                  <button type="button" onClick={clearCode} disabled={busy} className="shrink-0 rounded-xl border border-border px-4 text-sm font-bold" data-testid="button-seminar-code-clear">移除</button>
                                ) : (
                                  <button type="button" onClick={() => void applyCode()} disabled={busy || codeBusy || !codeInput.trim()} className="shrink-0 rounded-xl border border-primary px-4 text-sm font-bold text-primary disabled:opacity-50" data-testid="button-seminar-code-apply">{codeBusy ? "確認中…" : "套用"}</button>
                                )}
                              </div>
                              <p id="so-code-status" role="status" className={`mt-1 text-xs ${codeError ? "text-destructive" : "text-primary"}`} data-testid="text-seminar-code-status">
                                {codeError || (activeCode ? `已套用 ${activeCode.code}，折抵 ${twd(activeCode.discountAmount)}` : "")}
                              </p>
                            </div>
          ) : (card === "bundle" || card === "starter" || card === "middle") && (
                            <p className="rounded-xl bg-muted/60 p-3 text-xs text-muted-foreground" data-testid="text-seminar-code-bundle">此方案已是最優惠價格，不適用優惠碼。</p>
                          )}
                          <details className="rounded-xl border border-border p-3 text-sm"><summary className="cursor-pointer font-bold">購課合約（{CONTRACT_VERSION}）</summary><div className="mt-3 max-h-64 overflow-auto"><PurchaseAgreementContent /></div></details>
                          {needsMode && (catalogue.policy ? (
                            <label className="flex items-start gap-2.5 rounded-xl border border-sky-200 bg-sky-50 p-3" data-testid="label-seminar-attendance">
                              <input type="checkbox" className="mt-1 h-4 w-4 shrink-0 accent-primary" checked={consent} onChange={(e) => { setConsent(e.target.checked); setError(""); }} data-testid="checkbox-seminar-attendance" />
                              <span className="text-xs leading-relaxed text-sky-950"><b>AI 超級員工參加條款：</b>{catalogue.policy.text}</span>
                            </label>
                          ) : <p role="alert" className="rounded-xl bg-destructive/10 p-3 text-sm">參加條款載入失敗，暫時無法付款。<button type="button" className="underline" onClick={() => setReload((n) => n + 1)}>重新載入</button></p>)}
                          <label className="flex items-start gap-2.5 text-sm">
                            <input type="checkbox" className="mt-1 h-4 w-4 shrink-0 accent-primary" checked={agreed} onChange={(e) => { setAgreed(e.target.checked); setError(""); }} data-testid="checkbox-seminar-agree" />
                            <span>我已閱讀並同意購課合約、<a href="/terms" target="_blank" rel="noreferrer" className="text-primary underline">服務條款</a>與<a href="/privacy" target="_blank" rel="noreferrer" className="text-primary underline">隱私政策</a></span>
                          </label>
                          {error && <p role="alert" className="rounded-xl bg-destructive/10 p-3 text-sm font-medium text-destructive" data-testid="text-seminar-error">{error}</p>}
                          <button type="submit" disabled={busy} className={cta} data-testid="button-seminar-pay">
                            {busy ? "建立付款中…" : expected > 0 ? `前往付款 ${twd(expected)}` : "前往付款"}
                          </button>
                          <p className="text-xs leading-relaxed text-muted-foreground">金額以伺服器確認為準；若與頁面不同，不會前往付款。付款完成後即開通課程{card === "starter" || card === "middle" ? "，選課券會發到你的帳號" : ""}。</p>
                        </section>
                      </form>
                    )}
                    {error && (checking || (!user && step === "login")) && <p role="alert" className="rounded-xl bg-destructive/10 p-3 text-sm font-medium text-destructive" data-testid="text-seminar-error">{error}</p>}
                  </div>

                  <div className="md:col-span-2 min-w-0 order-first md:order-none">
                    <div className="rounded-2xl border border-border bg-card p-5 sm:p-6 sticky top-6" data-testid="seminar-summary">
                      <div className="text-xs text-muted-foreground mb-1">訂單摘要</div>
                      <h2 className="text-lg font-black mb-3">{chosen.name}{needsMode && pkg ? `・${MODE_LABEL[pkg.deliveryMode]}` : ""}</h2>
                      <div className="space-y-1.5 pb-4 border-b border-border text-sm">
                        {chosen.publicPrice > seminarPrice && (
                          <div className="flex items-baseline justify-between"><span className="text-muted-foreground">{card === "bundle" ? "分開買" : "原價"}</span><span className="line-through text-muted-foreground">{twd(chosen.publicPrice)}</span></div>
                        )}
                        <div className="flex items-baseline justify-between"><span>說明會價</span><span className="font-bold">{twd(seminarPrice)}</span></div>
                        {activeCode && (
                          <div className="flex items-baseline justify-between text-primary" data-testid="text-seminar-code-discount"><span>優惠碼 {activeCode.code}</span><span className="font-bold">−{twd(activeCode.discountAmount)}</span></div>
                        )}
                        {card === "staff" && alumni && seminarPrice < offer.staffPriceTwd && <p className="text-xs text-primary">已套用你的學員價。</p>}
                        {card === "starter" && (
                          <div className="flex items-baseline justify-between text-muted-foreground" data-testid="text-seminar-starter-voucher"><span>含{MODE_LABEL[starterMode]}選課券一張</span><span>已含</span></div>
                        )}
                        {card === "middle" && (
                          <div className="space-y-1.5 text-muted-foreground" data-testid="text-seminar-middle-included">
                            <div className="flex items-baseline justify-between"><span>含{MODE_LABEL[middleMode]}選課券一張</span><span>已含</span></div>
                            <div className="flex items-baseline justify-between"><span>小學班（含{MODE_LABEL[starterMode]}選課券一張）</span><span>免費</span></div>
                          </div>
                        )}
                        {card === "bundle" && (
                          <div className="flex items-baseline justify-between text-muted-foreground"><span>{offer.coaching.days} 天內 {offer.coaching.meetings} 次陪跑會議</span><span>已含</span></div>
                        )}
                        {(card === "starter" || card === "middle") && offer.starter && (
                          <p className="text-xs text-muted-foreground">小學班在學員後台的課名是「{offer.starter.title}」。</p>
                        )}
                        {card === "bundle" && offer.gifts.map((gift) => (
                          <div key={gift.slug} className="flex items-baseline justify-between text-muted-foreground"><span>{giftLabel(gift)}</span><span>已含</span></div>
                        ))}
                      </div>
                      <div className="flex items-baseline justify-between pt-4">
                        <span className="text-sm font-medium">應付金額</span>
                        <span className="text-2xl font-black text-primary" data-testid="text-seminar-total">{twd(expected)}</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </>
        )}
      </div>
      <Footer />
    </div>
  );
}
