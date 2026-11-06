import { useEffect, useMemo, useRef, useState } from "react";
import { staffPixel } from "../lib/staffPixel";
import { funnelState } from "../lib/funnelTracking";
import { useCohorts, isBookable, twd, dispatchCohortPayment, type Cohort, type CohortPayment, type Gateway } from "../lib/cohorts";
import { RegisterHeader } from "./PhysicalClassesStory";
import { PurchaseAgreementContent, CONTRACT_VERSION } from "./PurchaseAgreement";
import CourseChoiceSelector, { type CourseChoice } from "./CourseChoiceSelector";
import { PhysicalClassesBanner } from "./PhysicalClassesBanner";
import StaffValueSummary from "./StaffValueSummary";
import "./physical-classes.css";

// AI 超級主理人 package: online course access + exactly one class (physical or live).
// Buyer either picks a date now or pays first and redeems a date later in the portal
// at no extra charge. Prices come from the package, never from cohort prices.

const SLUG = "ai-staff-gorkbot";
type Mode = "physical" | "live";
type Pkg = { planCode: string; title: string; deliveryMode: Mode; newStudentPriceTwd: number; alumniPriceTwd: number; isActive: boolean };
type User = { name: string; email: string };
type LiveOffer = { planCode: string; priceTwd: number; months: number; isActive: boolean };
type BundleOffer = { code: string; deliveryMode: Mode; priceTwd: number; title: string; standaloneTotalTwd?: number; savingsTwd?: number };
type Policy = { version: string; text: string };
type EntOffer = { title: string; priceTwd: number; planCode: string; checkoutUrl: string };
type Quote = { key: string; code: string; finalPrice: number; discountAmount: number; message?: string };

