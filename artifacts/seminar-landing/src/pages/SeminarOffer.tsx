import { useEffect, useRef, useState } from "react";
import { Check, Gift } from "lucide-react";
import { twd, dispatchCohortPayment, type CohortPayment, type Gateway } from "../lib/cohorts";
import { PurchaseAgreementContent, CONTRACT_VERSION } from "../components/PurchaseAgreement";

// 說明會限定方案：三張卡片，選一張就在同一頁填資料付款。價格由 /api/seminar-offer 決定，
// 訂單帶 seminarOfferCode 才會用這些價格；官網售價與共用結帳頁不受影響。
// AI 超級員工是含一堂課的套裝，所以要選實體或直播；上課日期付款後到學員後台再選。

type Mode = "physical" | "live";
type Card = "entrepreneur" | "staff" | "bundle";
type Offer = { enabled: boolean; entrepreneurPriceTwd: number; staffPriceTwd: number; bundlePriceTwd: number; gifts: { slug: string; title: string }[] };
type Pkg = { planCode: string; title: string; deliveryMode: Mode; newStudentPriceTwd: number; alumniPriceTwd: number; isActive: boolean };
type Catalogue = {
  packages: Pkg[]; isAlumni: boolean; policy: { version: string; text: string } | null;
  entrepreneur: { planCode: string; priceTwd: number } | null; monthlyLivePlan: string | null;
};
type User = { name: string; email: string };
type Region = "tw" | "intl";

