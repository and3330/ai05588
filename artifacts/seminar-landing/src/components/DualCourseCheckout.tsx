import { withAiReferral } from "../lib/aiReferral";
import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronUp, Loader2, ShieldCheck, Check, Eye, EyeOff, MapPin, Monitor } from "lucide-react";
import { useCohorts, isBookable, taipeiDate, twd, dispatchCohortPayment, canSelectPhysical, newStudentPrice, alumniPrice, type Gateway, type CohortPayment } from "../lib/cohorts";
import { CONTRACT_VERSION, PurchaseAgreementContent } from "./PurchaseAgreement";

export type CoursePick = { slug: string; label: string };
export type CoursePair = readonly [CoursePick, CoursePick];
export const DUAL_COURSES: CoursePair = [
  { slug: "vibecoding", label: "Vibecoding AI 創業家" },
  { slug: "ai-video", label: "AI 影音實戰" },
];
type CourseSlug = string;

type Plan = {
  id: number; code: string; title: string; description: string | null; price: number;
  features: string[]; allowedServiceIds?: number[]; includesPhysicalClass?: boolean; allowPhysicalAddon?: boolean; grantsCourseCodes?: string[]; seatDeliveryMode?: "physical" | "live" | null;
};
type Service = { id: number; name: string; description?: string | null; price: number; currency: string };
type Delivery = "online" | "physical";
type CourseSel = { delivery: Delivery | ""; planCode: string; addonIds: number[] };
type Catalog = { title: string; plans: Plan[] } | { error: string } | null;

const empty: CourseSel = { delivery: "", planCode: "", addonIds: [] };
const COUNTRY_CODES = ["+886", "+852", "+60", "+65", "+86", "+853", "+1", "+81"];
type GatewayOption = { key: string; label: string; installment?: number; paymentMethod?: string };
const GATEWAYS: { id: Gateway; label: string; note: string; options?: GatewayOption[] }[] = [
  { id: "stripe", label: "信用卡一次付清", note: "Stripe 安全付款" },
  { id: "ecpay", label: "綠界信用卡分期", note: "3 或 6 期，滿 TWD 5,000", options: [{ key: "i3", label: "3 期", installment: 3 }, { key: "i6", label: "6 期", installment: 6 }] },
  { id: "newebpay", label: "藍新金流", note: "信用卡或 ATM 轉帳", options: [{ key: "credit", label: "信用卡", paymentMethod: "credit" }, { key: "atm", label: "ATM 轉帳", paymentMethod: "atm" }] },
  { id: "airwallex", label: "Airwallex", note: "海外信用卡" },
  { id: "pay4u", label: "Pay4U 分期", note: "免信用卡 3 期", options: [{ key: "p3", label: "3 期", installment: 3 }] },
];
const overlaps = (a: { startsAt: string; endsAt: string }[], b: { startsAt: string; endsAt: string }[]) =>
  a.some(x => b.some(y => Date.parse(x.startsAt) < Date.parse(y.endsAt) && Date.parse(y.startsAt) < Date.parse(x.endsAt)));

const grants = (p: Plan, slug: string) => p.grantsCourseCodes ?? [slug];

/**
 * Two courses in one order, one payment. `courses` is the pair being bought; the parent
 * remounts this (by key) when the pair changes, so every piece of state starts clean.
 */
