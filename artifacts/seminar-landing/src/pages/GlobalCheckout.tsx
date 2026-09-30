import { useState, useEffect } from "react";
import { Link } from "wouter";
import { motion } from "framer-motion";
import { Loader2, ShieldCheck, ArrowLeft, Check, Eye, EyeOff, Crown, Sparkles, CreditCard, Smartphone } from "lucide-react";
import { useLang } from "../lib/i18n";
import { LanguageToggle } from "../components/LanguageToggle";

type PlanKey = "starter" | "full";
type PayMethod = "stripe_card" | "airwallex" | "alipay_contact" | "wechat_contact";

const WHATSAPP_NUMBER = "85251648207";

function getApiBase() {
  return import.meta.env.VITE_API_BASE_URL || "/api";
}

export default function GlobalCheckout() {
  const { t, lang } = useLang();
  const params = new URLSearchParams(window.location.search);
  const planParam: PlanKey = params.get("plan") === "starter" ? "starter" : "full";
  const [plan, setPlan] = useState<PlanKey>(planParam);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [method, setMethod] = useState<PayMethod>("stripe_card");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const np = new URLSearchParams(window.location.search).get("plan");
    if (np === "starter" || np === "full") setPlan(np);
  }, []);

  useEffect(() => {
    if (typeof window.fbq === "function") {
      window.fbq("track", "ViewContent", {
        content_name: "Nocoding AI Global Checkout",
        content_category: "global_checkout",
      });
    }
  }, []);

  const PLAN_PRICES: Record<PlanKey, number> = { starter: 99, full: 200 };
  const planPrice = PLAN_PRICES[plan];
  const planLabel = plan === "starter" ? t("starter") : t("full");
  const planFeatures = plan === "starter"
    ? [t("starter1"), t("starter2"), t("starter3"), t("starter4"), t("starter5")]
    : [t("full1"), t("full2"), t("full3"), t("full4"), t("full5"), t("full6"), t("full7")];

  const methods: { id: PayMethod; icon: React.ComponentType<{ className?: string }>; label: string; desc: string }[] = [
    { id: "stripe_card",     icon: CreditCard, label: t("payCard"),      desc: t("payCardDesc") },
    { id: "airwallex",       icon: ShieldCheck,label: t("payAirwallex"), desc: t("payAirwallexDesc") },
    { id: "alipay_contact",  icon: Smartphone, label: t("payAlipay"),    desc: t("payContactDesc") },
    { id: "wechat_contact",  icon: Smartphone, label: t("payWechat"),    desc: t("payContactDesc") },
  ];

  const [showContactModal, setShowContactModal] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!name.trim() || !email.trim()) {
      setError(t("errEmailName"));
      return;
    }
    if (password.length < 6) {
      setError(t("errPassword"));
      return;
    }

    if (method === "alipay_contact" || method === "wechat_contact") {
      setShowContactModal(true);
      return;
    }

    setLoading(true);
    if (typeof window.fbq === "function") {
      window.fbq("track", "InitiateCheckout", {
        content_name: `Nocoding AI Global - ${planLabel}`,
        currency: "USD",
        value: planPrice,
      });
    }
    try {
      const apiBase = getApiBase();
      const planCode = plan === "starter" ? "global-starter" : "global-full";
      const useAirwallex = method === "airwallex";
      const endpoint = useAirwallex
        ? `${apiBase}/airwallex/landing-checkout-global`
        : `${apiBase}/stripe/landing-checkout`;

      const body: Record<string, unknown> = {
        name: name.trim(),
        email: email.trim(),
        password,
        plan: planCode,
      };
      if (!useAirwallex) {
        body.preferredPaymentMethod = "card";
      }

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || t("errCheckout"));
        setLoading(false);
        return;
      }
      if (data.url) {
        window.location.href = data.url;
      } else {
        setError(t("errNoUrl"));
        setLoading(false);
      }
    } catch (err) {
      console.error(err);
      setError(t("errNetwork"));
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border">
        <div className="max-w-5xl mx-auto px-4 py-4 flex items-center justify-between gap-4">
          <Link
            href="/global"
            className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="w-4 h-4" /> {t("backToPlans")}
          </Link>
          <div className="flex items-center gap-3">
            <LanguageToggle />
            <span className="text-sm font-medium text-muted-foreground hidden sm:inline">{t("secureCheckout")}</span>
          </div>
        </div>
      </header>

      <div className="max-w-5xl mx-auto px-4 py-10 grid md:grid-cols-5 gap-8">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="md:col-span-3 rounded-2xl border border-border bg-card p-6 md:p-8"
        >
          <h1 className="text-2xl font-black mb-1">{t("checkoutTitle")}</h1>
          <p className="text-sm text-muted-foreground mb-6">{t("checkoutSubtitle")}</p>

          <div className="grid grid-cols-2 gap-3 mb-6">
            {(["starter", "full"] as const).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPlan(p)}
                className={`rounded-xl border-2 p-4 text-left transition-all ${
                  plan === p ? "border-primary bg-primary/5" : "border-border hover:border-primary/40"
                }`}
              >
                <div className="flex items-center gap-2 font-bold mb-1">
                  {p === "full" && <Crown className="w-4 h-4 text-primary" />}
                  {p === "starter" ? t("starter") : t("full")}
                </div>
                <div className="text-2xl font-black">${PLAN_PRICES[p]}</div>
                <div className="text-xs text-muted-foreground">{lang === "en" ? "USD · one-time" : "美元 · 一次性"}</div>
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-1.5">{t("fullName")}</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-4 py-3 rounded-lg border border-border bg-background focus:outline-none focus:border-primary"
                placeholder={t("fullNamePlaceholder")}
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1.5">{t("email")}</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-4 py-3 rounded-lg border border-border bg-background focus:outline-none focus:border-primary"
                placeholder={t("emailPlaceholder")}
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1.5">
                {t("password")} <span className="text-muted-foreground font-normal">{t("passwordHint")}</span>
              </label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-4 py-3 pr-12 rounded-lg border border-border bg-background focus:outline-none focus:border-primary"
                  placeholder="••••••••"
                  required
                  minLength={6}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <p className="text-xs text-muted-foreground mt-1.5">{t("passwordHelper")}</p>
            </div>

            <div className="pt-2">
              <label className="block text-sm font-medium mb-2">{t("paymentMethodLabel")}</label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {methods.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setMethod(m.id)}
                    className={`rounded-xl border-2 p-3 text-left flex items-start gap-2.5 transition-all ${
                      method === m.id
                        ? "border-primary bg-primary/5"
                        : "border-border hover:border-primary/40"
                    }`}
                  >
                    <m.icon className="w-5 h-5 text-primary shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <div className="font-bold text-sm leading-tight">{m.label}</div>
                      <div className="text-xs text-muted-foreground mt-0.5">{m.desc}</div>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {error && (
              <div className="rounded-lg bg-destructive/10 text-destructive text-sm px-4 py-3">{error}</div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-gradient-to-r from-primary to-accent text-white font-bold py-4 rounded-xl hover:shadow-lg hover:shadow-primary/30 transition-all disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" /> {t("redirecting")}
                </>
              ) : (
                <>
                  <Sparkles className="w-5 h-5" /> {t("payButton")} · ${planPrice}
                </>
              )}
            </button>

            <p className="text-xs text-muted-foreground text-center flex items-center justify-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5" /> {t("securedBy")}
            </p>
          </form>
          <aside className="mt-5 rounded-xl border border-border bg-muted/30 p-4 text-sm space-y-2">
            <h2 className="font-bold">{lang === "zh" ? "實體課（選購，另外報名）" : "Optional in-person classes — separate booking"}</h2>
            <p className="text-muted-foreground">{lang === "zh"
              ? "請先完成線上課程購買，再以學員帳號登入實體課報名頁，選擇已開放的梯次。實體課以新台幣（TWD）另外收費，不包含在本頁美元訂單中；購買線上課程不會自動保留實體課名額。"
              : "Complete your online course purchase first, then sign in to choose an open in-person class. In-person fees are charged separately in TWD, not included in this USD order. Buying the online course does not reserve a seat."}</p>
            <a href="/physical-class?courseSlug=vibecoding" className="inline-block font-semibold text-primary underline">
              {lang === "zh" ? "已完成線上購課？前往實體課報名" : "Already enrolled online? Book an in-person class"}
            </a>
          </aside>
        </motion.div>

        <div className="md:col-span-2">
          <div className="rounded-2xl border border-border bg-card p-6 sticky top-6">
            <div className="text-sm text-muted-foreground mb-1">{t("orderSummary")}</div>
            <div className="flex items-baseline justify-between mb-4">
              <h2 className="text-xl font-black">{planLabel}</h2>
              <div className="text-2xl font-black">${planPrice}</div>
            </div>
            <ul className="space-y-2 text-sm border-t border-border pt-4">
              {planFeatures.map((f) => (
                <li key={f} className="flex gap-2">
                  <Check className="w-4 h-4 text-primary shrink-0 mt-0.5" /> {f}
                </li>
              ))}
            </ul>
            <div className="border-t border-border mt-4 pt-4 flex items-baseline justify-between">
              <span className="font-bold">{t("totalToday")}</span>
              <span className="text-2xl font-black">${planPrice} <span className="text-sm font-medium text-muted-foreground">USD</span></span>
            </div>
          </div>
        </div>
      </div>

      {showContactModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={() => setShowContactModal(false)}>
          <div className="bg-card rounded-2xl border border-border max-w-md w-full p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                <Smartphone className="w-5 h-5 text-primary" />
              </div>
              <h3 className="text-lg font-black">{t("contactModalTitle")}</h3>
            </div>
            <p className="text-sm text-muted-foreground mb-5 leading-relaxed">{t("contactModalDesc")}</p>
            <div className="flex flex-col gap-2.5">
              <a
                href={`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(
                  (method === "alipay_contact" ? "支付寶" : "微信") +
                  ` 付款 | ${planLabel} $${planPrice} USD | 姓名：${name.trim()} | Email：${email.trim()}`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full bg-gradient-to-r from-primary to-accent text-white font-bold py-3 rounded-xl text-center hover:shadow-lg transition-all"
              >
                {t("contactModalCta")}
              </a>
              <button
                type="button"
                onClick={() => setShowContactModal(false)}
                className="w-full border border-border font-medium py-3 rounded-xl hover:bg-muted/40 transition-all"
              >
                {t("contactModalCancel")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