const COUNTRY_CODES = [
  { code: "+886", label: "台灣 +886" }, { code: "+852", label: "香港 +852" }, { code: "+853", label: "澳門 +853" },
  { code: "+60", label: "馬來西亞 +60" }, { code: "+65", label: "新加坡 +65" }, { code: "+86", label: "中國 +86" },
  { code: "+81", label: "日本 +81" }, { code: "+1", label: "美國／加拿大 +1" }, { code: "+61", label: "澳洲 +61" },
  { code: "+44", label: "英國 +44" },
];
type Region = "tw" | "intl";
const GATEWAYS: { region: Region; id: string; gateway: Gateway; paymentMethod?: string; installment?: number; label: string; note: string; min?: number }[] = [
  { region: "intl", id: "stripe", gateway: "stripe", label: "Stripe 信用卡", note: "一次付清" },
  { region: "intl", id: "airwallex", gateway: "airwallex", label: "Airwallex 信用卡", note: "一次付清" },
  { region: "tw", id: "newebpay-credit", gateway: "newebpay", paymentMethod: "credit", label: "藍新金流・信用卡", note: "一次付清" },
  { region: "tw", id: "newebpay-atm", gateway: "newebpay", paymentMethod: "atm", label: "藍新金流・ATM 轉帳", note: "取得虛擬帳號後轉帳" },
  { region: "tw", id: "ecpay-3", gateway: "ecpay", installment: 3, label: "綠界信用卡分 3 期", note: "最低 TWD 5,000", min: 5000 },
  { region: "tw", id: "ecpay-6", gateway: "ecpay", installment: 6, label: "綠界信用卡分 6 期", note: "最低 TWD 5,000", min: 5000 },
  { region: "tw", id: "pay4u-3", gateway: "pay4u", installment: 3, label: "Pay4U 無卡分期 3 期", note: "免信用卡，審核後分期" },
];
const MODE_LABEL: Record<Mode, string> = { physical: "實體課", live: "直播課" };
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const full = (s: string) => new Date(s).toLocaleString("zh-TW", { timeZone: "Asia/Taipei", hour12: false, year: "numeric", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" });
async function readJson(r: Response) { try { return await r.json(); } catch { return {}; } }

export default function StaffPackageRegister() {
  const [pkgs, setPkgs] = useState<Pkg[] | null>(null);
  const [isAlumni, setIsAlumni] = useState(false);
  const [pkgErr, setPkgErr] = useState("");
  const [pkgRev, setPkgRev] = useState(0);
  const [user, setUser] = useState<User | null>(null);
  const [checking, setChecking] = useState(true);
  const [mode, setMode] = useState<Mode | "">("");
  const [timing, setTiming] = useState<"now" | "later" | "">(() => new URLSearchParams(window.location.search).get("cohortId") ? "now" : "later");
  const cohorts = useCohorts(SLUG, "", "staff-package");
  const [step, setStep] = useState<"email" | "login" | "new">("email");
  const [email, setEmail] = useState(""); const [password, setPassword] = useState(""); const [name, setName] = useState("");
  const [country, setCountry] = useState(""); const [localPhone, setLocalPhone] = useState("");
  const [method, setMethod] = useState(""); const [region, setRegion] = useState<Region>("intl"); const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false); const [error, setError] = useState("");
  const offerOnly = useMemo(() => new URLSearchParams(window.location.search).get("offer") === "monthly-live", []);
  const [liveOffer, setLiveOffer] = useState<LiveOffer | null>(null);
  const [bundleOffers, setBundleOffers] = useState<BundleOffer[]>([]);
  const [choice, setChoice] = useState<CourseChoice | "">("");
  const [policy, setPolicy] = useState<Policy | null>(null);
  const [entOffer, setEntOffer] = useState<EntOffer | null>(null);
  const [consent, setConsent] = useState(false);
  useEffect(() => { setConsent(false); }, [policy?.version]);
  const [couponInput, setCouponInput] = useState("");
  const [quote, setQuote] = useState<Quote | null>(null);
  const [couponMsg, setCouponMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [quoting, setQuoting] = useState(false);
  const [allowAlumniCouponStack, setAllowAlumniCouponStack] = useState(false);
  const [requote, setRequote] = useState<{ key: string; amountTwd: number; pay: CohortPayment } | null>(null);

  useEffect(() => {
    document.title = "AI 超級主理人報名｜實體課・直播課 — AI大學|AI University";
    fetch("/api/auth/me", { credentials: "include" }).then(async r => {
      if (r.ok) setUser(await r.json());
      else if (r.status !== 401) throw new Error("無法確認登入狀態，請重新整理");
    }).catch(e => setError(e.message)).finally(() => setChecking(false));
  }, []);

  // Package list + alumni flag depend on the session; refetch on login change.
  useEffect(() => {
    const ctrl = new AbortController();
    setPkgs(null); setPkgErr(""); setBundleOffers([]); setPolicy(null); setEntOffer(null);
    fetch("/api/staff-packages", { credentials: "include", signal: ctrl.signal }).then(async r => {
      const d = await readJson(r);
      if (!r.ok || !Array.isArray(d.packages)) throw new Error(d.message || "無法載入方案價格");
      setPkgs((d.packages as Pkg[]).filter(p => p.isActive)); setIsAlumni(d.isAlumni === true);
      setAllowAlumniCouponStack(d.discounts?.allowAlumniCouponStack === true);
      setBundleOffers(Array.isArray(d.bundleOffers) ? d.bundleOffers : []);
      const ap = d.attendancePolicy;
      setPolicy(ap && typeof ap.version === "string" && ap.version && typeof ap.text === "string" && ap.text.trim() ? { version: ap.version, text: ap.text } : null);
      const en = d.entrepreneurOffer;
      setEntOffer(en && typeof en.planCode === "string" && en.planCode && typeof en.title === "string" && Number.isSafeInteger(en.priceTwd) && en.priceTwd > 0 ? en : null);
      const o = d.monthlyLiveOffer;
      setLiveOffer(o && typeof o.planCode === "string" && Number.isSafeInteger(o.priceTwd) && o.priceTwd > 0 && o.isActive === true ? { planCode: o.planCode, priceTwd: o.priceTwd, months: Number(o.months) || 12, isActive: true } : null);
    }).catch(e => { if (!ctrl.signal.aborted) setPkgErr(e.message || "無法載入方案價格"); });
    return () => ctrl.abort();
  }, [user?.email, pkgRev]);

  const pkg = pkgs?.find(p => p.deliveryMode === mode);
  const isBundle = !offerOnly && choice === "bundle";
  const isEnt = !offerOnly && choice === "entrepreneur";
  // Bundle stays chosen across mode changes; if unavailable for this mode we block, never fall back to single staff.
  const selectedBundle = isBundle && liveOffer && pkg ? bundleOffers.find(o => o.deliveryMode === mode) : undefined;
  const bundleBlocked = isBundle && !!mode && !selectedBundle;
  const anyBundle = liveOffer ? (bundleOffers.find(o => o.deliveryMode === mode) ?? bundleOffers[0]) : undefined;
  const staffRef = pkg ?? pkgs?.find(p => p.deliveryMode === "physical") ?? pkgs?.[0];
  const physicalSeats = useMemo(() => cohorts.cohorts.filter(c => (c.deliveryMode ?? "physical") === "physical" && isBookable(c)).sort((a, b) => Date.parse(a.sessions[0]?.startsAt ?? "") - Date.parse(b.sessions[0]?.startsAt ?? "")), [cohorts.cohorts]);
  const alumni = !!user && isAlumni;
  const pkgPrice = selectedBundle ? selectedBundle.priceTwd : pkg ? (alumni ? pkg.alumniPriceTwd : pkg.newStudentPriceTwd) : 0;
  // 優惠碼只折抵主套餐；套裝附送的年度直播不另收費。
  const offerCode = isEnt ? entOffer?.planCode : offerOnly ? liveOffer?.planCode : selectedBundle ? selectedBundle.code : (choice === "staff" ? pkg?.planCode : undefined);
  const couponCode = couponInput.trim().toUpperCase();
  const quoteKey = JSON.stringify([offerCode, user?.email ?? null, couponCode, mode, choice, timing]);
  const appliedQuote = quote && quote.key === quoteKey ? quote : null;
  const couponPending = !!couponCode && !appliedQuote;
  const liveOn = !!liveOffer && (offerOnly || choice === "staff" || !!selectedBundle);
  const needConsent = !offerOnly && !isEnt;
  const consentOk = !needConsent || (!!policy && consent);
  const mainPrice = isEnt ? (entOffer?.priceTwd ?? 0) : offerOnly ? (liveOffer?.priceTwd ?? 0) : pkgPrice;
  const discountedMain = appliedQuote ? appliedQuote.finalPrice : mainPrice;
  const expected = discountedMain;
  useEffect(() => {
    if (!offerOnly) staffPixel("InitiateCheckout");
  }, [offerOnly]);
  const matching = useMemo(() => cohorts.cohorts.filter(c => c.status === "open" && (c.deliveryMode ?? "physical") === mode), [cohorts.cohorts, mode]);
  const chosen: Cohort | undefined = timing === "now" ? matching.find(c => String(c.id) === cohorts.selectedId) : undefined;
  const phone = country && localPhone.trim() ? `${country} ${localPhone.trim().replace(/^0+/, "")}` : "";
  const gw = GATEWAYS.find(g => g.id === method);

  const key = JSON.stringify([appliedQuote?.code ?? null, offerOnly, liveOn, selectedBundle?.code, pkg?.planCode, chosen?.id, timing, expected, user?.email, email, name, phone, method, agreed, choice, needConsent ? policy?.version : null, needConsent ? consent : null]);
  const keyRef = useRef(key); keyRef.current = key;
  const activeRequote = requote?.key === key ? requote : null;

  // 切換方案／上課形式／登入／優惠碼時，舊試算自動失效（quoteKey 不同），並清除提示。
  useEffect(() => { setCouponMsg(null); setQuote(q => (q && q.key !== quoteKey ? null : q)); }, [quoteKey]);

  async function applyCoupon(): Promise<Quote | null> {
    setCouponMsg(null);
    if (!couponCode) { setCouponMsg({ ok: false, text: "請輸入優惠碼" }); return null; }
    if (!offerCode) { setCouponMsg({ ok: false, text: "請先選擇方案與上課方式，再套用優惠碼" }); return null; }
    const k = quoteKey;
    setQuoting(true);
    try {
      const r = await fetch(`/api/commerce-pricing/discount?offerCode=${encodeURIComponent(offerCode)}&code=${encodeURIComponent(couponCode)}`, { credentials: "include" });
      const d = await readJson(r);
      if (!r.ok) throw new Error(d.message || "無法驗證優惠碼，請稍後再試");
      if (d.valid !== true) { setQuote(null); setCouponMsg({ ok: false, text: d.message || "此優惠碼不適用於所選方案" }); return null; }
      if (!Number.isSafeInteger(d.finalPrice) || d.finalPrice <= 0) throw new Error("伺服器未提供有效優惠後金額");
      const q: Quote = { key: k, code: typeof d.code === "string" && d.code ? d.code : couponCode, finalPrice: d.finalPrice, discountAmount: Number.isSafeInteger(d.discountAmount) ? d.discountAmount : 0, message: d.message };
      setQuote(q);
      setCouponMsg({ ok: true, text: d.message || `已套用優惠碼 ${q.code}，主方案折抵 ${twd(q.discountAmount)}` });
      return q;
    } catch (e) {
      setQuote(null); setCouponMsg({ ok: false, text: e instanceof Error ? e.message : "無法驗證優惠碼" }); return null;
    } finally { setQuoting(false); }
  }
  function clearCoupon() { setCouponInput(""); setQuote(null); setCouponMsg(null); }

  function pickRegion(r: Region) { if (r === region) return; setRegion(r); setMethod(""); setRequote(null); setError(""); }
  function pickChoice(c: CourseChoice) { setChoice(c); setError(""); }
  function pickMode(m: Mode) { setMode(m); cohorts.setSelectedId(""); setError(""); }

  async function login(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setError("");
    try {
      const r = await fetch("/api/auth/login", { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: email.trim(), password }) });
      const d = await readJson(r);
      if (!r.ok) throw new Error(d.message || "Email 或密碼不正確");
      setUser(d); setPassword("");
    } catch (e) { setError(e instanceof Error ? e.message : "登入失敗"); } finally { setBusy(false); }
  }
  async function logout() {
    setError("");
    try {
      const r = await fetch("/api/auth/logout", { method: "POST", credentials: "include" });
      if (!r.ok) throw new Error();
    } catch { setError("登出失敗，仍以目前帳號登入。請重試，避免以錯誤帳號付款。"); return; }
    setUser(null); setStep("email"); setPassword("");
  }

  function validate(): string | null {
    if (offerOnly) {
      if (!liveOffer) return "每月直播年度方案目前未開放";
      if (!user) return "請先登入既有學員帳號";
      if (!isAlumni) return "每月直播年度方案僅限已購課學員單獨購買";
      if (!country) return "請選擇手機國碼";
      if (!/^[0-9 \-]{6,15}$/.test(localPhone.trim())) return "請填寫有效手機號碼";
      if (!gw) return "請選擇付款方式";
      if (gw.min && expected < gw.min) return `${gw.label}最低金額為 ${twd(gw.min)}，請選擇其他付款方式`;
      if (!agreed) return "請閱讀並同意購課合約";
      return null;
    }
    if (!isEnt && choice !== "staff" && choice !== "bundle") return "請選擇課程方案";
    if (isEnt && !entOffer) return "AI創業家方案目前未開放";
    if (!isEnt && !pkg) return "請選擇上課方式（實體課或直播課）";
    if (!isEnt && !liveOffer) return "套裝贈送的年度直播目前未開放，請稍後重試或聯絡客服";
    if (isBundle && !selectedBundle) return "此上課方式的合購方案目前無法購買，請改選其他上課方式或重新整理價格";
    if (!Number.isSafeInteger(expected) || expected <= 0) return "此方案價格尚未設定，暫時無法報名";
    if (!isEnt && !timing) return "請選擇現在選日期，或付款後再選日期";
    if (!isEnt && timing === "now" && (!chosen || !isBookable(chosen))) return "請選擇一個開放報名的梯次，或改為付款後再選日期";
    if (!user) {
      if (step !== "new") return "請先登入既有帳號，或以新帳號報名";
      if (!name.trim()) return "請填寫姓名";
      if (!EMAIL_RE.test(email.trim())) return "請填寫有效 Email";
      if (password.length < 6) return "密碼至少 6 個字元";
    }
    if (!country) return "請選擇手機國碼";
    if (!/^[0-9 \-]{6,15}$/.test(localPhone.trim())) return "請填寫有效手機號碼";
    if (!gw) return "請選擇付款方式";
    if (gw.min && expected < gw.min) return `${gw.label}最低金額為 ${twd(gw.min)}，請選擇其他付款方式`;
    if (!agreed) return "請閱讀並同意購課合約";
    if (needConsent && !policy) return "上課出席政策載入失敗，請重新整理後再付款";
    if (needConsent && !consent) return "請勾選同意上課出席政策";
    return null;
  }

  async function pay(e: React.FormEvent) {
    e.preventDefault(); if (busy) return; setError(""); setRequote(null);
    if (offerOnly) { setError("每月直播為學員贈品，不再單獨販售。"); return; }
    const v = validate(); if (v) { setError(v); return; }
    if (couponPending) {
      // 已輸入優惠碼但尚未套用：先自動試算，金額變動後請使用者再次確認，絕不默默以原價收款。
      const q = await applyCoupon();
      setError(q ? "已自動套用優惠碼，請確認新的應付金額後再按付款。" : "優惠碼無法套用，未建立付款。請修正或清除優惠碼後再付款。");
      return;
    }
    setBusy(true);
    const sentKey = key;
    try {
      const res = await fetch("/api/course-bundles/checkout", {
        method: "POST", credentials: "include", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bundleOfferCode: isEnt ? undefined : selectedBundle?.code,
          items: isEnt ? [{ planCode: entOffer!.planCode }] : offerOnly ? [{ planCode: liveOffer!.planCode }]
            : [{ planCode: pkg!.planCode, cohortId: chosen ? chosen.id : undefined }, ...(liveOn ? [{ planCode: liveOffer!.planCode }] : [])],
          gateway: gw!.gateway, installment: gw!.installment, paymentMethod: gw!.paymentMethod,
          name: user ? user.name : name.trim(), email: user ? user.email : email.trim(),
          password: user ? undefined : password, phone, contractVersion: CONTRACT_VERSION,
          partnerCode: appliedQuote?.code || undefined,
          referralCode: localStorage.getItem("referral_code") || undefined, source: isEnt ? "entrepreneur_shared_checkout" : "staff_package_checkout",
          ...(needConsent ? { attendanceConsent: true, attendancePolicyVersion: policy!.version } : {}),
          attribution: funnelState.attribution(),
          sellcaseRef: funnelState.sellcaseRef(),
        }),
      });
      const data = await readJson(res);
      if (!res.ok) throw new Error(data.message || "建立付款失敗，未完成任何扣款");
      if (keyRef.current !== sentKey) throw new Error("結帳內容已變更，請重新確認後付款");
      if (!Number.isSafeInteger(data.amountTwd) || data.amountTwd <= 0) throw new Error("伺服器未提供有效應付金額，未前往付款");
      funnelState.remember("order_id", `bundle:${data.bundleId ?? data.registrationId}`);
      if (!offerOnly) staffPixel("AddPaymentInfo", { value: data.amountTwd, currency: "TWD", plan_code: offerCode, payment_method: gw!.gateway }, `bundle:${data.bundleId ?? data.registrationId}`);
      const id = data.bundleId ?? data.registrationId;
      if (id != null && data.statusToken) { try { sessionStorage.setItem(`bundle-status:${id}`, data.statusToken); } catch { /* token also in session */ } }
      const p: CohortPayment = { ...(data.checkout?.type ? data.checkout : data), registrationId: undefined, statusToken: undefined };
      if (data.amountTwd !== expected) { setRequote({ key: sentKey, amountTwd: data.amountTwd, pay: p }); setBusy(false); return; }
      dispatchCohortPayment(p);
    } catch (err) { setError(err instanceof Error ? err.message : "付款失敗"); setBusy(false); }
  }

  const field = "w-full min-w-0 rounded-xl border border-[hsl(240_20%_12%/0.2)] bg-[hsl(36_50%_99%)] px-4 py-3 text-base outline-none transition focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/50 disabled:opacity-60";
  if (offerOnly) return <main className="min-h-screen bg-background p-8 text-foreground"><RegisterHeader /><h1 className="mt-8 text-2xl font-bold">每月直播為學員贈品</h1><p className="mt-4">贈送一年，不再單獨販售。請登入學員後台查看課程與有效期限。</p><a className="mt-6 inline-block text-primary underline" href="/student-portal/my-courses">前往我的課程</a></main>;
  const card = "rounded-2xl border bg-[hsl(36_50%_99%)] p-5 md:p-6";

  return <main className="min-h-[100dvh] bg-[hsl(36_40%_96%)] text-[hsl(240_20%_12%)]">
    <div className="mx-auto max-w-6xl px-0 sm:px-5 sm:pt-4"><div className="overflow-hidden sm:rounded-2xl"><PhysicalClassesBanner /></div></div>
    <RegisterHeader />
    <p className="mx-auto max-w-6xl px-5 pt-6 text-lg font-bold text-primary" data-testid="text-staff-course">報名課程：AI 超級主理人｜打造你的第一支 AI 數位軍團</p>
    <ol className="mx-auto mt-3 flex max-w-6xl flex-wrap gap-x-4 gap-y-1 px-5 text-xs font-bold text-[hsl(240_10%_32%)]" aria-label="報名步驟">
      {["選方案", "選上課方式與日期", "填資料並付款"].map((t, i) => <li key={t} className="flex items-center gap-1.5"><span className="grid h-5 w-5 place-items-center rounded-full bg-primary text-[11px] text-primary-foreground">{i + 1}</span>{t}</li>)}
    </ol>
    {choice !== "entrepreneur" && <div className="mx-auto mt-6 max-w-6xl px-4 sm:px-5"><StaffValueSummary /></div>}
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-5 md:py-10">
      <section className="min-w-0 space-y-8 rounded-3xl border border-[hsl(240_20%_12%/0.08)] bg-[hsl(36_50%_99%/0.6)] p-4 sm:p-6 md:p-8" aria-labelledby="staff-h">
        <div className="flex items-baseline gap-3"><span className="font-mono text-xs uppercase tracking-[0.2em] text-primary">Step 1–2</span><h2 id="staff-h" className="text-xl font-black md:text-2xl">選擇方案、上課方式與日期</h2></div>

        {offerOnly ? <MonthlyLiveOnly offer={liveOffer} loading={!pkgs && !pkgErr} err={pkgErr} retry={() => setPkgRev(v => v + 1)} user={user} isAlumni={isAlumni} checking={checking} />
        : <>{pkgs && !pkgErr && <CourseChoiceSelector value={choice} onChange={pickChoice} entrepreneur={entOffer}
            staff={staffRef ? { newPrice: staffRef.newStudentPriceTwd, alumniPrice: staffRef.alumniPriceTwd, alumni } : null}
            bundle={anyBundle ? { priceTwd: anyBundle.priceTwd, standaloneTotalTwd: anyBundle.standaloneTotalTwd, savingsTwd: anyBundle.savingsTwd } : null} />}
          {isEnt && <div className="rounded-2xl border border-primary bg-primary/5 p-5 text-sm" data-testid="entrepreneur-panel">
            {entOffer ? <><p className="font-bold">{entOffer.title}：{twd(entOffer.priceTwd)}</p>
              <p className="mt-1 text-[hsl(240_10%_30%)]">含每月直播課，其他原有贈品不變。直接填寫本頁訂單資料即可購買，不需選擇主理人梯次。</p></>
              : <p role="alert">AI創業家方案目前未開放。</p>}
          </div>}
        {(choice === "staff" || choice === "bundle" || pkgErr || !pkgs) && <div>
          <p className="mb-3 font-mono text-xs uppercase tracking-[0.2em] text-primary">02 上課方式</p>
          {pkgErr ? <div role="alert" className="rounded-2xl border border-destructive/40 bg-destructive/5 p-5"><p className="font-bold">{pkgErr}</p>
            <button type="button" onClick={() => setPkgRev(v => v + 1)} className="mt-3 rounded-xl bg-[hsl(240_20%_12%)] px-4 py-2 text-sm font-bold text-[hsl(36_40%_96%)]" data-testid="button-retry-packages">重新載入</button></div>
            : !pkgs ? <div className="grid gap-3 sm:grid-cols-2" role="status" aria-label="正在載入方案">{[0, 1].map(i => <div key={i} className="h-40 animate-pulse rounded-2xl bg-[hsl(240_20%_12%/0.06)]" />)}</div>
            : !pkgs.length ? <div className="rounded-2xl border border-dashed border-[hsl(240_20%_12%/0.25)] p-8 text-center" data-testid="no-packages">
              <p className="text-xl font-black">目前尚未開放報名</p><p className="mt-2 text-sm text-[hsl(240_10%_35%)]">方案價格公布後即可報名，可先參加免費說明會。</p>
              <a href="/seminar" className="mt-4 inline-block rounded-xl bg-primary px-5 py-2.5 font-bold text-primary-foreground">免費說明會</a></div>
            : <div className="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="上課方式">
              {(["physical", "live"] as const).map(m => {
                const p = pkgs.find(x => x.deliveryMode === m);
                const on = mode === m;
                return <button key={m} type="button" role="radio" aria-checked={on} disabled={!p} onClick={() => pickMode(m)} data-testid={`button-package-${m}`}
                  className={`${card} text-left transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-40 ${on ? "border-primary ring-2 ring-primary/30" : "border-[hsl(240_20%_12%/0.12)] hover:border-primary/50"}`}>
                  <p className="text-xs text-[hsl(240_10%_40%)]">錄播課程 + 一堂{MODE_LABEL[m]}</p>
                  <p className="mt-1 text-2xl font-black">{MODE_LABEL[m]}</p>
                  <p className="mt-2 text-sm text-[hsl(240_10%_35%)]">{m === "physical" ? "到實體教室現場上課，地點依所選梯次。" : "線上同步直播參加，平台依所選梯次。"}</p>
                  {m === "physical" && physicalSeats[0] && <p className="mt-2 text-xs font-bold text-primary" data-testid="text-physical-scarcity">實體名額有限：{physicalSeats[0].name} 剩 {physicalSeats[0].remainingSeats} 位</p>}
                  {isBundle ? (() => { const b = liveOffer ? bundleOffers.find(o => o.deliveryMode === m) : undefined;
                    return b ? <p className="mt-3 text-base font-black">合購 {twd(b.priceTwd)}</p> : <p className="mt-3 text-sm font-bold">此上課方式的合購未開放</p>; })()
                  : p ? <>
                    <p className="mt-3 text-xs text-[hsl(240_10%_40%)]">新學員 <b className={`text-base ${alumni ? "line-through opacity-60" : "text-[hsl(240_20%_12%)]"}`}>{twd(p.newStudentPriceTwd)}</b></p>
                    {alumni && <p className="text-sm font-bold text-primary">已購課學員 {twd(p.alumniPriceTwd)}（適用）</p>}
                  </> : <p className="mt-3 text-sm">尚未開放</p>}
                </button>;
              })}
            </div>}
          {!user && pkgs && pkgs.length > 0 && <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-sm">
            <p className="text-[hsl(240_10%_35%)]">已購課學員登入後，將自動顯示適用價格。</p>
            <a data-testid="link-alumni-login" className="rounded-xl border border-primary px-4 py-2 font-bold text-primary hover:bg-primary/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
              href={`/student-portal/login?returnTo=${encodeURIComponent(window.location.pathname + window.location.search)}`}>學員登入</a>
          </div>}
        </div>}

        {bundleBlocked && <p role="alert" className="rounded-2xl border border-destructive/40 bg-destructive/5 p-4 text-sm font-bold" data-testid="text-bundle-unavailable">此上課方式的合購方案目前無法購買，已停止付款（不會改以單買計價）。請改選其他上課方式，或<button type="button" className="underline" onClick={() => setPkgRev(v => v + 1)}>重新整理價格</button>。</p>}
        {pkg && (choice === "staff" || choice === "bundle") && <div>
          <p className="mb-3 font-mono text-xs uppercase tracking-[0.2em] text-primary">03 上課日期</p>
          <div className="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="選日期時機">
            {([["now", "現在選日期", "從開放的" + MODE_LABEL[pkg.deliveryMode] + "梯次中選一場"], ["later", "付款後再選日期", "先取得線上課程權限，之後到學員後台免費選日期"]] as const).map(([t, title, sub]) =>
              <button key={t} type="button" role="radio" aria-checked={timing === t} data-testid={`button-timing-${t}`} onClick={() => { setTiming(t); setError(""); if (t === "later") cohorts.setSelectedId(""); }}
                className={`rounded-2xl border p-4 text-left transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${timing === t ? "border-primary bg-primary/5" : "border-[hsl(240_20%_12%/0.12)] bg-[hsl(36_50%_99%)]"}`}>
                <p className="font-bold">{title}</p><p className="mt-1 text-xs text-[hsl(240_10%_35%)]">{sub}</p></button>)}
          </div>
          {timing === "now" && <div className="mt-4">
            {cohorts.loading ? <div className="h-24 animate-pulse rounded-2xl bg-[hsl(240_20%_12%/0.06)]" role="status" aria-label="載入梯次" />
              : cohorts.error ? <p role="alert" className="text-sm">{cohorts.error} <button type="button" className="underline" onClick={cohorts.retry}>重試</button></p>
              : !matching.length ? <div className="rounded-2xl border border-dashed border-[hsl(240_20%_12%/0.25)] p-6 text-center text-sm" data-testid="no-matching-cohorts">
                目前沒有開放的{MODE_LABEL[pkg.deliveryMode]}梯次。可改選「付款後再選日期」，新梯次公布後到學員後台免費選。
                <button type="button" onClick={() => setTiming("later")} className="mt-3 block w-full font-bold text-primary underline">改為付款後再選日期</button></div>
              : <ul className="space-y-3">{matching.map(c => {
                const ok = isBookable(c); const on = cohorts.selectedId === String(c.id);
                return <li key={c.id}><button type="button" disabled={!ok} aria-pressed={on} onClick={() => { cohorts.setSelectedId(String(c.id)); setError(""); }} data-testid={`button-cohort-${c.id}`}
                  className={`w-full rounded-2xl border p-4 text-left transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-45 ${on ? "border-primary ring-2 ring-primary/30 bg-[hsl(36_50%_99%)]" : "border-[hsl(240_20%_12%/0.12)] bg-[hsl(36_50%_99%)]"}`}>
                  <span className="flex justify-between gap-3"><b>{c.name}</b><span className="font-mono text-xs">{ok ? `剩 ${c.remainingSeats} 位` : c.remainingSeats <= 0 ? "已額滿" : "已截止"}</span></span>
                  <span className="block text-sm text-[hsl(240_10%_35%)]">{c.deliveryMode === "live" ? "平台：" : "地點："}{c.location}</span>
                  {c.sessions.map((s, i) => <span key={i} className="block text-xs">{full(s.startsAt)} 起</span>)}
                  <span className="block text-xs text-primary">已含於方案，不另收費</span>
                </button></li>;
              })}</ul>}
          </div>}
        </div>}
        {pkg && choice === "staff" && <div className="rounded-2xl border border-primary bg-primary/5 p-4 text-sm" data-testid="gift-monthly-live">
          <b>贈送每月直播更新升級說明會一年</b>
          <p className="mt-1 text-xs text-[hsl(240_10%_35%)]">不另收費，自付款成功起一年內有效，不會自動續約。實際直播內容依每月上架為準。</p>
        </div>}</>}
      </section>
    </div>

    <div className="mx-auto max-w-6xl px-4 pb-16 sm:px-5">
      <div className="mb-4 flex items-baseline gap-3"><span className="font-mono text-xs uppercase tracking-[0.2em] text-primary">Step 3</span><h2 id="buyer-h" className="text-xl font-black md:text-2xl">填寫資料並付款</h2></div>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-8">
        <section aria-labelledby="buyer-h" className="min-w-0 rounded-3xl border border-[hsl(240_20%_12%/0.12)] bg-[hsl(36_50%_99%)] p-5 md:p-7">
          {error && <p role="alert" className="mb-4 rounded-xl bg-destructive/10 p-3 text-sm font-medium text-destructive" data-testid="text-error">{error}</p>}
          {<><div>
            {checking ? <p role="status" className="text-sm">確認登入狀態…</p> : user ? <div className="flex items-center justify-between gap-3 rounded-xl border border-border p-3 text-sm">
              <span>已登入：<b>{user.name}</b><span className="block text-xs text-muted-foreground">{user.email}</span></span>
              <button type="button" onClick={logout} className="shrink-0 underline" data-testid="button-switch-account">切換帳號</button>
            </div> : step === "email" ? <div className="space-y-3">
              <label className="block text-sm font-bold" htmlFor="sp-email">Email</label>
              <input id="sp-email" className={field} type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} data-testid="input-email" />
              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={() => { if (!EMAIL_RE.test(email.trim())) return setError("請填寫有效 Email"); setError(""); setStep("login"); }} className="rounded-xl border-2 border-[hsl(240_20%_12%)] px-3 py-3 text-sm font-bold" data-testid="button-have-account">我已有帳號</button>
                <button type="button" onClick={() => { if (!EMAIL_RE.test(email.trim())) return setError("請填寫有效 Email"); setError(""); setStep("new"); }} className="rounded-xl bg-[hsl(240_20%_12%)] px-3 py-3 text-sm font-bold text-[hsl(36_40%_96%)]" data-testid="button-new-account">第一次報名</button>
              </div>
            </div> : step === "login" ? <form onSubmit={login} className="space-y-3">
              <p className="text-sm">以 <b>{email}</b> 登入</p>
              <label className="block text-sm font-bold" htmlFor="sp-pw">密碼</label>
              <input id="sp-pw" className={field} type="password" autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)} data-testid="input-login-password" />
              <button disabled={busy} className="w-full rounded-xl bg-primary py-3 font-bold text-primary-foreground disabled:opacity-50" data-testid="button-login">{busy ? "登入中…" : "登入"}</button>
              <button type="button" onClick={() => { setStep("email"); setPassword(""); }} className="text-sm underline">更換 Email</button>
            </form> : null}
          </div>

          {(user || (step === "new" && !offerOnly)) && <form onSubmit={pay} className="mt-5 space-y-4" noValidate>
            {!user && <fieldset className="space-y-3">
              <legend className="mb-1 text-sm font-bold">建立帳號（{email}）<button type="button" onClick={() => setStep("email")} className="ml-2 font-normal underline">更換</button></legend>
              <label className="block text-sm" htmlFor="sp-name">姓名</label>
              <input id="sp-name" className={field} autoComplete="name" value={name} onChange={e => setName(e.target.value)} data-testid="input-name" />
              <label className="block text-sm" htmlFor="sp-newpw">設定密碼（至少 6 字元）</label>
              <input id="sp-newpw" className={field} type="password" autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)} data-testid="input-new-password" />
              <p className="text-xs text-muted-foreground">未登入報名一律以新學員價計算；已購課學員請改用「我已有帳號」登入。</p>
            </fieldset>}
            <fieldset>
              <legend className="mb-1 text-sm font-bold">手機（須選國碼）</legend>
              <div className="grid grid-cols-[minmax(0,9rem)_1fr] gap-2">
                <select aria-label="國碼" className={field} value={country} onChange={e => setCountry(e.target.value)} data-testid="select-country">
                  <option value="">選擇國碼</option>{COUNTRY_CODES.map(c => <option key={c.code} value={c.code}>{c.label}</option>)}
                </select>
                <input aria-label="手機號碼" className={field} type="tel" inputMode="tel" autoComplete="tel-national" value={localPhone} onChange={e => setLocalPhone(e.target.value)} data-testid="input-phone" />
              </div>
            </fieldset>
            <fieldset>
              <legend className="mb-2 text-sm font-bold">付款方式</legend>
              <div className="mb-3 grid grid-cols-2 rounded-xl border border-[hsl(240_20%_12%/0.15)] bg-[hsl(36_40%_96%)] p-1" role="group" aria-label="付款地區">
                {([["tw", "台灣地區"], ["intl", "國際付款"]] as const).map(([r, t]) => <button key={r} type="button" aria-pressed={region === r} onClick={() => pickRegion(r)} data-testid={`button-region-${r}`}
                  className={`rounded-lg px-3 py-2 text-sm font-bold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${region === r ? "bg-primary text-primary-foreground" : "text-[hsl(240_10%_30%)] hover:text-[hsl(240_20%_12%)]"}`}>{t}</button>)}
              </div>
              <p className="mb-3 text-xs leading-relaxed text-[hsl(240_10%_30%)]" data-testid="text-region-note">{region === "tw" ? "藍新信用卡／ATM、綠界信用卡分期、Pay4U 無卡分期。" : "Stripe／Airwallex 國際信用卡。在台灣？切換「台灣地區」可使用本地付款與分期。"} 所有方式皆以新台幣計價{(pkg || isEnt) && expected > 0 ? `，實際扣款 ${twd(expected)}` : ""}{region === "intl" ? "；海外發卡行可能另行換匯或收手續費" : ""}。</p>
              <div className="space-y-2">{GATEWAYS.filter(g => g.region === region).map(g => {
                const disabled = !!g.min && !!pkg && expected < g.min;
                return <label key={g.id} className={`flex min-h-[52px] cursor-pointer items-center gap-3 rounded-xl border px-3 py-2.5 text-sm transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary/50 ${method === g.id ? "border-primary bg-primary/5" : "border-border"} ${disabled ? "cursor-not-allowed opacity-45" : ""}`}>
                  <input type="radio" name="sp-gateway" disabled={disabled} checked={method === g.id} onChange={() => setMethod(g.id)} className="accent-[hsl(var(--primary))]" data-testid={`radio-gateway-${g.id}`} />
                  <span className="flex-1"><b>{g.label}</b><span className="block text-xs text-muted-foreground">{g.note}</span></span>
                </label>;
              })}</div>
            </fieldset>
            <div data-testid="section-coupon">
              <label className="mb-1 block text-sm font-bold" htmlFor="sp-coupon">優惠碼（選填）</label>
              <div className="flex gap-2">
                <input id="sp-coupon" className={`${field} font-mono uppercase`} autoComplete="off" value={couponInput} disabled={!!appliedQuote}
                  aria-invalid={couponMsg ? !couponMsg.ok : undefined} aria-describedby="sp-coupon-help"
                  onChange={e => { setCouponInput(e.target.value); setError(""); }}
                  onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); void applyCoupon(); } }} data-testid="input-coupon" />
                {appliedQuote
                  ? <button type="button" onClick={clearCoupon} className="shrink-0 rounded-xl border border-border px-4 text-sm font-bold" data-testid="button-clear-coupon">移除</button>
                  : <button type="button" onClick={() => void applyCoupon()} disabled={quoting || !couponCode} className="shrink-0 rounded-xl border-2 border-[hsl(240_20%_12%)] px-4 text-sm font-bold disabled:opacity-40" data-testid="button-apply-coupon">{quoting ? "驗證中…" : "套用"}</button>}
              </div>
              <p id="sp-coupon-help" role={couponMsg ? (couponMsg.ok ? "status" : "alert") : undefined} className={`mt-1 text-xs ${couponMsg ? (couponMsg.ok ? "text-primary font-bold" : "text-destructive font-bold") : "text-muted-foreground"}`} data-testid="text-coupon-message">
                {couponMsg ? couponMsg.text : `優惠只折抵主方案。${alumni && !allowAlumniCouponStack ? "已購課學員價目前不可再疊加優惠碼。" : ""}`}
              </p>
            </div>
            <details className="rounded-xl border border-border p-3 text-sm"><summary className="cursor-pointer font-bold">購課合約（{CONTRACT_VERSION}）</summary><div className="mt-3 max-h-64 overflow-auto"><PurchaseAgreementContent /></div></details>
            {needConsent && (policy ? <label className="flex items-start gap-2 rounded-xl border border-primary/40 bg-primary/5 p-3 text-sm" data-testid="label-attendance-consent">
              <input type="checkbox" className="mt-1 h-4 w-4 shrink-0 accent-[hsl(var(--primary))]" checked={consent} onChange={e => { setConsent(e.target.checked); setError(""); }} aria-required="true" data-testid="checkbox-attendance-consent" />
              <span>{policy.text}<span className="sr-only">（必填）</span></span></label>
              : <p role="alert" className="rounded-xl bg-destructive/10 p-3 text-sm">上課出席政策載入失敗，暫時無法付款。<button type="button" className="underline" onClick={() => setPkgRev(v => v + 1)}>重新載入</button></p>)}
            <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1 h-4 w-4 shrink-0 accent-[hsl(var(--primary))]" checked={agreed} onChange={e => setAgreed(e.target.checked)} data-testid="checkbox-agree" />我已閱讀並同意購課合約、<a href="/terms" className="underline">服務條款</a>與<a href="/privacy" className="underline">隱私政策</a></label>
            {activeRequote && <div role="alert" className="space-y-3 rounded-xl border border-primary bg-primary/5 p-4 text-sm" data-testid="staff-requote">
              <p>伺服器確認的應付金額為 <b>{twd(activeRequote.amountTwd)}</b>，與頁面顯示的 {twd(expected)} 不同。尚未付款。</p>
              <div className="flex flex-wrap gap-2">
                <button type="button" className="rounded-lg bg-primary px-4 py-2 font-bold text-primary-foreground disabled:opacity-50" data-testid="button-confirm-requote" disabled={!consentOk} onClick={() => { const v = validate(); if (v) return setError(v); if (keyRef.current !== activeRequote.key) return setError("結帳內容已變更，請重新確認後付款"); dispatchCohortPayment(activeRequote.pay); }}>以 {twd(activeRequote.amountTwd)} 繼續付款</button>
                <button type="button" className="rounded-lg border border-border px-4 py-2" onClick={() => { setRequote(null); setPkgRev(v => v + 1); }}>重新整理價格</button>
              </div>
            </div>}
            <button disabled={busy || quoting || !consentOk || (isEnt ? !entOffer : offerOnly ? !liveOffer || !alumni : !pkg || bundleBlocked || (choice !== "staff" && choice !== "bundle"))} className="w-full rounded-2xl bg-primary py-4 text-lg font-black text-primary-foreground transition motion-safe:hover:translate-y-[-1px] focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[hsl(240_20%_12%)] disabled:opacity-50" data-testid="button-pay">
              {busy ? "建立付款中…" : couponPending ? (quoting ? "驗證優惠碼中…" : "套用優惠碼並確認金額") : (offerOnly ? liveOffer && alumni : pkg) ? `前往付款 ${twd(expected)}` : "請先選擇方案"}
            </button>
            <p className="text-xs leading-relaxed text-muted-foreground">金額以伺服器確認為準，若與頁面不同會先請你確認。選擇「付款後再選日期」時，付款完成後到學員後台「我的報名梯次」選日期，不會再次收費。</p>
          </form>}</>}
        </section>
        <aside aria-labelledby="pay-h" className="order-first lg:order-none lg:sticky lg:top-6 lg:self-start">
          <div className="rounded-3xl border border-[hsl(240_20%_12%/0.12)] bg-[hsl(36_50%_99%)] p-5 shadow-[0_20px_50px_-30px_hsl(258_60%_30%/0.45)] md:p-6">
            <h2 id="pay-h" className="text-xl font-black">訂單摘要</h2>
            <p className="mt-1 text-xs text-[hsl(240_10%_32%)]">付款金額以所選方案的伺服器價格為準。</p>
          {offerOnly ? (liveOffer ? <div className="mt-4 rounded-2xl bg-[hsl(240_20%_12%)] p-4 text-[hsl(36_40%_96%)]" data-testid="staff-summary">
              <p className="font-bold">AI 超級主理人・每月直播課年度方案</p>
              <p className="mt-1 text-sm opacity-80">{liveOffer.months} 個月，不自動續約；已有權限者從最晚到期日延長</p>
              {appliedQuote && <p className="mt-2 flex justify-between text-sm" data-testid="text-coupon-line"><span>優惠碼 {appliedQuote.code}</span><span>− {twd(mainPrice - appliedQuote.finalPrice)}</span></p>}
              <div className="mt-3 flex items-baseline justify-between border-t border-white/15 pt-3"><span className="text-sm">一次付清</span><span className="text-2xl font-black" data-testid="text-expected-amount">{twd(expected)}</span></div>
            </div> : <p className="mt-4 rounded-xl bg-[hsl(240_20%_12%/0.04)] p-4 text-sm">每月直播年度方案目前未開放。</p>)
          : isEnt ? <div className="mt-4 rounded-2xl bg-[hsl(240_20%_12%)] p-4 text-white"><p className="font-bold">AI創業家完整版</p><p className="mt-2 text-sm">含每月直播一年，其他原有贈品不變</p>{appliedQuote && <p className="mt-2 text-sm">優惠碼 {appliedQuote.code}：− {twd(mainPrice - expected)}</p>}<p className="mt-3 text-2xl font-black" data-testid="text-expected-amount">{twd(expected)}</p></div>
          : !choice ? <p className="mt-4 rounded-xl bg-[hsl(240_20%_12%/0.04)] p-4 text-sm">請先選擇課程方案。</p>
          : !pkg ? <p className="mt-4 rounded-xl bg-[hsl(240_20%_12%/0.04)] p-4 text-sm">請先選擇實體課或直播課。</p>
          : bundleBlocked ? <p className="mt-4 rounded-xl bg-destructive/10 p-4 text-sm">此上課方式的合購方案無法購買，請改選。</p>
            : <div className="mt-4 rounded-2xl bg-[hsl(240_20%_12%)] p-4 text-[hsl(36_40%_96%)]" data-testid="staff-summary">
              <p className="font-bold">{selectedBundle?.title || pkg.title || `AI 超級主理人・${MODE_LABEL[pkg.deliveryMode]}方案`}</p>
              <p className="mt-1 text-sm opacity-80">錄播課程一年 + 一堂{MODE_LABEL[pkg.deliveryMode]}</p>
              <p className="mt-1 text-sm opacity-80">{timing === "later" ? "日期：付款後於學員後台選擇（不另收費）" : chosen ? `日期：${chosen.name}` : "日期：尚未選擇"}</p>
              <p className="mt-1 flex justify-between text-sm opacity-80"><span>{selectedBundle ? "合購價" : alumni ? "學員價" : "新學員價"}</span><span>{twd(pkgPrice)}</span></p>
              {appliedQuote && <p className="flex justify-between text-sm" data-testid="text-coupon-line"><span>優惠碼 {appliedQuote.code}</span><span>− {twd(mainPrice - appliedQuote.finalPrice)}</span></p>}
              {liveOn && <p className="flex justify-between text-sm opacity-80" data-testid="text-addon-line"><span>每月直播年度方案</span><span>贈送一年</span></p>}
              <div className="mt-3 flex items-baseline justify-between border-t border-white/15 pt-3">
                <span className="text-sm">合計</span>
                <span className="text-2xl font-black" data-testid="text-expected-amount">{twd(expected)}</span>
              </div>
            </div>}
          </div>
        </aside>
      </div>
    </div>
  </main>;
}

