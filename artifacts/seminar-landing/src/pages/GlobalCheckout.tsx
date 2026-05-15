import { useState, useEffect } from "react";
import { Link } from "wouter";
import { motion } from "framer-motion";
import { Loader2, ShieldCheck, ArrowLeft, Check, Eye, EyeOff, Crown, Sparkles } from "lucide-react";

const PLANS = {
  starter: {
    label: "Starter Plan",
    price: 99,
    features: [
      "Lessons 1 - 12",
      "Private community",
      "Template library",
      "100 AI credits",
    ],
  },
  full: {
    label: "Full Plan",
    price: 200,
    features: [
      "All lessons",
      "Private community",
      "Template library",
      "500 AI credits",
      "1-on-1 mentorship",
      "Free strategy call",
    ],
  },
};

function getApiBase() {
  return import.meta.env.VITE_API_BASE_URL || "/api";
}

export default function GlobalCheckout() {
  const params = new URLSearchParams(window.location.search);
  const planParam = params.get("plan") === "starter" ? "starter" : "full";
  const [plan, setPlan] = useState<"starter" | "full">(planParam);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const np = new URLSearchParams(window.location.search).get("plan");
    if (np === "starter" || np === "full") setPlan(np);
  }, []);

  const planInfo = PLANS[plan];

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!name.trim() || !email.trim()) {
      setError("Please enter your name and email.");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }

    setLoading(true);
    try {
      const apiBase = getApiBase();
      const res = await fetch(`${apiBase}/stripe/landing-checkout`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          password,
          plan: plan === "starter" ? "global-starter" : "global-full",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || "Could not start checkout.");
        setLoading(false);
        return;
      }
      if (data.url) {
        window.location.href = data.url;
      } else {
        setError("No checkout URL returned. Please try again.");
        setLoading(false);
      }
    } catch (err) {
      console.error(err);
      setError("Network error. Please try again.");
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border">
        <div className="max-w-5xl mx-auto px-4 py-4 flex items-center justify-between">
          <Link href="/global">
            <a className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
              <ArrowLeft className="w-4 h-4" /> Back to plans
            </a>
          </Link>
          <span className="text-sm font-medium text-muted-foreground">Secure checkout</span>
        </div>
      </header>

      <div className="max-w-5xl mx-auto px-4 py-10 grid md:grid-cols-5 gap-8">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="md:col-span-3 rounded-2xl border border-border bg-card p-6 md:p-8"
        >
          <h1 className="text-2xl font-black mb-1">Create your account</h1>
          <p className="text-sm text-muted-foreground mb-6">
            We'll create your student account and take you to Stripe to complete payment.
          </p>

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
                  {PLANS[p].label}
                </div>
                <div className="text-2xl font-black">${PLANS[p].price}</div>
                <div className="text-xs text-muted-foreground">USD · one-time</div>
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-1.5">Full name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-4 py-3 rounded-lg border border-border bg-background focus:outline-none focus:border-primary"
                placeholder="Your name"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1.5">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-4 py-3 rounded-lg border border-border bg-background focus:outline-none focus:border-primary"
                placeholder="you@example.com"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1.5">
                Create a password <span className="text-muted-foreground font-normal">(min 6 chars)</span>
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
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <p className="text-xs text-muted-foreground mt-1.5">
                You'll use this to log in to your student portal.
              </p>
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
                  <Loader2 className="w-5 h-5 animate-spin" /> Redirecting to Stripe…
                </>
              ) : (
                <>
                  <Sparkles className="w-5 h-5" /> Pay ${planInfo.price} & Get Access
                </>
              )}
            </button>

            <p className="text-xs text-muted-foreground text-center flex items-center justify-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5" /> Secured by Stripe · No charges until you confirm
            </p>
          </form>
        </motion.div>

        <div className="md:col-span-2">
          <div className="rounded-2xl border border-border bg-card p-6 sticky top-6">
            <div className="text-sm text-muted-foreground mb-1">Order summary</div>
            <div className="flex items-baseline justify-between mb-4">
              <h2 className="text-xl font-black">{planInfo.label}</h2>
              <div className="text-2xl font-black">${planInfo.price}</div>
            </div>
            <ul className="space-y-2 text-sm border-t border-border pt-4">
              {planInfo.features.map((f) => (
                <li key={f} className="flex gap-2">
                  <Check className="w-4 h-4 text-primary shrink-0 mt-0.5" /> {f}
                </li>
              ))}
            </ul>
            <div className="border-t border-border mt-4 pt-4 flex items-baseline justify-between">
              <span className="font-bold">Total today</span>
              <span className="text-2xl font-black">${planInfo.price} <span className="text-sm font-medium text-muted-foreground">USD</span></span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
