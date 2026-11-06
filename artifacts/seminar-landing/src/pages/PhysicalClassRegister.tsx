import { useEffect, useMemo, useState } from "react";
import {
  CohortPaymentConfirmation, useCohorts, useCohortPaymentConfirmation,
  newStudentPrice, alumniPrice, isBookable, twd, type Cohort, type Gateway,
} from "../lib/cohorts";
import StaffPackageRegister from "../components/StaffPackageRegister";
import { RegisterHeader } from "../components/PhysicalClassesStory";
import { PurchaseAgreementContent, CONTRACT_VERSION } from "../components/PurchaseAgreement";
import { staffPixel } from "../lib/staffPixel";
import { funnelState } from "../lib/funnelTracking";

// Public standalone physical-class enrollment. Only real OPEN cohorts from
// GET /api/cohorts are shown. Prices: newStudentPriceTwd = 原價,
// alumniPriceTwd = 學員優惠價 (only granted by authenticated server quote).
// Contract: .local/physical-public-contract.md (mode "standalone").

const COURSES = [
  { slug: "ai-staff-gorkbot", title: "AI 超級主理人", sub: "打造你的第一支 AI 數位軍團", tag: "AI 員工・任務流程・一日實作" },
  { slug: "vibecoding", title: "AI 創業家", sub: "Vibe Coding 實作班", tag: "建站・自動化・收款" },
  { slug: "ai-video", title: "AI 影音實戰", sub: "商業影片實作班", tag: "腳本・生成・剪輯" },
] as const;
const SLUGS = COURSES.map(c => c.slug);

const COUNTRY_CODES = [
  { code: "+886", label: "台灣 +886" }, { code: "+852", label: "香港 +852" }, { code: "+853", label: "澳門 +853" },
  { code: "+60", label: "馬來西亞 +60" }, { code: "+65", label: "新加坡 +65" }, { code: "+86", label: "中國 +86" },
  { code: "+81", label: "日本 +81" }, { code: "+1", label: "美國／加拿大 +1" }, { code: "+61", label: "澳洲 +61" },
  { code: "+44", label: "英國 +44" },
];

const GATEWAYS: { id: string; gateway: Gateway; paymentMethod?: string; installment?: number; label: string; note: string; min?: number }[] = [
  { id: "stripe", gateway: "stripe", label: "Stripe 信用卡", note: "一次付清" },
  { id: "airwallex", gateway: "airwallex", label: "Airwallex 信用卡", note: "一次付清" },
  { id: "newebpay-credit", gateway: "newebpay", paymentMethod: "credit", label: "藍新金流・信用卡", note: "一次付清" },
  { id: "newebpay-atm", gateway: "newebpay", paymentMethod: "atm", label: "藍新金流・ATM 轉帳", note: "取得虛擬帳號後轉帳" },
  { id: "ecpay-3", gateway: "ecpay", installment: 3, label: "綠界信用卡分 3 期", note: "最低 TWD 5,000", min: 5000 },
  { id: "ecpay-6", gateway: "ecpay", installment: 6, label: "綠界信用卡分 6 期", note: "最低 TWD 5,000", min: 5000 },
  { id: "pay4u-3", gateway: "pay4u", installment: 3, label: "Pay4U 無卡分期 3 期", note: "免信用卡，審核後分期" },
];

type User = { name: string; email: string };
type Quote = { cohortId: number; amountTwd: number; alumni: boolean } | null;

