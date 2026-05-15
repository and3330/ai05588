import { useEffect } from "react";
import { Link } from "wouter";
import { Crown, Check, ArrowRight, Sparkles } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { getGetMeQueryKey } from "@workspace/api-client-react";

export default function UpgradeSuccess() {
  const qc = useQueryClient();
  useEffect(() => {
    qc.invalidateQueries({ queryKey: getGetMeQueryKey() });
  }, [qc]);

  return (
    <div className="max-w-2xl mx-auto px-4 py-16 text-center">
      <div className="w-20 h-20 rounded-full bg-gradient-to-br from-primary to-accent flex items-center justify-center mx-auto mb-6 shadow-lg shadow-primary/30">
        <Crown className="w-10 h-10 text-white" />
      </div>
      <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-bold uppercase tracking-wider mb-3">
        <Sparkles className="w-3.5 h-3.5" /> Welcome to Full
      </div>
      <h1 className="text-4xl font-black mb-3">You're now on the Full Plan!</h1>
      <p className="text-muted-foreground mb-8">
        All lessons, mentorship, and consultations are unlocked. We've added 400 credits to your balance.
      </p>

      <div className="rounded-2xl border border-border bg-card p-6 text-left mb-8">
        <h2 className="font-bold mb-3">What's now available:</h2>
        <ul className="space-y-2 text-sm">
          {[
            "All advanced lessons",
            "+400 AI credits",
            "1-on-1 mentorship",
            "Free 30-min strategy call",
          ].map((f) => (
            <li key={f} className="flex items-start gap-2">
              <Check className="w-4 h-4 text-primary shrink-0 mt-0.5" /> {f}
            </li>
          ))}
        </ul>
      </div>

      <div className="flex flex-col sm:flex-row gap-3 justify-center">
        <Link href="/dashboard">
          <a className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-primary to-accent text-white font-bold">
            Continue Learning <ArrowRight className="w-4 h-4" />
          </a>
        </Link>
        <Link href="/consultation">
          <a className="inline-flex items-center gap-2 px-6 py-3 rounded-xl border border-border font-bold">
            Book your free consultation
          </a>
        </Link>
      </div>
    </div>
  );
}