function MonthlyLiveOnly({ offer, loading, err, retry, user, isAlumni, checking }: { offer: LiveOffer | null; loading: boolean; err: string; retry: () => void; user: User | null; isAlumni: boolean; checking: boolean }) {
  if (err) return <div role="alert" className="rounded-2xl border border-destructive/40 bg-destructive/5 p-5"><p className="font-bold">{err}</p>
    <button type="button" onClick={retry} className="mt-3 rounded-xl bg-[hsl(240_20%_12%)] px-4 py-2 text-sm font-bold text-[hsl(36_40%_96%)]">重新載入</button></div>;
  if (loading || checking) return <div className="h-48 animate-pulse rounded-2xl bg-[hsl(240_20%_12%/0.06)]" role="status" aria-label="正在載入方案" />;
  return <div className="space-y-4" data-testid="monthly-live-offer">
    <p className="font-mono text-xs uppercase tracking-[0.2em] text-primary">學員加購</p>
    <h2 className="text-3xl font-black leading-tight">每月直播課年度方案</h2>
    {offer ? <div className="rounded-2xl border border-[hsl(240_20%_12%/0.12)] bg-[hsl(36_50%_99%)] p-5 text-sm leading-relaxed">
      <p className="text-2xl font-black">{twd(offer.priceTwd)} <span className="text-sm font-bold text-[hsl(240_10%_35%)]">一次付清 {offer.months} 個月（每月 {twd(Math.round(offer.priceTwd / offer.months))}）</span></p>
      <ul className="mt-3 list-disc space-y-1 pl-5 text-[hsl(240_10%_30%)]">
        <li>首次購買自付款成功起 {offer.months} 個月內可觀看每月直播課內容，實際內容依每月上架為準</li>
        <li>不會自動續約；若已有每月直播權限，會從目前最晚到期日往後延長，不損失剩餘天數</li>
        <li>不含錄播課程與實體／直播課座位，僅限已購課學員單獨購買</li>
      </ul>
    </div> : <p className="rounded-2xl border border-dashed border-[hsl(240_20%_12%/0.25)] p-6 text-center" data-testid="no-monthly-live">每月直播年度方案目前未開放。</p>}
    {!user ? <p className="rounded-xl bg-primary/5 p-4 text-sm" data-testid="text-need-login">請在右側以既有學員帳號登入後購買。</p>
      : !isAlumni ? <p role="alert" className="rounded-xl bg-destructive/10 p-4 text-sm" data-testid="text-not-alumni">此帳號尚未持有 AI大學課程，無法單獨購買。可改為<a className="font-bold underline" href="/physical-classes/register?courseSlug=ai-staff-gorkbot">報名 AI 超級主理人方案並勾選加購</a>。</p> : null}
  </div>;
}