const weekday = (d: Date) => d.toLocaleDateString("zh-TW", { timeZone: "Asia/Taipei", weekday: "short" });
const md = (d: Date) => d.toLocaleDateString("zh-TW", { timeZone: "Asia/Taipei", month: "numeric", day: "numeric" });
const hm = (d: Date) => d.toLocaleTimeString("zh-TW", { timeZone: "Asia/Taipei", hour: "2-digit", minute: "2-digit", hour12: false });
const full = (s: string) => new Date(s).toLocaleString("zh-TW", { timeZone: "Asia/Taipei", hour12: false, year: "numeric", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" });

async function readJson(r: Response) { try { return await r.json(); } catch { return {}; } }

export default function PhysicalClassRegister() {
  // AI 超級主理人 is sold as a package (online + one class, date now or later).
  if (new URLSearchParams(window.location.search).get("courseSlug") === "ai-staff-gorkbot") return <StaffPackageRegister />;
  return <GenericRegister />;
}

function GenericRegister() {
  const params = new URLSearchParams(window.location.search);
  const requestedCourse = params.get("courseSlug");
  const visibleCourses = requestedCourse ? COURSES.filter(c => c.slug === requestedCourse) : COURSES;
  const state = useCohorts(requestedCourse ? visibleCourses.map(c => c.slug) : SLUGS, params.get("cohortId") || "", "public");
  const open = useMemo(() => state.cohorts.filter(c => c.status === "open"), [state.cohorts]);
  const selected = state.selected && state.selected.status === "open" ? state.selected : undefined;
  useEffect(() => {
    if (selected?.courseSlug === "ai-staff-gorkbot") staffPixel("InitiateCheckout", { cohort_id: selected.id });
  }, [selected?.id, selected?.courseSlug]);

  const [user, setUser] = useState<User | null>(null);
  const [checking, setChecking] = useState(true);
  const [step, setStep] = useState<"email" | "login" | "new">("email");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [country, setCountry] = useState("");
  const [localPhone, setLocalPhone] = useState("");
  const [method, setMethod] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [quote, setQuote] = useState<Quote>(null);
  const [quoteState, setQuoteState] = useState<"idle" | "loading" | "error">("idle");

  useEffect(() => {
    document.title = "課程報名｜直播課・實體課 — AI大學|AI University";
    fetch("/api/auth/me", { credentials: "include" }).then(async r => {
      if (r.ok) setUser(await r.json());
      else if (r.status !== 401) throw new Error("無法確認登入狀態，請重新整理");
    }).catch(e => setError(e.message)).finally(() => setChecking(false));
  }, []);

  // AI staff welcomes alumni of any course; payment revalidates in the server.
  const quoteKey = user && selected ? `${user.email}:${selected.id}` : "";
  const [quoteRev, setQuoteRev] = useState(0);
  useEffect(() => {
    setQuote(null);
    if (!quoteKey || !selected) { setQuoteState("idle"); return; }
    const controller = new AbortController();
    setQuoteState("loading");
    fetch("/api/cohorts/eligibility", { credentials: "include", signal: controller.signal })
      .then(async r => {
        const d = await readJson(r);
        if (!r.ok || !Array.isArray(d.enrolledCourseSlugs)) throw new Error(d.message || "eligibility");
        const alumni = selected.courseSlug === "ai-staff-gorkbot"
          ? d.enrolledCourseSlugs.length > 0
          : (d.enrolledCourseSlugs as unknown[]).includes(selected.courseSlug);
        setQuote({ cohortId: selected.id, amountTwd: alumni ? alumniPrice(selected) : newStudentPrice(selected), alumni });
        setQuoteState("idle");
      })
      .catch(() => { if (!controller.signal.aborted) setQuoteState("error"); });
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quoteKey, quoteRev]);

  const activeQuote = quote && selected && quote.cohortId === selected.id ? quote : null;
  const expected = selected ? (activeQuote ? activeQuote.amountTwd : newStudentPrice(selected)) : 0;
  const phone = country && localPhone.trim() ? `${country} ${localPhone.trim().replace(/^0+/, "")}` : "";
  const gw = GATEWAYS.find(g => g.id === method);
  const payment = useCohortPaymentConfirmation(JSON.stringify([selected?.id, user?.email, step, email, name, phone, method, agreed, expected]));

  function choose(c: Cohort) {
    state.setSelectedId(String(c.id)); setError("");
    requestAnimationFrame(() => document.getElementById("booking")?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }

  async function login(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setError("");
    try {
      const r = await fetch("/api/auth/login", { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: email.trim(), password }) });
      const d = await readJson(r);
      if (!r.ok) throw new Error(d.message || "Email 或密碼不正確");
      setUser(d); setPassword("");
    } catch (e) { setError(e instanceof Error ? e.message : "登入失敗"); }
    finally { setBusy(false); }
  }
  async function logout() {
    await fetch("/api/auth/logout", { method: "POST", credentials: "include" }).catch(() => undefined);
    setUser(null); setStep("email"); setPassword(""); setQuote(null);
  }

  function validate(): string | null {
    if (!selected || !isBookable(selected)) return "請選擇開放報名的梯次";
    if (!user) {
      if (step !== "new") return "請先登入既有帳號，或以新帳號報名";
      if (!name.trim()) return "請填寫姓名";
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return "請填寫有效 Email";
      if (password.length < 6) return "密碼至少 6 個字元";
    }
    if (!country) return "請選擇手機國碼";
    if (!/^[0-9 \-]{6,15}$/.test(localPhone.trim())) return "請填寫有效手機號碼";
    if (!gw) return "請選擇付款方式";
    if (gw.min && expected < gw.min) return `${gw.label}最低金額為 ${twd(gw.min)}，請選擇其他付款方式`;
    if (!agreed) return "請閱讀並同意購課合約";
    return null;
  }

  async function pay(e: React.FormEvent) {
    e.preventDefault(); if (busy) return; setError("");
    const message = validate(); if (message) { setError(message); return; }
    setBusy(true);
    try {
      await payment.pay({
        cohortId: selected!.id, mode: "standalone", gateway: gw!.gateway,
        paymentMethod: gw!.paymentMethod, installment: gw!.installment,
        name: user ? user.name : name.trim(), email: user ? user.email : email.trim(),
        password: user ? undefined : password, phone, contractVersion: CONTRACT_VERSION,
        referralCode: localStorage.getItem("referral_code") || undefined, source: "physical-public",
        attribution: funnelState.attribution(),
        sellcaseRef: funnelState.sellcaseRef(),
      }, expected, (amount, registrationId) => {
        funnelState.remember("order_id", `cohort:${registrationId}`);
        if (selected?.courseSlug === "ai-staff-gorkbot") staffPixel("AddPaymentInfo", { value: amount, currency: "TWD", payment_method: gw!.gateway }, `cohort:${registrationId}`);
      });
    } catch (e) { setError(e instanceof Error ? e.message : "付款失敗"); }
    finally { setBusy(false); }
  }

  const field = "w-full rounded-xl border border-border bg-background px-4 py-3 text-base outline-none transition focus-visible:ring-2 focus-visible:ring-primary/50";

  return <main className="min-h-[100dvh] bg-[hsl(36_40%_96%)] text-[hsl(240_20%_12%)]">
    <a href="#booking" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground">跳到報名表</a>
    <RegisterHeader />
    {requestedCourse && visibleCourses.length === 1 && <p className="mx-auto max-w-6xl px-5 pt-6 text-lg font-bold text-primary">
      報名課程：{visibleCourses[0].title}｜{visibleCourses[0].sub}
    </p>}

    <div id="cohorts" className="mx-auto grid max-w-6xl scroll-mt-6 gap-10 px-5 py-10 lg:grid-cols-[1fr_400px]">
      <section aria-labelledby="catalog-h" className="space-y-10">
        <h2 id="catalog-h" className="sr-only">開放梯次</h2>
        {state.loading ? <div role="status" aria-label="正在載入梯次" className="space-y-4">
          {[0, 1, 2].map(i => <div key={i} className="h-36 animate-pulse rounded-2xl bg-[hsl(240_20%_12%/0.06)]" />)}
        </div> : state.error ? <div role="alert" className="rounded-2xl border border-destructive/40 bg-destructive/5 p-6">
          <p className="font-bold">梯次資料暫時載入失敗</p>
          <p className="mt-1 text-sm">{state.error}</p>
          <button type="button" onClick={state.retry} className="mt-4 rounded-xl bg-[hsl(240_20%_12%)] px-5 py-2.5 font-bold text-[hsl(36_40%_96%)]">重新載入</button>
        </div> : !open.length ? <div className="rounded-2xl border border-dashed border-[hsl(240_20%_12%/0.25)] p-10 text-center" data-testid="no-cohorts">
          <p className="text-2xl font-black">目前沒有開放報名的梯次</p>
          <p className="mx-auto mt-3 max-w-md text-[hsl(240_10%_35%)]">新梯次確認日期與授課方式後才會上架。可先參加免費說明會，或到學員後台查看已報名的課程。</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <a href="/seminar" className="rounded-xl bg-primary px-5 py-2.5 font-bold text-primary-foreground">免費說明會</a>
            <a href="/student-portal/my-cohorts" className="rounded-xl border border-[hsl(240_20%_12%/0.3)] px-5 py-2.5 font-bold">我的報名梯次</a>
          </div>
        </div> : visibleCourses.map(course => {
          const list = open.filter(c => c.courseSlug === course.slug);
          if (course.slug === "ai-staff-gorkbot") return <section key={course.slug} aria-labelledby={`c-${course.slug}`} className="rounded-2xl border border-[hsl(240_20%_12%/0.12)] bg-[hsl(36_50%_99%)] p-5">
            <p className="font-mono text-xs uppercase tracking-[0.2em] text-primary">{course.tag}</p>
            <h3 id={`c-${course.slug}`} className="text-2xl font-black">{course.title}<span className="ml-2 text-base font-bold text-[hsl(240_10%_40%)]">{course.sub}</span></h3>
            <p className="mt-2 text-sm text-[hsl(240_10%_35%)]">套裝方案：線上課程 + 一堂實體或直播課，可現在選日期或付款後再選。</p>
            <a href="/physical-classes/checkout" data-testid="link-staff-package" className="mt-4 inline-block rounded-xl bg-primary px-5 py-2.5 font-bold text-primary-foreground">查看方案並報名</a>
          </section>;
          return <section key={course.slug} aria-labelledby={`c-${course.slug}`}>
            <div className="mb-4 flex items-end justify-between gap-4 border-b-2 border-[hsl(240_20%_12%)] pb-3">
              <div>
                <p className="font-mono text-xs uppercase tracking-[0.2em] text-primary">{course.tag}</p>
                <h3 id={`c-${course.slug}`} className="text-2xl font-black md:text-3xl">{course.title}<span className="ml-2 text-base font-bold text-[hsl(240_10%_40%)]">{course.sub}</span></h3>
              </div>
              <span className="shrink-0 font-mono text-sm">{list.length ? `${list.length} 梯` : "—"}</span>
            </div>
            {list.length ? <ul className="space-y-4">{list.map(c => <CohortCard key={c.id} c={c} active={selected?.id === c.id} onChoose={() => choose(c)} />)}</ul>
              : <p className="rounded-2xl border border-dashed border-[hsl(240_20%_12%/0.25)] p-6 text-center font-bold text-[hsl(240_10%_35%)]" data-testid={`empty-${course.slug}`}>{course.title} 尚無開放梯次</p>}
          </section>;
        })}
      </section>

      <aside id="booking" aria-labelledby="booking-h" className="scroll-mt-6 lg:sticky lg:top-6 lg:self-start">
        <div className="rounded-3xl border border-[hsl(240_20%_12%/0.12)] bg-[hsl(36_50%_99%)] p-5 shadow-[0_20px_50px_-30px_hsl(258_60%_30%/0.45)] md:p-6">
          <h2 id="booking-h" className="text-xl font-black">報名座位</h2>
          {error && <p role="alert" className="mt-4 rounded-xl bg-destructive/10 p-3 text-sm font-medium text-destructive">{error}</p>}

          {!selected ? <p className="mt-4 rounded-xl bg-[hsl(240_20%_12%/0.04)] p-4 text-sm text-[hsl(240_10%_35%)]">請先在左側選擇一個梯次。</p> : <div className="mt-4 rounded-2xl bg-[hsl(240_20%_12%)] p-4 text-[hsl(36_40%_96%)]" data-testid="selected-summary">
            <p className="text-xs opacity-70">{COURSES.find(x => x.slug === selected.courseSlug)?.title ?? selected.courseTitle}</p>
            <p className="font-bold">{selected.name}</p>
            <p className="mt-1 text-sm opacity-80">{selected.deliveryMode === "live" ? "直播課 · 平台：" : "實體課 · 地點："}{selected.location}</p>
            <p className="mt-1 text-sm opacity-80">{selected.sessions[0] ? full(selected.sessions[0].startsAt) : "日期未設定"}</p>
            <div className="mt-3 flex items-baseline justify-between border-t border-white/15 pt-3">
              <span className="text-sm">{activeQuote ? (activeQuote.alumni ? "學員優惠價（已確認）" : "原價（非此課程學員）") : "原價"}</span>
              <span className="text-2xl font-black" data-testid="expected-amount">{twd(expected)}</span>
            </div>
            {user && quoteState === "loading" && <p role="status" className="mt-2 text-xs opacity-70">正在確認學員資格…</p>}
            {user && quoteState === "error" && <p className="mt-2 text-xs">暫時無法確認學員資格，先以原價顯示；送出時以伺服器金額為準。 <button type="button" className="underline" onClick={() => setQuoteRev(v => v + 1)}>重試</button></p>}
            {!user && <p className="mt-2 text-xs opacity-70">{selected.courseSlug === "ai-staff-gorkbot" ? "已持有任一後台課程的學員" : `已購買「${COURSES.find(x => x.slug === selected.courseSlug)?.title}」線上課的學員`}，登入後可享加購優惠價 {twd(alumniPrice(selected))}。</p>}
          </div>}

          <div className="mt-6">
            {checking ? <p role="status" className="text-sm">確認登入狀態…</p> : user ? <div className="flex items-center justify-between gap-3 rounded-xl border border-border p-3 text-sm">
              <span>已登入：<b>{user.name}</b><span className="block text-xs text-muted-foreground">{user.email}</span></span>
              <button type="button" onClick={logout} className="shrink-0 underline">切換帳號</button>
            </div> : step === "email" ? <form onSubmit={e => { e.preventDefault(); if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) setError(""); else setError("請填寫有效 Email"); }} className="space-y-3">
              <label className="block text-sm font-bold" htmlFor="pc-email">Email</label>
              <input id="pc-email" className={field} type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} />
              <p className="text-xs text-muted-foreground">請選擇你的情況：</p>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={() => { if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return setError("請填寫有效 Email"); setError(""); setStep("login"); }} className="rounded-xl border-2 border-[hsl(240_20%_12%)] px-3 py-3 text-sm font-bold">我已有帳號</button>
                <button type="button" onClick={() => { if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return setError("請填寫有效 Email"); setError(""); setStep("new"); }} className="rounded-xl bg-[hsl(240_20%_12%)] px-3 py-3 text-sm font-bold text-[hsl(36_40%_96%)]">第一次報名</button>
              </div>
            </form> : step === "login" ? <form onSubmit={login} className="space-y-3">
              <p className="text-sm">以 <b>{email}</b> 登入</p>
              <label className="block text-sm font-bold" htmlFor="pc-pw">密碼</label>
              <input id="pc-pw" className={field} type="password" autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)} />
              <button disabled={busy} className="w-full rounded-xl bg-primary py-3 font-bold text-primary-foreground disabled:opacity-50">{busy ? "登入中…" : "登入"}</button>
              <button type="button" onClick={() => { setStep("email"); setPassword(""); }} className="text-sm underline">更換 Email</button>
            </form> : null}
          </div>

          {(user || step === "new") && <form onSubmit={pay} className="mt-5 space-y-4" noValidate>
            {!user && <fieldset className="space-y-3">
              <legend className="mb-1 text-sm font-bold">建立帳號（{email}）<button type="button" onClick={() => setStep("email")} className="ml-2 font-normal underline">更換</button></legend>
              <label className="block text-sm" htmlFor="pc-name">姓名</label>
              <input id="pc-name" className={field} autoComplete="name" required value={name} onChange={e => setName(e.target.value)} />
              <label className="block text-sm" htmlFor="pc-newpw">設定密碼（至少 6 字元）</label>
              <input id="pc-newpw" className={field} type="password" autoComplete="new-password" minLength={6} required value={password} onChange={e => setPassword(e.target.value)} />
              <p className="text-xs text-muted-foreground">若此 Email 已有帳號，請輸入原密碼或改用「我已有帳號」登入；未登入報名一律以原價計算。</p>
            </fieldset>}
            <fieldset>
              <legend className="mb-1 text-sm font-bold">手機（須選國碼）</legend>
              <div className="grid grid-cols-[minmax(0,9rem)_1fr] gap-2">
                <select aria-label="國碼" className={field} required value={country} onChange={e => setCountry(e.target.value)}>
                  <option value="">選擇國碼</option>
                  {COUNTRY_CODES.map(c => <option key={c.code} value={c.code}>{c.label}</option>)}
                </select>
                <input aria-label="手機號碼" className={field} type="tel" inputMode="tel" autoComplete="tel-national" required value={localPhone} onChange={e => setLocalPhone(e.target.value)} />
              </div>
            </fieldset>
            <fieldset>
              <legend className="mb-2 text-sm font-bold">付款方式</legend>
              <div className="space-y-2" role="radiogroup">
                {GATEWAYS.map(g => {
                  const disabled = !!g.min && !!selected && expected < g.min;
                  return <label key={g.id} className={`flex cursor-pointer items-center gap-3 rounded-xl border px-3 py-2.5 text-sm transition ${method === g.id ? "border-primary bg-primary/5" : "border-border"} ${disabled ? "cursor-not-allowed opacity-45" : ""}`}>
                    <input type="radio" name="gateway" value={g.id} disabled={disabled} checked={method === g.id} onChange={() => setMethod(g.id)} className="accent-[hsl(var(--primary))]" />
                    <span className="flex-1"><b>{g.label}</b><span className="block text-xs text-muted-foreground">{g.note}</span></span>
                  </label>;
                })}
              </div>
            </fieldset>
            <details className="rounded-xl border border-border p-3 text-sm"><summary className="cursor-pointer font-bold">購課合約（{CONTRACT_VERSION}）</summary><div className="mt-3 max-h-64 overflow-auto"><PurchaseAgreementContent /></div></details>
            <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={agreed} onChange={e => setAgreed(e.target.checked)} />我已閱讀並同意購課合約、<a href="/terms" className="underline">服務條款</a>與<a href="/privacy" className="underline">隱私政策</a></label>
            <CohortPaymentConfirmation state={payment} onError={setError} validate={validate} />
            <button disabled={busy || !selected || !isBookable(selected) || (!!user && quoteState === "loading")} className="w-full rounded-2xl bg-primary py-4 text-lg font-black text-primary-foreground transition hover:translate-y-[-1px] disabled:opacity-50">
              {busy ? "建立付款中…" : selected ? `前往付款 ${twd(expected)}` : "請先選擇梯次"}
            </button>
            <p className="text-xs leading-relaxed text-muted-foreground">金額以伺服器確認為準，若與頁面不同會先請你確認。跳轉付款不代表報名成功，請以付款完成後的報名狀態頁為準。</p>
          </form>}
        </div>
      </aside>
    </div>
  </main>;
}

