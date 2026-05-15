import { useState } from "react";
import { Crown, Check, Loader2, ArrowRight, Sparkles, Lock, MessageCircle } from "lucide-react";
import { useGetMe } from "@workspace/api-client-react";
import { Link } from "wouter";

const FULL_UNLOCKS = [
  "All advanced lessons (full curriculum)",
  "+400 AI credits added to your balance",
  "1-on-1 mentorship sessions",
  "Free 30-minute strategy consultation",
  "Priority access to future modules",
];

export default function UpgradePage() {
  const { data: user, isLoading } = useGetMe();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-32">
        <Loader2 className="w-8 h-8 text-primary animate-spin" />
      </div>
    );
  }

  const tier = user?.courseTier;

  async function handleUpgrade() {
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/stripe/upgrade-to-full", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || "Could not start upgrade.");
        setSubmitting(false);
        return;
      }
      if (data.url) {
        window.location.href = data.url;
      } else {
        setError("No checkout URL. Please try again.");
        setSubmitting(false);
      }
    } catch (err) {
      console.error(err);
      setError("Network error.");
      setSubmitting(false);
    }
  }

  if (tier === "full") {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center">
        <Crown className="w-12 h-12 text-primary mx-auto mb-4" />
        <h1 className="text-3xl font-black mb-2">You're already on the Full Plan</h1>
        <p className="text-muted-foreground mb-6">All lessons, mentorship, and consultations are unlocked.</p>
        <Link href="/dashboard">
          <a className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-primary text-white font-bold">
            Go to Dashboard <ArrowRight className="w-4 h-4" />
          </a>
        </Link>
      </div>
    );
  }

  if (tier !== "starter") {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center">
        <Lock className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
        <h1 className="text-2xl font-black mb-2">Upgrade not available</h1>
        <p className="text-muted-foreground">This upgrade is for Starter Plan members. Please contact support if you think this is an error.</p>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-10">
      <div className="text-center mb-10">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-bold uppercase tracking-wider mb-4">
          <Sparkles className="w-3.5 h-3.5" /> Starter → Full upgrade
        </div>
        <h1 className="text-4xl font-black mb-3">Unlock the Full Plan</h1>
        <p className="text-muted-foreground">Pay only the difference. Lifetime access. Instant unlock.</p>
      </div>

      <div className="rounded-2xl border-2 border-primary bg-gradient-to-br from-primary/5 to-accent/5 p-8 shadow-xl">
        <div className="flex items-baseline justify-between mb-2">
          <h2 className="text-2xl font-black">Upgrade to Full</h2>
          <div>
            <span className="text-5xl font-black">$101</span>
            <span className="text-muted-foreground ml-2">USD · one-time</span>
          </div>
        </div>
        <p className="text-sm text-muted-foreground mb-6">
          You paid $99 for Starter — pay just $101 more to access everything in the $200 Full Plan.
        </p>

        <h3 className="font-bold mb-3">What you'll unlock:</h3>
        <ul className="space-y-3 mb-8">
          {FULL_UNLOCKS.map((f) => (
            <li key={f} className="flex items-start gap-3 text-sm">
              <Check className="w-5 h-5 text-primary shrink-0 mt-0.5" />
              <span>{f}</span>
            </li>
          ))}
        </ul>

        {error && (
          <div className="rounded-lg bg-destructive/10 text-destructive text-sm px-4 py-3 mb-4">{error}</div>
        )}

        <button
          onClick={handleUpgrade}
          disabled={submitting}
          className="w-full bg-gradient-to-r from-primary to-accent text-white font-bold py-4 rounded-xl hover:shadow-lg hover:shadow-primary/30 transition-all disabled:opacity-60 flex items-center justify-center gap-2"
        >
          {submitting ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin" /> Redirecting to Stripe…
            </>
          ) : (
            <>
              <Crown className="w-5 h-5" /> Upgrade Now — $101 USD
            </>
          )}
        </button>
      </div>

      <div className="mt-8 rounded-xl border border-border bg-card p-5 text-sm text-muted-foreground flex items-start gap-3">
        <MessageCircle className="w-5 h-5 text-primary shrink-0 mt-0.5" />
        <div>
          Have questions before upgrading? Reach out in the community or via support — we'll help you decide if Full is the right fit.
        </div>
      </div>
    </div>
  );
}
