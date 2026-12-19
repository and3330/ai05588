import { useEffect, useRef, useState } from "react";
import { useParams } from "wouter";
import { CheckCircle, Eye, EyeOff, Loader2, ShieldCheck } from "lucide-react";
import type { DigitalProductInfo as ProductInfo, DigitalOrderStatus as OrderInfo, DigitalCheckoutLink } from "@workspace/api-client-react";

/**
 * 數位商品（電子書、技能包）的結帳頁與付款結果頁。
 *   /digital/:slug/checkout?lang=zh|en
 *   /digital/:slug/success?order=...&lang=zh|en
 * 價格只顯示伺服器回傳的金額；送出時不傳價格，實際收多少由伺服器決定。
 * 好友推薦碼跟課程結帳頁同一個來源：推薦連結存在 localStorage 的 `referral_code`，或在這頁自己輸入。
 * 買到的是檔案下載權，付款後到會員後台「我的下載」下載。
 */
type Lang = "zh" | "en";
type Gateway = ProductInfo["gateways"][number];

const SUPPORT_EMAIL = "service@cms-edu.com";
const DOWNLOADS_URL = "/student-portal/my-downloads";
const UTM_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_content"] as const;
const apiBase = () => import.meta.env.VITE_API_BASE_URL || "/api";
const usd = (cents: number) => `US$${(cents / 100).toFixed(cents % 100 === 0 ? 0 : 2)}`;
const twd = (amount: number) => `NT$${amount.toLocaleString("zh-TW")}`;
const isLocal = (gateway: Gateway) => gateway === "ecpay" || gateway === "newebpay";
/** 跟課程結帳頁用同一把 key；讀不到（例如瀏覽器關閉儲存）就當作沒有。 */
const REFERRAL_KEY = "referral_code";
const storedReferral = (): string => { try { return localStorage.getItem(REFERRAL_KEY) || ""; } catch { return ""; } };
const langFromUrl = (): Lang => (new URLSearchParams(window.location.search).get("lang") === "en" ? "en" : "zh");

const T = {
  zh: {
    title: "結帳", edition: "語言版本", zh: "中文版", en: "英文版", name: "姓名", email: "Email", password: "設定密碼（至少 6 碼）",
    passwordHint: "付款後用這組 Email 和密碼登入會員後台下載。",
    memberHint: "如果這個 Email 已經是會員，會直接放進您原本的帳號，請用原本的密碼登入；這裡填的密碼不會取代原本的密碼。",
    referral: "我有好友推薦碼", referralPlaceholder: "請輸入好友推薦碼",
    pay: "前往付款", paying: "正在前往付款頁…", secure: "付款由 Airwallex 或 Stripe 安全處理，以美金計價。",
    method: "付款方式", airwallex: "信用卡（Airwallex）", stripe: "信用卡（Stripe）", ecpay: "綠界金流・一次付清", newebpay: "藍新金流・一次付清", noMethod: "付款功能目前未啟用，請稍後再試或來信客服。",
    delivery: "付款完成後，到會員後台的「我的下載」下載檔案，同時會寄一封確認信給您。",
    refund: "數位商品一經售出，恕不退款。", license: "本技能包僅授權購買者本人或其公司內部使用，不得轉售。", help: "客服信箱",
    notFound: "找不到這個商品，或目前沒有販售。", loadError: "讀取失敗，請重新整理頁面。", networkError: "連線失敗，請再試一次。",
    confirming: "付款確認中…", confirmingHint: "正在向付款機構確認，通常只要幾秒鐘，請不要關閉這個頁面。",
    slow: "還沒有收到付款確認。如果您已經完成付款，請過幾分鐘後重新整理這個頁面；款項不會重複扣。有問題請來信並附上訂單編號。",
    paid: "付款成功，謝謝您！", order: "訂單編號", goDownload: "前往我的下載",
    loginNew: "請用剛才填寫的 Email 和密碼登入會員後台，到「我的下載」下載檔案。確認信也已經寄出。",
    loginExisting: "這個 Email 原本就是會員，商品已放進您原本的帳號。請用原本的密碼登入，到「我的下載」下載檔案。",
    duplicate: "我們收到了這筆付款，但您的帳號已經擁有這個版本。客服會為這筆重複的付款辦理退款，如需協助請來信並附上訂單編號。",
    refunded: "這筆訂單已退款。", noOrder: "找不到這筆訂單。", back: "回到結帳頁",
  },
  en: {
    title: "Checkout", edition: "Edition", zh: "Chinese edition", en: "English edition", name: "Name", email: "Email", password: "Create a password (min. 6 characters)",
    passwordHint: "After payment, sign in to the member area with this email and password to download.",
    memberHint: "If this email is already a member, the product is added to your existing account. Sign in with your current password; the password typed here will not replace it.",
    referral: "I have a friend's referral code", referralPlaceholder: "Enter the referral code",
    pay: "Continue to payment", paying: "Opening the payment page…", secure: "Payments are handled securely by Airwallex or Stripe, in US dollars.",
    method: "Payment method", airwallex: "Card (Airwallex)", stripe: "Card (Stripe)", ecpay: "ECPay (one-time)", newebpay: "NewebPay (one-time)", noMethod: "Payment is not available right now. Please try again later or email support.",
    delivery: "After payment, download your files from \"My Downloads\" in the member area. A confirmation email will also be sent to you.",
    refund: "Digital product. All sales are final; no refunds.",
    license: "Licensed for the buyer's personal use or internal use within the buyer's own company only. Resale is not permitted.", help: "Support",
    notFound: "This product was not found or is not on sale.", loadError: "Could not load. Please refresh the page.", networkError: "Connection failed. Please try again.",
    confirming: "Confirming your payment…", confirmingHint: "We are confirming with the payment provider. This usually takes a few seconds; please keep this page open.",
    slow: "We have not received the payment confirmation yet. If you completed the payment, refresh this page in a few minutes; you will not be charged twice. For help, email us with your order number.",
    paid: "Payment successful. Thank you!", order: "Order no.", goDownload: "Go to My Downloads",
    loginNew: "Sign in to the member area with the email and password you just entered, then open \"My Downloads\". A confirmation email is on its way.",
    loginExisting: "This email was already a member, so the product was added to your existing account. Sign in with your current password and open \"My Downloads\".",
    duplicate: "We received this payment, but your account already owns this edition. Our team will refund the duplicate payment. For help, email us with your order number.",
    refunded: "This order has been refunded.", noOrder: "This order was not found.", back: "Back to checkout",
  },
} as const;