function CohortCard({ c, active, onChoose }: { c: Cohort; active: boolean; onChoose: () => void }) {
  const bookable = isBookable(c);
  const first = c.sessions[0] ? new Date(c.sessions[0].startsAt) : null;
  return <li className={`group grid grid-cols-[72px_1fr] gap-4 rounded-2xl border bg-[hsl(36_50%_99%)] p-4 transition md:grid-cols-[88px_1fr_auto] md:p-5 ${active ? "border-primary ring-2 ring-primary/30" : "border-[hsl(240_20%_12%/0.12)]"}`} data-testid={`cohort-${c.id}`}>
    <div className="flex flex-col items-center justify-center rounded-xl bg-[hsl(240_20%_12%)] py-2 text-[hsl(36_40%_96%)]">
      {first ? <><span className="text-xs opacity-70">{weekday(first)}</span><span className="text-xl font-black md:text-2xl">{md(first)}</span></> : <span className="text-xs">日期未定</span>}
    </div>
    <div className="min-w-0">
      <p className="font-bold">{c.name}</p>
      <p className="text-sm text-[hsl(240_10%_35%)]">{c.deliveryMode === "live" ? "直播課 · 平台：" : "實體課 · 地點："}{c.location}</p>
      <ul className="mt-1 text-xs text-[hsl(240_10%_40%)]">{c.sessions.map((s, i) => <li key={i}>{md(new Date(s.startsAt))}（{weekday(new Date(s.startsAt))}）{hm(new Date(s.startsAt))}–{hm(new Date(s.endsAt))}</li>)}</ul>
      <p className="mt-1 text-xs text-[hsl(240_10%_40%)]">報名截止 {full(c.signupDeadline)}</p>
      {c.notes && <p className="mt-1 text-xs">{c.notes}</p>}
    </div>
    <div className="col-span-2 flex items-center justify-between gap-4 border-t border-dashed border-[hsl(240_20%_12%/0.15)] pt-3 md:col-span-1 md:flex-col md:items-end md:border-0 md:pt-0">
      <div className="md:text-right">
        <p className="text-xs text-[hsl(240_10%_40%)]">原價 <b className="text-base text-[hsl(240_20%_12%)]">{twd(newStudentPrice(c))}</b></p>
        <p className="text-xs text-primary">學員優惠價 {twd(alumniPrice(c))}</p>
        <p className={`mt-1 font-mono text-xs ${c.remainingSeats <= 5 ? "text-destructive" : ""}`}>{bookable ? `剩 ${c.remainingSeats} 位` : c.remainingSeats <= 0 ? "已額滿" : "已截止"}</p>
      </div>
      <button type="button" disabled={!bookable} aria-pressed={active} onClick={onChoose} className={`shrink-0 rounded-xl px-4 py-2.5 text-sm font-bold transition disabled:cursor-not-allowed disabled:opacity-40 ${active ? "bg-primary text-primary-foreground" : "border-2 border-[hsl(240_20%_12%)]"}`}>
        {active ? "已選擇" : bookable ? "選這場" : "無法報名"}
      </button>
    </div>
  </li>;
}