const SEMINAR_OFFER_CODE = "seminar";
const MODE_LABEL: Record<Mode, string> = { physical: "實體課", live: "直播課" };
const MODE_NOTE: Record<Mode, string> = { physical: "到教室現場上一堂課", live: "線上同步直播上一堂課" };
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const COUNTRY_CODES = [
  { code: "+886", label: "台灣 +886" }, { code: "+852", label: "香港 +852" }, { code: "+853", label: "澳門 +853" },
  { code: "+60", label: "馬來西亞 +60" }, { code: "+65", label: "新加坡 +65" }, { code: "+86", label: "中國 +86" },
  { code: "+81", label: "日本 +81" }, { code: "+1", label: "美國／加拿大 +1" }, { code: "+61", label: "澳洲 +61" },
  { code: "+44", label: "英國 +44" },
];
const GATEWAYS: { region: Region; id: string; gateway: Gateway; paymentMethod?: string; installment?: number; label: string; note: string; min?: number }[] = [
  { region: "tw", id: "newebpay-credit", gateway: "newebpay", paymentMethod: "credit", label: "信用卡一次付清", note: "藍新金流" },
  { region: "tw", id: "ecpay-3", gateway: "ecpay", installment: 3, label: "信用卡分 3 期", note: "綠界，最低 TWD 5,000", min: 5000 },
  { region: "tw", id: "ecpay-6", gateway: "ecpay", installment: 6, label: "信用卡分 6 期", note: "綠界，最低 TWD 5,000", min: 5000 },
  { region: "tw", id: "newebpay-atm", gateway: "newebpay", paymentMethod: "atm", label: "ATM 轉帳", note: "藍新金流，取得虛擬帳號後轉帳" },
  { region: "tw", id: "pay4u-3", gateway: "pay4u", installment: 3, label: "無卡分期 3 期", note: "Pay4U，免信用卡，審核後分期" },
  { region: "intl", id: "stripe", gateway: "stripe", label: "Stripe 信用卡", note: "一次付清，以新台幣計價" },
  { region: "intl", id: "airwallex", gateway: "airwallex", label: "Airwallex 信用卡", note: "一次付清，以新台幣計價" },
];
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
      if (!seminar.ok || typeof o.enabled !== "boolean" || ![o.entrepreneurPriceTwd, o.staffPriceTwd, o.bundlePriceTwd].every(price) || !Array.isArray(o.gifts)) throw new Error("offer");
      if (!staff.ok || !Array.isArray(staff.data.packages)) throw new Error("packages");
      const d = staff.data, policy = d.attendancePolicy, ent = d.entrepreneurOffer, live = d.monthlyLiveOffer;
      setOffer({ enabled: o.enabled, entrepreneurPriceTwd: o.entrepreneurPriceTwd, staffPriceTwd: o.staffPriceTwd, bundlePriceTwd: o.bundlePriceTwd,
        gifts: (o.gifts as { slug: unknown; title: unknown }[]).filter((gift) => typeof gift.slug === "string" && typeof gift.title === "string") as Offer["gifts"] });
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
  const available: Record<Card, boolean> = { entrepreneur: !!catalogue?.entrepreneur, staff: staffReady, bundle: staffReady };
  const pkg = packages.find((pack) => pack.deliveryMode === mode);
  const needsMode = card === "staff" || card === "bundle";
  const alumni = !!user && !!catalogue?.isAlumni;
  // Same rule as the server: a returning student keeps their own package price when it is lower.
  const staffPriceFor = (pack: Pkg | undefined) => !offer ? 0
    : alumni && pack && pack.alumniPriceTwd > 0 ? Math.min(offer.staffPriceTwd, pack.alumniPriceTwd) : offer.staffPriceTwd;
  const expected = !offer || !card ? 0 : card === "entrepreneur" ? offer.entrepreneurPriceTwd : card === "bundle" ? offer.bundlePriceTwd : staffPriceFor(pkg);
  const publicStaffTwd = packages.length ? Math.max(...packages.map((pack) => pack.newStudentPriceTwd)) : 0;
  const publicEntTwd = catalogue?.entrepreneur?.priceTwd ?? 0;
  const gateway = GATEWAYS.find((entry) => entry.id === method);
  const phone = country && localPhone.trim() ? `${country} ${localPhone.trim().replace(/^0+/, "")}` : "";

  function pick(next: Card) {
    setCard(next); setError("");
    if (next === "entrepreneur") setMode("");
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
  function validate(): string | null {
    if (!offer || !catalogue) return "方案尚未載入完成";
    if (!card) return "請先選擇方案";
    if (!available[card]) return "此方案目前未開放";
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
    try {
      const items = card === "entrepreneur" ? [{ planCode: catalogue!.entrepreneur!.planCode }]
        : [{ planCode: pkg!.planCode }, { planCode: catalogue!.monthlyLivePlan! }];
      const response = await fetch("/api/course-bundles/checkout", {
        method: "POST", credentials: "include", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          seminarOfferCode: SEMINAR_OFFER_CODE, bundleOfferCode: card === "bundle" ? `entrepreneur-staff-${pkg!.deliveryMode}` : undefined, items,
          gateway: gateway!.gateway, installment: gateway!.installment, paymentMethod: gateway!.paymentMethod,
          name: user ? user.name : name.trim(), email: user ? user.email : email.trim(), password: user ? undefined : password, phone,
          contractVersion: CONTRACT_VERSION, referralCode: localStorage.getItem("referral_code") || undefined, source: `seminar_offer:${card}`,
          ...(needsMode ? { attendanceConsent: true, attendancePolicyVersion: catalogue!.policy!.version } : {}),
        }),
      });
      const data = await readJson(response);
      if (!response.ok) throw new Error(data.message || "建立付款失敗，未完成任何扣款");
      if (!Number.isSafeInteger(data.amountTwd) || data.amountTwd <= 0) throw new Error("伺服器未提供有效應付金額，未前往付款");
      // Never send a buyer to pay an amount other than the one on the page.
      if (data.amountTwd !== expected) { setReload((n) => n + 1); throw new Error(`伺服器確認的應付金額為 ${twd(data.amountTwd)}，與頁面顯示不同，尚未付款。價格已重新載入，請確認後再付款。`); }
      const id = data.bundleId ?? data.registrationId;
      if (id != null && data.statusToken) { try { sessionStorage.setItem(`bundle-status:${id}`, data.statusToken); } catch { /* token also in session */ } }
      const payment: CohortPayment = { ...(data.checkout?.type ? data.checkout : data), registrationId: undefined, statusToken: undefined };
      dispatchCohortPayment(payment);
    } catch (e) { setError(e instanceof Error ? e.message : "付款失敗"); setBusy(false); }
  }

  const field = "w-full min-w-0 rounded-xl border border-border bg-background px-4 py-3 text-base outline-none transition focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/40 disabled:opacity-60";
  const cards: { id: Card; name: string; price: number; publicPrice: number; lines: string[]; best?: boolean }[] = offer ? [
    { id: "entrepreneur", name: "AI 創業家", price: offer.entrepreneurPriceTwd, publicPrice: publicEntTwd,
      lines: ["AI 創業家完整線上課程", "付款後立即開通"] },
    { id: "staff", name: "AI 超級員工", price: offer.staffPriceTwd, publicPrice: publicStaffTwd,
      lines: ["AI 超級員工錄播課程一年", "一堂實體課或直播課（日期付款後再選）", "每月直播一年"] },
    { id: "bundle", name: "大套裝｜創業家＋超級員工", price: offer.bundlePriceTwd, publicPrice: publicEntTwd && publicStaffTwd ? publicEntTwd + publicStaffTwd : 0, best: true,
      lines: ["AI 創業家＋AI 超級員工兩門課", "一堂實體課或直播課（日期付款後再選）", "每月直播一年"] },
  ] : [];
  const chosen = cards.find((entry) => entry.id === card);

  return (
    <main className="min-h-[100dvh] bg-background text-foreground">
      <div className="mx-auto max-w-5xl px-4 pb-20 pt-8 sm:px-6 sm:pt-12">
        <header className="text-center">
          <p className="text-sm font-bold text-primary">AI 大學｜說明會限定</p>
          <h1 className="mt-2 text-3xl font-black leading-tight sm:text-4xl">選一個方案，直接結帳</h1>
          <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-muted-foreground">以下是說明會學員專屬價格，只在這個頁面有效。選好方案後往下填資料付款即可。</p>
        </header>

        {loadError ? (
          <div role="alert" className="mx-auto mt-10 max-w-md rounded-2xl border border-destructive/40 bg-destructive/5 p-6 text-center">
            <p className="font-bold">{loadError}</p>
            <button type="button" onClick={() => setReload((n) => n + 1)} className="mt-4 rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-primary-foreground" data-testid="button-reload-offer">重新載入</button>
          </div>
        ) : !offer || !catalogue ? (
          <div className="mt-10 grid gap-4 md:grid-cols-3" role="status" aria-label="正在載入方案">{[0, 1, 2].map((i) => <div key={i} className="h-72 animate-pulse rounded-3xl bg-muted" />)}</div>
        ) : !offer.enabled ? (
          <div className="mx-auto mt-10 max-w-md rounded-2xl border border-dashed border-border p-8 text-center" data-testid="seminar-offer-closed">
            <p className="text-xl font-black">說明會限定方案目前未開放</p>
            <p className="mt-2 text-sm text-muted-foreground">優惠已結束或尚未開始。仍可到官網查看課程。</p>
            <a href="/" className="mt-5 inline-block rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-primary-foreground">回到 AI 大學首頁</a>
          </div>
        ) : (
          <>
            <div className="mt-10 grid items-stretch gap-4 md:grid-cols-3" role="radiogroup" aria-label="方案">
              {cards.map((entry) => {
                const on = card === entry.id, open = available[entry.id];
                return (
                  <button key={entry.id} type="button" role="radio" aria-checked={on} disabled={!open} onClick={() => pick(entry.id)} data-testid={`card-seminar-${entry.id}`}
                    className={`relative flex flex-col rounded-3xl border-2 bg-card p-6 text-left transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50 ${on ? "border-primary shadow-lg ring-2 ring-primary/25" : entry.best ? "border-primary/50 hover:border-primary" : "border-border hover:border-primary/60"}`}>
                    {entry.best && <span className="absolute -top-3 left-6 rounded-full bg-primary px-3 py-1 text-xs font-black text-primary-foreground">最划算</span>}
                    <h2 className="text-lg font-black leading-snug">{entry.name}</h2>
                    <p className="mt-3">
                      {entry.publicPrice > entry.price && <span className="mr-2 text-sm text-muted-foreground line-through" data-testid={`text-public-price-${entry.id}`}>{twd(entry.publicPrice)}</span>}
                      <span className="text-3xl font-black text-primary" data-testid={`text-seminar-price-${entry.id}`}>{twd(entry.price)}</span>
                    </p>
                    <ul className="mt-4 flex-1 space-y-2 text-sm leading-relaxed">
                      {entry.lines.map((line) => <li key={line} className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />{line}</li>)}
                      {entry.id === "bundle" && offer.gifts.map((gift) => (
                        <li key={gift.slug} className="flex gap-2 font-bold" data-testid={`text-seminar-gift-${gift.slug}`}><Gift className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />加贈 {gift.title}</li>
                      ))}
                    </ul>
                    <span className={`mt-6 block rounded-xl py-3 text-center text-sm font-black ${on ? "bg-primary text-primary-foreground" : "border border-primary text-primary"}`}>
                      {!open ? "目前未開放" : on ? "已選擇" : "選這個方案"}
                    </span>
                  </button>
                );
              })}
            </div>

            <div ref={formRef} className="scroll-mt-6">
              {chosen && (
                <section className="mx-auto mt-10 max-w-2xl rounded-3xl border border-border bg-card p-5 sm:p-8" aria-labelledby="seminar-pay-h">
                  <h2 id="seminar-pay-h" className="text-xl font-black">填寫資料並付款</h2>

                  {needsMode && (
                    <fieldset className="mt-5">
                      <legend className="mb-2 text-sm font-bold">上課方式（AI 超級員工含一堂課，日期付款後到學員後台再選，不另收費）</legend>
                      <div className="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="上課方式">
                        {(["physical", "live"] as const).map((m) => {
                          const pack = packages.find((entry) => entry.deliveryMode === m), on = mode === m;
                          return (
                            <button key={m} type="button" role="radio" aria-checked={on} disabled={!pack} onClick={() => { setMode(m); setError(""); }} data-testid={`button-seminar-mode-${m}`}
                              className={`rounded-2xl border-2 p-4 text-left transition disabled:cursor-not-allowed disabled:opacity-40 ${on ? "border-primary bg-primary/5" : "border-border hover:border-primary/60"}`}>
                              <span className="block text-base font-black">{MODE_LABEL[m]}</span>
                              <span className="mt-1 block text-xs text-muted-foreground">{pack ? MODE_NOTE[m] : "目前未開放"}</span>
                            </button>
                          );
                        })}
                      </div>
                    </fieldset>
                  )}

                  <div className="mt-5 rounded-2xl bg-muted/60 p-4 text-sm" data-testid="seminar-summary">
                    <p className="flex justify-between gap-3 font-bold"><span>{chosen.name}{needsMode && pkg ? `・${MODE_LABEL[pkg.deliveryMode]}` : ""}</span><span>{twd(expected)}</span></p>
                    {card === "staff" && alumni && expected < offer.staffPriceTwd && <p className="mt-1 text-xs text-primary">已套用你的學員價。</p>}
                    {card === "bundle" && offer.gifts.map((gift) => <p key={gift.slug} className="mt-1 flex justify-between gap-3 text-muted-foreground"><span>加贈 {gift.title}</span><span>免費</span></p>)}
                    <p className="mt-3 flex items-baseline justify-between border-t border-border pt-3"><span>應付金額</span><span className="text-2xl font-black" data-testid="text-seminar-total">{twd(expected)}</span></p>
                  </div>

                  {error && <p role="alert" className="mt-4 rounded-xl bg-destructive/10 p-3 text-sm font-medium text-destructive" data-testid="text-seminar-error">{error}</p>}

                  <div className="mt-5">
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
                        <button disabled={busy} className="w-full rounded-xl bg-primary py-3 font-bold text-primary-foreground disabled:opacity-50" data-testid="button-seminar-login">{busy ? "登入中…" : "登入"}</button>
                        <button type="button" onClick={() => { setStep("new"); setPassword(""); setError(""); }} className="text-sm underline">我沒有帳號，直接填資料</button>
                      </form>
                    ) : (
                      <p className="text-sm text-muted-foreground">已經是學員？<button type="button" onClick={() => { setStep("login"); setPassword(""); setError(""); }} className="ml-1 font-bold text-primary underline" data-testid="button-seminar-have-account">先登入</button></p>
                    )}
                  </div>

                  {!checking && (user || step === "new") && (
                    <form onSubmit={pay} className="mt-5 space-y-4" noValidate>
                      {!user && (
                        <>
                          <div><label className="mb-1 block text-sm font-bold" htmlFor="so-name">姓名</label>
                            <input id="so-name" className={field} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} data-testid="input-seminar-name" /></div>
                          <div><label className="mb-1 block text-sm font-bold" htmlFor="so-email">Email</label>
                            <input id="so-email" className={field} type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} data-testid="input-seminar-email" /></div>
                        </>
                      )}
                      <fieldset>
                        <legend className="mb-1 text-sm font-bold">手機</legend>
                        <div className="grid grid-cols-[minmax(0,9rem)_1fr] gap-2">
                          <select aria-label="國碼" className={field} value={country} onChange={(e) => setCountry(e.target.value)} data-testid="select-seminar-country">
                            {COUNTRY_CODES.map((entry) => <option key={entry.code} value={entry.code}>{entry.label}</option>)}
                          </select>
                          <input aria-label="手機號碼" className={field} type="tel" inputMode="tel" autoComplete="tel-national" value={localPhone} onChange={(e) => setLocalPhone(e.target.value)} data-testid="input-seminar-phone" />
                        </div>
                      </fieldset>
                      {!user && (
                        <div><label className="mb-1 block text-sm font-bold" htmlFor="so-password">設定登入密碼（至少 6 個字元）</label>
                          <input id="so-password" className={field} type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} data-testid="input-seminar-password" />
                          <p className="mt-1 text-xs text-muted-foreground">付款後用 Email 和這組密碼登入學員中心上課。</p></div>
                      )}
                      <fieldset>
                        <legend className="mb-2 text-sm font-bold">付款方式</legend>
                        <div className="mb-3 grid grid-cols-2 rounded-xl border border-border bg-muted/50 p-1" role="group" aria-label="付款地區">
                          {([["tw", "台灣付款"], ["intl", "海外信用卡"]] as const).map(([r, label]) => (
                            <button key={r} type="button" aria-pressed={region === r} onClick={() => { if (r !== region) { setRegion(r); setMethod(""); setError(""); } }} data-testid={`button-seminar-region-${r}`}
                              className={`rounded-lg px-3 py-2 text-sm font-bold transition-colors ${region === r ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>{label}</button>
                          ))}
                        </div>
                        <div className="space-y-2">
                          {GATEWAYS.filter((entry) => entry.region === region).map((entry) => {
                            const disabled = !!entry.min && expected < entry.min;
                            return (
                              <label key={entry.id} className={`flex min-h-[52px] cursor-pointer items-center gap-3 rounded-xl border px-3 py-2.5 text-sm transition ${method === entry.id ? "border-primary bg-primary/5" : "border-border"} ${disabled ? "cursor-not-allowed opacity-45" : ""}`}>
                                <input type="radio" name="so-gateway" disabled={disabled} checked={method === entry.id} onChange={() => { setMethod(entry.id); setError(""); }} data-testid={`radio-seminar-gateway-${entry.id}`} />
                                <span className="flex-1"><b>{entry.label}</b><span className="block text-xs text-muted-foreground">{entry.note}</span></span>
                              </label>
                            );
                          })}
                        </div>
                      </fieldset>
                      <details className="rounded-xl border border-border p-3 text-sm"><summary className="cursor-pointer font-bold">購課合約（{CONTRACT_VERSION}）</summary><div className="mt-3 max-h-64 overflow-auto"><PurchaseAgreementContent /></div></details>
                      {needsMode && (catalogue.policy ? (
                        <label className="flex items-start gap-2 rounded-xl border border-primary/40 bg-primary/5 p-3 text-sm" data-testid="label-seminar-attendance">
                          <input type="checkbox" className="mt-1 h-4 w-4 shrink-0" checked={consent} onChange={(e) => { setConsent(e.target.checked); setError(""); }} data-testid="checkbox-seminar-attendance" />
                          <span><b>AI 超級員工參加條款：</b>{catalogue.policy.text}</span>
                        </label>
                      ) : <p role="alert" className="rounded-xl bg-destructive/10 p-3 text-sm">參加條款載入失敗，暫時無法付款。<button type="button" className="underline" onClick={() => setReload((n) => n + 1)}>重新載入</button></p>)}
                      <label className="flex items-start gap-2 text-sm">
                        <input type="checkbox" className="mt-1 h-4 w-4 shrink-0" checked={agreed} onChange={(e) => { setAgreed(e.target.checked); setError(""); }} data-testid="checkbox-seminar-agree" />
                        <span>我已閱讀並同意購課合約、<a href="/terms" target="_blank" rel="noreferrer" className="underline">服務條款</a>與<a href="/privacy" target="_blank" rel="noreferrer" className="underline">隱私政策</a></span>
                      </label>
                      <button disabled={busy} className="w-full rounded-2xl bg-primary py-4 text-lg font-black text-primary-foreground transition disabled:opacity-50" data-testid="button-seminar-pay">
                        {busy ? "建立付款中…" : expected > 0 ? `前往付款 ${twd(expected)}` : "前往付款"}
                      </button>
                      <p className="text-xs leading-relaxed text-muted-foreground">金額以伺服器確認為準；若與頁面不同，不會前往付款。付款完成後即開通課程。</p>
                    </form>
                  )}
                </section>
              )}
            </div>
          </>
        )}
      </div>
    </main>
  );
}