export function DualCourseCheckout({ onBackToSingle, courses = DUAL_COURSES }: { onBackToSingle: () => void; courses?: CoursePair }) {
  const [first, second] = courses;
  const blank = <T,>(value: T): Record<CourseSlug, T> => ({ [first.slug]: value, [second.slug]: value });
  const [catalogs, setCatalogs] = useState<Record<CourseSlug, Catalog>>(() => blank<Catalog>(null));
  const [reload, setReload] = useState(0);
  const [offer, setOffer] = useState<{ enabled: boolean; discountTwd: number } | null>(null);
  const [offerError, setOfferError] = useState("");
  const [offerReload, setOfferReload] = useState(0);
  const [sel, setSel] = useState<Record<CourseSlug, CourseSel>>(() => blank(empty));
  const [services, setServices] = useState<Service[]>([]);
  const [name, setName] = useState(""); const [email, setEmail] = useState("");
  const [cc, setCc] = useState("+886"); const [phone, setPhone] = useState("");
  const [password, setPassword] = useState(""); const [showPw, setShowPw] = useState(false);
  const [agreed, setAgreed] = useState(false); const [agreedContract, setAgreedContract] = useState(false);
  const [showContract, setShowContract] = useState(false);
  const [gateway, setGateway] = useState<Gateway | "">(""); const [optionKey, setOptionKey] = useState("");
  const [error, setError] = useState(""); const [submitting, setSubmitting] = useState(false);
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [quote, setRequote] = useState<{ key: string; amountTwd: number; pay: CohortPayment } | null>(null);

  useEffect(() => {
    const ctrl = new AbortController();
    setCatalogs(blank<Catalog>(null));
    for (const { slug } of courses) {
      fetch(`/api/products/${slug}`, { signal: ctrl.signal })
        .then(async r => {
          const d = await r.json().catch(() => ({}));
          if (!r.ok || d.product?.slug !== slug || !Array.isArray(d.plans) || !d.plans.length) throw new Error(d.message || "無法載入課程方案");
          setCatalogs(c => ({ ...c, [slug]: { title: d.product.title, plans: d.plans } }));
        })
        .catch(e => { if (!ctrl.signal.aborted) setCatalogs(c => ({ ...c, [slug]: { error: e.message || "無法載入課程方案" } })); });
    }
    fetch("/api/services", { signal: ctrl.signal }).then(r => r.ok ? r.json() : null)
      .then(d => { if (Array.isArray(d?.services)) setServices(d.services); }).catch(() => {});
    return () => ctrl.abort();
  }, [reload]);

  useEffect(() => {
    const ctrl = new AbortController();
    setOffer(null); setOfferError("");
    fetch("/api/course-bundles/offer", { signal: ctrl.signal })
      .then(async r => {
        const d = await r.json().catch(() => ({}));
        if (!r.ok || typeof d.enabled !== "boolean" || typeof d.discountTwd !== "number") throw new Error(d.message || "無法確認雙課程方案狀態");
        setOffer({ enabled: d.enabled, discountTwd: Math.max(0, d.discountTwd) });
      })
      .catch(e => { if (!ctrl.signal.aborted) setOfferError(e.message || "無法確認雙課程方案狀態"); });
    return () => ctrl.abort();
  }, [offerReload, reload]);

  const planOf = (slug: CourseSlug) => {
    const c = catalogs[slug];
    return c && "plans" in c ? c.plans.find(p => p.code === sel[slug].planCode) : undefined;
  };
  const vPlan = planOf(first.slug); const aPlan = planOf(second.slug);
  const vCohorts = useCohorts(canSelectPhysical(vPlan) ? grants(vPlan!, first.slug) : [], "", vPlan?.code);
  const aCohorts = useCohorts(canSelectPhysical(aPlan) ? grants(aPlan!, second.slug) : [], "", aPlan?.code);
  const cohortsOf: Record<CourseSlug, typeof vCohorts> = { [first.slug]: vCohorts, [second.slug]: aCohorts };

  const conflict = useMemo(() => {
    if (!vPlan || !aPlan) return "";
    const a = new Set(grants(aPlan, second.slug));
    const overlap = grants(vPlan, first.slug).filter(c => a.has(c));
    if (overlap.length) return `兩個方案都包含「${overlap.join("、")}」課程，請調整其中一個方案，避免重複購買。`;
    if (vCohorts.selected && aCohorts.selected && overlaps(vCohorts.selected.sessions, aCohorts.selected.sessions))
      return "兩個實體梯次的上課時間重疊，請改選其他梯次。";
    return "";
  }, [vPlan, aPlan, vCohorts.selected, aCohorts.selected]);

  function update(slug: CourseSlug, patch: Partial<CourseSel>) {
    setSel(s => ({ ...s, [slug]: { ...s[slug], ...patch } }));
    setError(""); setRequote(null);
  }
  function chooseDelivery(slug: CourseSlug, delivery: Delivery) {
    const c = catalogs[slug];
    const options = c && "plans" in c ? c.plans.filter(p => !p.seatDeliveryMode && !!p.includesPhysicalClass === (delivery === "physical")) : [];
    update(slug, { delivery, planCode: options.length === 1 ? options[0].code : "", addonIds: [] });
    cohortsOf[slug].setSelectedId("");
  }

  const items = courses.map(({ slug, label }) => {
    const plan = planOf(slug); const cs = cohortsOf[slug];
    const eligible = services.filter(s => plan?.allowedServiceIds?.includes(s.id) && s.currency === "TWD");
    const addons = eligible.filter(s => sel[slug].addonIds.includes(s.id));
    const addonTwd = addons.reduce((t, s) => t + s.price, 0) / 100;
    const needsCohort = !!plan?.includesPhysicalClass;
    const physicalAllowed = canSelectPhysical(plan);
    const hasCohort = physicalAllowed && !!cs.selectedId;
    const cohortOk = (!needsCohort && !hasCohort) || (!!cs.selected && isBookable(cs.selected) && !cs.loading && !cs.error);
    const physicalTwd = hasCohort && !needsCohort && cs.selected ? newStudentPrice(cs.selected) : 0;
    return { slug, label, plan, cs, eligible, addons, addonTwd, needsCohort, physicalAllowed, hasCohort, cohortOk, physicalTwd, subtotal: (plan?.price ?? 0) + addonTwd + physicalTwd };
  });
  const gross = items.reduce((t, i) => t + i.subtotal, 0);
  const discount = offer?.enabled && offer.discountTwd > 0 && items.every(i => i.plan) && !conflict ? Math.min(offer.discountTwd, items.reduce((t, i) => t + (i.plan?.price ?? 0), 0)) : 0;
  const total = gross - discount;

  const option = GATEWAYS.find(x => x.id === gateway)?.options?.find(o => o.key === optionKey);
  const quoteKey = JSON.stringify([items.map(i => [i.plan, i.cs.selectedId, i.cs.selected, i.addons]), total, offer, name, email, cc, phone, password, agreed, agreedContract, gateway, optionKey]);
  const currentQuoteKey = useRef(quoteKey);
  currentQuoteKey.current = quoteKey;
  const requote = quote?.key === quoteKey ? quote : null;
  useEffect(() => { setRequote(null); }, [quoteKey]);
  function validate(): string | null {
    if (!offer) return offerError || "正在確認雙課程方案狀態";
    if (!offer.enabled) return "雙課程購買目前未開放，請改為購買單一課程";
    for (const i of items) {
      if (!i.plan) return `請完成「${i.label}」的方案選擇`;
      if (!i.physicalAllowed && i.cs.selectedId) return `「${i.label}」的方案不開放加購實體課`;
      if (i.needsCohort && !i.cohortOk) return `「${i.label}」含實體課，請選擇開放報名的梯次`;
      if (i.hasCohort && !i.cohortOk) return `「${i.label}」加購的梯次已無法報名，請重新選擇`;
    }
    if (conflict) return conflict;
    if (!name.trim() || !email.trim() || !cc || !phone.trim() || !password) return "請填寫所有聯絡資料（包含手機國碼）";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return "請填寫有效的 Email";
    if (password.length < 6) return "密碼至少需要 6 個字元";
    if (!agreed) return "請先勾選同意服務條款";
    if (!agreedContract) return "請先閱讀並同意購課合約書";
    if (!gateway) return "請選擇付款方式";
    if (GATEWAYS.find(x => x.id === gateway)?.options && !option) return gateway === "newebpay" ? "請選擇藍新付款方式" : "請選擇分期期數";
    if (gateway === "ecpay" && total < 5000) return "綠界信用卡分期最低金額為 TWD 5,000";
    return null;
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const v = validate();
    if (v) { setError(v); return; }
    setSubmitting(true); setError(""); setRequote(null);
    try {
      const res = await fetch("/api/course-bundles/checkout", {
        method: "POST", credentials: "include", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: items.map(i => ({ planCode: i.plan!.code, cohortId: i.hasCohort ? i.cs.selected!.id : undefined, addonIds: i.addons.length ? i.addons.map(a => a.id) : undefined })),
          gateway, installment: option?.installment, paymentMethod: option?.paymentMethod,
          name: name.trim(), email: email.trim(), phone: `${cc}${phone.trim().replace(/^0+/, "")}`, password,
          contractVersion: CONTRACT_VERSION, referralCode: localStorage.getItem("referral_code") || undefined, source: withAiReferral("dual_course_checkout"),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || "建立付款失敗，未完成任何扣款");
      if (currentQuoteKey.current !== quoteKey) throw new Error("結帳內容已變更，請重新確認後付款");
      if (!Number.isSafeInteger(data.amountTwd) || data.amountTwd <= 0) throw new Error("伺服器未提供有效應付金額，未前往付款");
      const id = data.bundleId ?? data.registrationId;
      if (id != null && data.statusToken) { try { sessionStorage.setItem(`bundle-status:${id}`, data.statusToken); } catch { /* token also in session */ } }
      const pay: CohortPayment = { ...(data.checkout?.type ? data.checkout : data), registrationId: undefined, statusToken: undefined };
      // Never charge a price the buyer did not see: stop and ask on server re-quote.
      if (data.amountTwd !== total) {
        setRequote({ key: quoteKey, amountTwd: data.amountTwd, pay }); setSubmitting(false); return;
      }
      dispatchCohortPayment(pay);
    } catch (err) { setError(err instanceof Error ? err.message : "付款失敗"); setSubmitting(false); }
  }

  const summary = (
    <div className="space-y-3 text-sm" data-testid="dual-summary">
      {items.map(i => (
        <div key={i.slug} className="rounded-xl border border-border p-3 space-y-1">
          <p className="font-bold">{i.label}</p>
          {i.plan ? <>
            <div className="flex justify-between"><span>{i.plan.title}</span><span>{twd(i.plan.price)}</span></div>
            {(i.needsCohort || i.hasCohort) && <div className="flex justify-between text-muted-foreground"><span>{i.needsCohort ? "實體梯次" : "+ 加購實體課"}：{i.cs.selected ? i.cs.selected.name : "尚未選擇"}</span><span>{i.needsCohort ? "已含" : twd(i.physicalTwd)}</span></div>}
            {i.addons.map(a => <div key={a.id} className="flex justify-between text-muted-foreground"><span>+ {a.name}</span><span>{twd(a.price / 100)}</span></div>)}
          </> : <p className="text-muted-foreground">尚未選擇方案</p>}
        </div>
      ))}
      {discount > 0 && <div className="flex justify-between text-primary font-medium" data-testid="dual-discount"><span>雙課程優惠（限一次）</span><span>- {twd(discount)}</span></div>}
      <div className="flex justify-between text-base font-black border-t border-border pt-3"><span>應付總額</span><span data-testid="dual-total">{twd(total)}</span></div>
      <p className="text-xs text-muted-foreground">雙課程不可併用合作碼。名額以伺服器確認為準，付款跳轉不代表報名成功。</p>
    </div>
  );

  if (offerError || !offer || !offer.enabled) return (
    <div className="max-w-5xl mx-auto px-4 py-8" data-testid="dual-offer-state">
      <div className="rounded-2xl border border-border bg-card p-6 space-y-3">
        {!offer && !offerError ? <><div className="h-6 w-48 rounded bg-muted animate-pulse" role="status" aria-label="確認雙課程方案" /><div className="h-4 w-72 rounded bg-muted animate-pulse" /></>
          : offerError ? <><p role="alert" className="font-bold">{offerError}</p><p className="text-sm text-muted-foreground">確認前不會建立任何雙課程訂單。</p>
            <button type="button" className="underline text-primary" onClick={() => setOfferReload(r => r + 1)}>重試</button></>
          : <><p role="alert" className="font-bold">雙課程購買目前未開放</p><p className="text-sm text-muted-foreground">請改為購買單一課程，未建立任何付款。</p></>}
        <button type="button" onClick={onBackToSingle} className="block rounded-xl bg-primary text-primary-foreground px-5 py-3 font-bold">改為購買單一課程</button>
      </div>
    </div>
  );

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 grid md:grid-cols-5 gap-6 pb-32 md:pb-8" data-testid="dual-checkout">
      <form onSubmit={submit} className="md:col-span-3 min-w-0 space-y-5">
        <div className="flex items-start gap-3">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-primary to-accent text-sm font-black text-white" aria-hidden="true">1</span>
          <div className="min-w-0 flex-1">
            <h2 className="text-xl font-black leading-8">購物車</h2>
            <p className="mt-0.5 text-sm text-muted-foreground">兩門課放同一張訂單，各自選方案，一次付款。</p>
          </div>
        </div>
        {courses.map(({ slug, label }, idx) => {
          const c = catalogs[slug]; const s = sel[slug]; const item = items[idx];
          return (
            <section key={slug} className="rounded-2xl border border-border bg-card p-5 sm:p-6 space-y-4" data-testid={`course-card-${slug}`}>
              <div className="flex items-start gap-3"><h3 className="min-w-0 flex-1 text-lg font-black">{c && "title" in c ? c.title : label}</h3>
                {idx === 1 && <button type="button" onClick={onBackToSingle} className="shrink-0 text-sm font-bold text-muted-foreground underline hover:text-foreground" data-testid="dual-remove-second">移除</button>}</div>
              {!c ? <div className="space-y-2"><div className="h-12 rounded-lg bg-muted animate-pulse" /><div className="h-12 rounded-lg bg-muted animate-pulse" /></div>
                : "error" in c ? <p role="alert" className="text-sm">{c.error} <button type="button" className="underline text-primary" onClick={() => setReload(r => r + 1)}>重試</button></p>
                : <>
                  <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label={`${label} 上課方式`}>
                    {([["online", "純線上", Monitor], ["physical", "線上 + 實體", MapPin]] as const).map(([d, t, Icon]) => {
                      const available = c.plans.some(p => !!p.includesPhysicalClass === (d === "physical"));
                      return <button key={d} type="button" role="radio" aria-checked={s.delivery === d} disabled={!available} onClick={() => chooseDelivery(slug, d)}
                        className={`flex items-center justify-center gap-2 rounded-xl border p-3 text-sm font-bold transition ${s.delivery === d ? "border-primary bg-primary/10 text-primary" : "border-border hover:border-primary/50"} disabled:opacity-40`}>
                        <Icon className="w-4 h-4" />{t}</button>;
                    })}
                  </div>
                  {s.delivery && <div className="space-y-2">
                    {c.plans.filter(p => !!p.includesPhysicalClass === (s.delivery === "physical")).map(p => (
                      <label key={p.code} className={`flex items-start gap-3 rounded-xl border p-3 cursor-pointer ${s.planCode === p.code ? "border-primary bg-primary/5" : "border-border"}`}>
                        <input type="radio" name={`plan-${slug}`} className="mt-1 accent-[hsl(var(--primary))]" checked={s.planCode === p.code}
                          onChange={() => { update(slug, { planCode: p.code, addonIds: [] }); cohortsOf[slug].setSelectedId(""); }} />
                        <span className="flex-1"><span className="flex justify-between font-bold"><span>{p.title}</span><span>{twd(p.price)}</span></span>
                          {p.description && <span className="block text-xs text-muted-foreground mt-1">{p.description}</span>}</span>
                      </label>
                    ))}
                  </div>}
                  {item.plan && !item.physicalAllowed && <p className="text-sm text-muted-foreground" data-testid={`physical-addon-disabled-${slug}`}>此方案不開放加購實體課。</p>}
                  {item.physicalAllowed && <div className="space-y-2" data-testid={`physical-addon-${slug}`}>
                    <label className="block text-sm font-bold">{item.needsCohort ? "選擇實體課梯次（必選，已含於方案）" : "加購實體課（選填）"}</label>
                    {!item.needsCohort && <p className="text-xs text-muted-foreground">新學員加購價；已購課學員適用優惠價，資格與應付金額由伺服器確認。</p>}
                    {item.cs.loading ? <div className="h-11 rounded-lg bg-muted animate-pulse" role="status" aria-label="載入梯次" />
                      : item.cs.error ? <p role="alert" className="text-sm">{item.cs.error} <button type="button" className="underline" onClick={item.cs.retry}>重試</button></p>
                      : <>
                        <select aria-label={`${label} 實體課梯次`} value={item.cs.selectedId} onChange={e => { item.cs.setSelectedId(e.target.value); setError(""); }} className="w-full rounded-lg border border-border p-3 bg-background">
                          <option value="">{item.needsCohort ? "請選擇梯次" : "不加購，僅購買線上課程"}</option>
                          {item.cs.cohorts.map(co => <option key={co.id} value={co.id} disabled={!isBookable(co)}>
                            {co.name} · {co.sessions[0] ? taipeiDate(co.sessions[0].startsAt) : "日期未設定"} · {co.location} · {item.needsCohort ? "已含於方案" : `${twd(newStudentPrice(co))}／已購課 ${twd(alumniPrice(co))}`} · {isBookable(co) ? `剩 ${co.remainingSeats} 位` : "額滿／已截止"}</option>)}
                        </select>
                        {!item.cs.cohorts.some(isBookable) && <p role={item.needsCohort ? "alert" : undefined} className="text-sm text-muted-foreground">{item.needsCohort ? "目前沒有開放報名梯次，請改選純線上或稍後再試。" : "目前沒有開放報名梯次，仍可照常購買線上課程。"}</p>}
                        {item.cs.selected && <p className="text-xs text-muted-foreground">{item.cs.selected.location} · 報名截止 {taipeiDate(item.cs.selected.signupDeadline)}（台北時間）</p>}
                      </>}
                  </div>}
                  {item.eligible.length > 0 && <div className="space-y-2">
                    <p className="text-sm font-bold">加購服務（選填）</p>
                    {item.eligible.map(sv => <label key={sv.id} className="flex items-center gap-3 text-sm rounded-lg border border-border p-2.5">
                      <input type="checkbox" checked={s.addonIds.includes(sv.id)} onChange={() => update(slug, { addonIds: s.addonIds.includes(sv.id) ? s.addonIds.filter(x => x !== sv.id) : [...s.addonIds, sv.id] })} />
                      <span className="flex-1">{sv.name}</span><span>{twd(sv.price / 100)}</span></label>)}
                  </div>}
                </>}
            </section>
          );
        })}
        {conflict && <p role="alert" className="rounded-xl bg-destructive/10 text-destructive p-3 text-sm" data-testid="dual-conflict">{conflict}</p>}

        <section className="rounded-2xl border border-border bg-card p-5 sm:p-6 space-y-3">
          <div className="flex items-start gap-3"><span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-primary to-accent text-sm font-black text-white" aria-hidden="true">2</span><div className="min-w-0"><h2 className="text-xl font-black leading-8">你的資料</h2><p className="mt-0.5 text-sm text-muted-foreground">用來開通課程和寄通知。</p></div></div>
          <input aria-label="姓名" placeholder="姓名" value={name} onChange={e => setName(e.target.value)} className="w-full rounded-lg border border-border p-3 bg-background" />
          <input aria-label="Email" type="email" placeholder="Email" value={email} onChange={e => setEmail(e.target.value)} className="w-full rounded-lg border border-border p-3 bg-background" />
          <div className="flex gap-2">
            <select aria-label="國碼" value={cc} onChange={e => setCc(e.target.value)} required className="rounded-lg border border-border p-3 bg-background"><option value="" disabled>國碼</option>{COUNTRY_CODES.map(c => <option key={c}>{c}</option>)}</select>
            <input aria-label="手機" placeholder="手機號碼" value={phone} onChange={e => setPhone(e.target.value)} className="min-w-0 flex-1 rounded-lg border border-border p-3 bg-background" />
          </div>
          <div className="relative">
            <input aria-label="密碼" type={showPw ? "text" : "password"} placeholder="設定登入密碼（至少 6 字元）" value={password} onChange={e => setPassword(e.target.value)} className="w-full rounded-lg border border-border p-3 pr-10 bg-background" />
            <button type="button" aria-label="顯示密碼" onClick={() => setShowPw(v => !v)} className="absolute right-3 top-3.5 text-muted-foreground">{showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}</button>
          </div>
          <p className="text-xs text-muted-foreground">已有未付款帳號可用原密碼續付；已開通帳號請先登入。</p>
          <label className="flex gap-2 text-sm"><input type="checkbox" checked={agreed} onChange={e => setAgreed(e.target.checked)} />我同意服務條款與隱私權政策</label>
          <label className="flex gap-2 text-sm"><input type="checkbox" checked={agreedContract} onChange={e => setAgreedContract(e.target.checked)} />我已閱讀並同意<button type="button" className="underline text-primary" onClick={() => setShowContract(true)}>購課合約書</button></label>
        </section>

        <section className="rounded-2xl border border-border bg-card p-5 sm:p-6 space-y-2">
          <div className="flex items-start gap-3"><span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-primary to-accent text-sm font-black text-white" aria-hidden="true">3</span><div className="min-w-0"><h2 className="text-xl font-black leading-8">付款方式</h2><p className="mt-0.5 text-sm text-muted-foreground">選一種，按下付款後才會扣款。</p></div></div>
          {GATEWAYS.map(g => <div key={g.id} className={`rounded-xl border p-3 ${gateway === g.id ? "border-primary bg-primary/5" : "border-border"}`}>
            <label className="flex items-center gap-3 cursor-pointer">
              <input type="radio" name="gateway" checked={gateway === g.id} onChange={() => { setGateway(g.id); setOptionKey(""); setError(""); }} />
              <span className="flex-1"><span className="font-bold text-sm">{g.label}</span><span className="block text-xs text-muted-foreground">{g.note}</span></span>
              {gateway === g.id && <Check className="w-4 h-4 text-primary" />}
            </label>
            {gateway === g.id && g.options && <div className="flex gap-2 mt-2 pl-7">
              {g.options.map(o => <button key={o.key} type="button" aria-pressed={optionKey === o.key} onClick={() => { setOptionKey(o.key); setError(""); }} className={`rounded-lg border px-3 py-1.5 text-sm ${optionKey === o.key ? "border-primary text-primary font-bold" : "border-border"}`}>{o.label}</button>)}
            </div>}
          </div>)}
        </section>

        {requote && <div role="alert" className="rounded-xl border border-primary bg-primary/5 p-4 text-sm space-y-3" data-testid="dual-requote">
          <p>伺服器確認的應付金額為 <b>{twd(requote.amountTwd)}</b>，與頁面顯示的 {twd(total)} 不同（優惠或價格可能剛更新）。尚未付款。</p>
          <div className="flex gap-2">
            <button type="button" className="rounded-lg bg-primary text-primary-foreground px-4 py-2 font-bold" onClick={() => { try { const validation = validate(); if (validation) throw new Error(validation); if (currentQuoteKey.current !== requote.key) throw new Error("結帳內容已變更，請重新確認後付款"); dispatchCohortPayment(requote.pay); } catch (e) { setError(e instanceof Error ? e.message : "付款失敗"); } }}>以 {twd(requote.amountTwd)} 繼續付款</button>
            <button type="button" className="rounded-lg border border-border px-4 py-2" onClick={() => { setRequote(null); setReload(r => r + 1); }}>重新整理價格</button>
          </div>
        </div>}
        {error && <p role="alert" className="rounded-xl bg-destructive/10 text-destructive p-3 text-sm" data-testid="dual-error">{error}</p>}
        <button type="submit" disabled={submitting} className="w-full rounded-xl bg-primary text-primary-foreground py-4 font-black flex items-center justify-center gap-2 disabled:opacity-60">
          {submitting ? <Loader2 className="w-5 h-5 animate-spin" /> : <ShieldCheck className="w-5 h-5" />}前往付款 {twd(total)}
        </button>
        <button type="button" onClick={onBackToSingle} className="w-full text-sm text-muted-foreground underline">改為只買單一課程</button>
      </form>

      <aside className="hidden md:block md:col-span-2"><div className="sticky top-6 rounded-2xl border border-border bg-card p-5"><h2 className="font-black mb-3">購物車</h2>{summary}</div></aside>

      <div className="md:hidden fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card/95 backdrop-blur px-4 py-3" data-testid="dual-mobile-summary">
        {summaryOpen && <div className="max-h-[55dvh] overflow-y-auto mb-3">{summary}</div>}
        <button type="button" onClick={() => setSummaryOpen(o => !o)} aria-expanded={summaryOpen} className="w-full flex items-center justify-between font-black">
          <span className="flex items-center gap-1.5"><ChevronUp className={`w-4 h-4 transition-transform ${summaryOpen ? "rotate-180" : ""}`} />明細</span><span>{twd(total)}</span>
        </button>
      </div>

      {showContract && <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" onClick={() => setShowContract(false)}>
        <div className="bg-card rounded-2xl max-w-2xl w-full max-h-[85dvh] overflow-y-auto p-6" onClick={e => e.stopPropagation()}>
          <PurchaseAgreementContent />
          <button type="button" className="mt-4 w-full rounded-xl bg-primary text-primary-foreground py-3 font-bold" onClick={() => { setAgreedContract(true); setShowContract(false); }}>我已閱讀並同意</button>
        </div>
      </div>}
    </div>
  );
}