function Shell({ children, embedded = false }: { children: React.ReactNode; embedded?: boolean }) {
  if (embedded) return <div className="bg-white">{children}</div>;
  return (
    <div className="min-h-screen bg-slate-50 py-10 px-4">
      <div className="max-w-lg mx-auto bg-white rounded-2xl shadow-sm border border-slate-200 p-6 sm:p-8">{children}</div>
    </div>
  );
}

function Terms({ lang }: { lang: Lang }) {
  const t = T[lang];
  return (
    <div className="mt-6 pt-4 border-t border-slate-200 text-xs text-slate-500 space-y-1">
      <p>{t.refund}</p>
      <p>{t.license}</p>
      <p>{t.help}：<a className="text-violet-700 hover:underline" href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a></p>
    </div>
  );
}

/** 也可嵌在銷售頁的付款視窗裡：傳入商品代碼與預設語言版本，付款流程與獨立結帳頁完全相同。 */
export default function DigitalCheckout() {
  return <DigitalCheckoutForm />;
}

export function DigitalCheckoutForm({ slug: slugProp, initialLang, embedded = false }: { slug?: string; initialLang?: Lang; embedded?: boolean }) {
  const params = useParams<{ slug: string }>();
  const slug = slugProp ?? params.slug ?? "";
  const [lang, setLang] = useState<Lang>(() => initialLang ?? langFromUrl());
  const [product, setProduct] = useState<ProductInfo | null>(null);
  const [loadState, setLoadState] = useState<"loading" | "ready" | "missing" | "error">("loading");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [gateway, setGateway] = useState<Gateway>("airwallex");
  const [hasReferral, setHasReferral] = useState(false);
  const [referralInput, setReferralInput] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const t = T[lang];

  useEffect(() => {
    if (lang === "en" && isLocal(gateway)) {
      setGateway(product?.gateways?.find(method => !isLocal(method)) ?? "airwallex");
    }
  }, [lang, gateway, product]);

  useEffect(() => {
    let cancelled = false;
    fetch(`${apiBase()}/digital-products/${encodeURIComponent(slug)}`)
      .then(async (res) => {
        if (cancelled) return;
        if (res.status === 404) { setLoadState("missing"); return; }
        if (!res.ok) { setLoadState("error"); return; }
        const data = (await res.json()) as ProductInfo;
        setProduct(data);
        // Fall back to an edition that exists when the link asks for one that does not.
        setLang((current) => (data.langs.includes(current) ? current : data.langs[0] ?? "zh"));
        // Offer only the payment methods the server has set up; Airwallex first when both are.
        const offered = data.gateways ?? ["airwallex"];
        setGateway((current) => (offered.includes(current) ? current : offered[0] ?? "airwallex"));
        setLoadState("ready");
      })
      .catch(() => { if (!cancelled) setLoadState("error"); });
    return () => { cancelled = true; };
  }, [slug]);

  useEffect(() => {
    // Arrived through a friend's link earlier: show the code, already filled in.
    const stored = storedReferral();
    if (stored) { setReferralInput(stored); setHasReferral(true); }
  }, []);

  useEffect(() => { if (embedded) return; document.title = product ? `${lang === "en" && product.nameEn ? product.nameEn : product.name}｜${t.title}` : t.title; }, [product, lang, t.title, embedded]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setError(""); setSubmitting(true);
    try {
      const query = new URLSearchParams(window.location.search);
      const attribution: Record<string, string> = {};
      for (const key of UTM_KEYS) { const value = query.get(key); if (value) attribution[key] = value.slice(0, 200); }
      // Typed code first, else the one remembered from a referral link (same rule as the course checkout).
      const referralCode = referralInput.trim().toUpperCase() || storedReferral() || undefined;
      if (referralCode) {
        try { localStorage.setItem(REFERRAL_KEY, referralCode); } catch { /* storage unavailable */ }
        // Remember who referred this buyer even if they leave before paying.
        fetch(`${apiBase()}/referral/track`, { method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: email.trim(), referralCode, source: "digital_checkout" }) }).catch(() => {});
      }
      // No price is sent: the server charges the price stored for this product.
      const res = await fetch(`${apiBase()}/digital-products/${encodeURIComponent(slug)}/checkout`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lang, name: name.trim(), email: email.trim(), password, gateway, attribution, referralCode }),
      });
      const data = (await res.json().catch(() => ({}))) as Partial<DigitalCheckoutLink> & { message?: string };
      if (!res.ok || !data.url) { setError(data.message || t.networkError); setSubmitting(false); return; }
      if (isLocal(gateway)) {
        const expectedUrl = gateway === "ecpay" ? "https://payment.ecpay.com.tw/Cashier/AioCheckOut/V5" : "https://core.newebpay.com/MPG/mpg_gateway";
        if (data.url !== expectedUrl || !data.fields || Object.values(data.fields).some(value => typeof value !== "string")) {
          setError(t.networkError); setSubmitting(false); return;
        }
        const form = document.createElement("form");
        form.method = "POST"; form.action = data.url;
        for (const [key, value] of Object.entries(data.fields)) {
          const input = document.createElement("input");
          input.type = "hidden"; input.name = key; input.value = value; form.appendChild(input);
        }
        document.body.appendChild(form);
        form.submit();
        return;
      }
      window.location.href = data.url;
    } catch { setError(t.networkError); setSubmitting(false); }
  }

  if (loadState === "loading") return <Shell embedded={embedded}><div className="flex justify-center py-16"><Loader2 className="w-8 h-8 animate-spin text-violet-600" /></div></Shell>;
  if (loadState !== "ready" || !product) {
    return <Shell embedded={embedded}><p role="alert" className="text-center text-slate-700 py-10">{loadState === "missing" ? t.notFound : t.loadError}</p><Terms lang={lang} /></Shell>;
  }

  const productName = lang === "en" && product.nameEn ? product.nameEn : product.name;
  const gateways: Gateway[] = (product.gateways ?? ["airwallex"]).filter(method => lang === "zh" || !isLocal(method));
  const amountLabel = isLocal(gateway) && product.priceTwd ? twd(product.priceTwd) : usd(product.priceUsdCents);
  const input = "mt-1 w-full rounded-xl border border-slate-300 px-4 py-3 text-slate-900 focus:outline-none focus:ring-2 focus:ring-violet-500";
  return (
    <Shell embedded={embedded}>
      <p className="text-sm text-violet-700 font-medium">{t.title}</p>
      {embedded
        ? <h2 className="text-xl sm:text-2xl font-bold text-slate-900 mt-1 pr-8">{productName}</h2>
        : <h1 className="text-xl sm:text-2xl font-bold text-slate-900 mt-1">{productName}</h1>}
      <p className="text-3xl font-bold text-slate-900 mt-3" data-testid="digital-checkout-amount">{amountLabel}</p>
      {lang === "zh" && product.priceTwd && <p className="text-sm text-slate-600 mt-2">國際信用卡 {usd(product.priceUsdCents)}；綠界／藍新 {twd(product.priceTwd)}，一次付清、不分期。</p>}
      <p className="text-sm text-slate-600 mt-3">{t.delivery}</p>

      <form onSubmit={submit} className="mt-6 space-y-4">
        {product.langs.length > 1 && (
          <fieldset>
            <legend className="text-sm font-medium text-slate-800">{t.edition}</legend>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {product.langs.map((option) => (
                <label key={option} className={`cursor-pointer rounded-xl border px-4 py-3 text-sm text-center ${lang === option ? "border-violet-600 bg-violet-50 text-violet-800 font-semibold" : "border-slate-300 text-slate-700"}`}>
                  <input type="radio" name="lang" className="sr-only" checked={lang === option} onChange={() => setLang(option)} />
                  {T[lang][option]}
                </label>
              ))}
            </div>
          </fieldset>
        )}
        <label className="block text-sm font-medium text-slate-800">{t.name}
          <input className={input} value={name} onChange={(e) => setName(e.target.value)} required maxLength={100} autoComplete="name" />
        </label>
        <label className="block text-sm font-medium text-slate-800">{t.email}
          <input className={input} type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
        </label>
        <label className="block text-sm font-medium text-slate-800">{t.password}
          <span className="relative block">
            <input className={`${input} pr-12`} type={showPassword ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)} required minLength={6} autoComplete="new-password" />
            <button type="button" className="absolute right-3 top-1/2 -translate-y-1/2 mt-0.5 text-slate-500" onClick={() => setShowPassword((v) => !v)} aria-label={showPassword ? "Hide password" : "Show password"}>
              {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
            </button>
          </span>
        </label>
        <p className="text-xs text-slate-500">{t.passwordHint}</p>
        <p className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2">{t.memberHint}</p>

        <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-3">
          <label className="flex items-center gap-2 cursor-pointer select-none text-sm font-medium text-slate-800">
            <input type="checkbox" className="w-4 h-4 rounded border-slate-300" checked={hasReferral}
              onChange={(e) => { setHasReferral(e.target.checked); if (!e.target.checked) setReferralInput(""); }} />
            {t.referral}
          </label>
          {hasReferral && (
            <input className={`${input} tracking-wider`} type="text" value={referralInput} maxLength={40} autoComplete="off"
              placeholder={t.referralPlaceholder} aria-label={t.referral} onChange={(e) => setReferralInput(e.target.value.toUpperCase())} />
          )}
        </div>

        {gateways.length > 1 && (
          <fieldset>
            <legend className="text-sm font-medium text-slate-800">{t.method}</legend>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {[...gateways.filter(method => !isLocal(method)), ...gateways.filter(isLocal)].map((option) => (
                <label key={option} className={`cursor-pointer rounded-xl border px-4 py-3 text-sm text-center focus-within:ring-2 focus-within:ring-violet-500 ${isLocal(option) ? "col-span-2" : ""} ${gateway === option ? "border-violet-600 bg-violet-50 text-violet-800 font-semibold" : "border-slate-300 text-slate-700"}`}>
                  <input type="radio" name="gateway" value={option} className="sr-only" checked={gateway === option} onChange={() => setGateway(option)} />
                  {t[option]}
                  {isLocal(option) && product.priceTwd && <span className="ml-2 font-semibold">{twd(product.priceTwd)}</span>}
                </label>
              ))}
            </div>
          </fieldset>
        )}
        {gateways.length === 0 && <p role="alert" className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2">{t.noMethod}</p>}

        {error && <p role="alert" className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2">{error}</p>}

        <button type="submit" disabled={submitting || gateways.length === 0} className="w-full rounded-xl bg-violet-600 hover:bg-violet-700 disabled:opacity-60 text-white font-semibold py-3.5 flex items-center justify-center gap-2">
          {submitting ? <><Loader2 className="w-5 h-5 animate-spin" />{t.paying}</> : `${t.pay} · ${amountLabel}`}
        </button>
        <p className="text-xs text-slate-500 flex items-center justify-center gap-1"><ShieldCheck className="w-4 h-4" />{isLocal(gateway) ? "由金流平台安全處理，以新台幣一次付清；不提供分期。" : t.secure}</p>
      </form>
      <Terms lang={lang} />
    </Shell>
  );
}

/** Shows success only when the server has recorded the payment, never because of the redirect itself. */
export function DigitalCheckoutSuccess() {
  const { slug = "" } = useParams<{ slug: string }>();
  const orderNo = new URLSearchParams(window.location.search).get("order") || "";
  const [lang, setLang] = useState<Lang>(langFromUrl);
  const [order, setOrder] = useState<OrderInfo | null>(null);
  const [state, setState] = useState<"checking" | "slow" | "missing">("checking");
  const tracked = useRef(false);
  const t = T[lang];

  useEffect(() => {
    let stopped = false;
    let attempts = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const check = async () => {
      if (stopped) return;
      attempts += 1;
      try {
        const res = await fetch(`${apiBase()}/digital-products/orders/${encodeURIComponent(orderNo)}`, { cache: "no-store" });
        if (res.status === 404) { setState("missing"); return; }
        if (res.ok) {
          const data = (await res.json()) as OrderInfo;
          if (stopped) return;
          setOrder(data); setLang(data.lang);
          if (data.status !== "pending") return;
        }
      } catch { /* keep trying */ }
      if (attempts >= 40) { setState("slow"); return; }
      timer = setTimeout(check, 5000);
    };
    check();
    return () => { stopped = true; if (timer) clearTimeout(timer); };
  }, [orderNo]);

  useEffect(() => {
    // Conversion events fire once, and only for a recorded payment.
    if (order?.status !== "paid" || tracked.current) return;
    tracked.current = true;
    const key = `digital-purchase-tracked:${order.orderNo}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch { /* storage unavailable: still track once per page load */ }
    const currency = order.currency === "TWD" ? "TWD" : "USD";
    const value = currency === "TWD" ? order.priceTwd : order.priceUsdCents / 100;
    if (typeof value !== "number" || value <= 0) return;
    const w = window as unknown as { fbq?: (...args: unknown[]) => void; gtag?: (...args: unknown[]) => void };
    try { w.fbq?.("track", "Purchase", { value, currency, content_ids: [slug], content_type: "product" }); } catch { /* tracking must not break the page */ }
    try { w.gtag?.("event", "purchase", { transaction_id: order.orderNo, value, currency, items: [{ item_id: slug, item_name: order.productName, price: value }] }); } catch { /* same */ }
  }, [order, slug]);

  const checkoutHref = `/digital/${encodeURIComponent(slug)}/checkout?lang=${lang}`;
  if (state === "missing") {
    return <Shell><p role="alert" className="text-center text-slate-700 py-10">{t.noOrder}</p><p className="text-center"><a className="text-violet-700 hover:underline" href={checkoutHref}>{t.back}</a></p><Terms lang={lang} /></Shell>;
  }
  if (!order || order.status === "pending") {
    return (
      <Shell>
        <div className="text-center py-8" role="status">
          {state === "slow" ? <p className="text-slate-700">{t.slow}</p> : (
            <>
              <Loader2 className="w-10 h-10 animate-spin text-violet-600 mx-auto" />
              <h1 className="text-xl font-bold text-slate-900 mt-4">{t.confirming}</h1>
              <p className="text-sm text-slate-600 mt-2">{t.confirmingHint}</p>
            </>
          )}
          {orderNo && <p className="text-xs text-slate-500 mt-4">{t.order} <span className="font-mono">{orderNo}</span></p>}
        </div>
        <Terms lang={lang} />
      </Shell>
    );
  }
  return (
    <Shell>
      <div className="text-center py-4">
        {order.status === "paid" ? (
          <>
            <CheckCircle className="w-14 h-14 text-emerald-500 mx-auto" />
            <h1 className="text-2xl font-bold text-slate-900 mt-4">{t.paid}</h1>
            <p className="text-slate-800 font-medium mt-2">{order.productName}</p>
            <p className="text-sm text-slate-700 mt-4 text-left bg-slate-50 border border-slate-200 rounded-xl px-4 py-3">{order.accountExisting ? t.loginExisting : t.loginNew}</p>
            <a href={DOWNLOADS_URL} className="mt-6 inline-flex items-center justify-center w-full rounded-xl bg-violet-600 hover:bg-violet-700 text-white font-semibold py-3.5">{t.goDownload}</a>
          </>
        ) : (
          <p className="text-slate-700 py-6">{order.status === "duplicate" ? t.duplicate : t.refunded}</p>
        )}
        <p className="text-xs text-slate-500 mt-4">{t.order} <span className="font-mono">{order.orderNo}</span></p>
      </div>
      <Terms lang={lang} />
    </Shell>
  );
}
