import { Link } from "wouter";
import { motion } from "framer-motion";
import { Check, Crown, Sparkles, ArrowRight, Globe, Users, Zap, BookOpen, MessageCircle, Shield } from "lucide-react";

const STARTER_FEATURES = [
  "Lessons 1 - 12 (foundation curriculum)",
  "Private student community",
  "Template library access",
  "100 AI credits to start",
  "Lifetime access & future updates",
];

const FULL_FEATURES = [
  "All lessons (full curriculum)",
  "Private student community",
  "Template library access",
  "500 AI credits to start",
  "1-on-1 mentorship sessions",
  "Free 30-min strategy consultation",
  "Lifetime access & future updates",
];

function PricingCard({
  tier,
  price,
  title,
  tagline,
  features,
  badge,
  highlighted,
}: {
  tier: "starter" | "full";
  price: number;
  title: string;
  tagline: string;
  features: string[];
  badge?: string;
  highlighted?: boolean;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.5 }}
      className={`relative rounded-2xl border-2 p-8 flex flex-col ${
        highlighted
          ? "border-primary bg-gradient-to-br from-primary/5 to-accent/5 shadow-2xl shadow-primary/20"
          : "border-border bg-card"
      }`}
    >
      {badge && (
        <div className="absolute -top-4 left-1/2 -translate-x-1/2 bg-gradient-to-r from-primary to-accent text-white px-4 py-1 rounded-full text-xs font-bold uppercase tracking-wider">
          {badge}
        </div>
      )}
      <div className="mb-6">
        <h3 className="text-2xl font-black text-foreground mb-1">{title}</h3>
        <p className="text-sm text-muted-foreground">{tagline}</p>
      </div>
      <div className="mb-6">
        <span className="text-5xl font-black text-foreground">${price}</span>
        <span className="text-muted-foreground ml-2">USD · one-time</span>
      </div>
      <ul className="space-y-3 mb-8 flex-1">
        {features.map((f) => (
          <li key={f} className="flex items-start gap-3 text-sm">
            <Check className="w-5 h-5 text-primary shrink-0 mt-0.5" />
            <span>{f}</span>
          </li>
        ))}
      </ul>
      <Link href={`/global/checkout?plan=${tier}`}>
        <a
          className={`block w-full text-center font-bold py-4 rounded-xl transition-all ${
            highlighted
              ? "bg-gradient-to-r from-primary to-accent text-white hover:shadow-lg hover:shadow-primary/30"
              : "bg-foreground text-background hover:opacity-90"
          }`}
        >
          {highlighted ? "Get Full Access" : "Start with Starter"} <ArrowRight className="inline w-4 h-4 ml-1" />
        </a>
      </Link>
    </motion.div>
  );
}

export default function Global() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="absolute inset-0 -z-10 bg-gradient-to-b from-primary/5 via-background to-background pointer-events-none" />

      <header className="border-b border-border bg-background/70 backdrop-blur-sm sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Globe className="w-6 h-6 text-primary" />
            <span className="font-black text-lg">Nocoding AI University</span>
          </div>
          <a href="/student-portal/login" className="text-sm font-medium text-muted-foreground hover:text-foreground">
            Student Login
          </a>
        </div>
      </header>

      <section className="max-w-5xl mx-auto px-4 pt-16 pb-12 text-center">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
        >
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-primary/10 text-primary text-sm font-medium mb-6">
            <Sparkles className="w-4 h-4" /> Now available worldwide
          </div>
          <h1 className="text-4xl md:text-6xl font-black tracking-tight leading-tight mb-6">
            Build your first <span className="bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">AI-powered business</span> — without writing code.
          </h1>
          <p className="text-lg md:text-xl text-muted-foreground max-w-3xl mx-auto leading-relaxed">
            Join thousands of students who've launched real products, websites, and revenue using AI tools and templates. Two simple plans. One global community. Lifetime access.
          </p>
        </motion.div>
      </section>

      <section className="max-w-5xl mx-auto px-4 grid md:grid-cols-3 gap-6 py-8">
        {[
          { icon: BookOpen, title: "Built for non-coders", text: "Step-by-step lessons. No prior tech experience needed." },
          { icon: Zap, title: "Real AI tools included", text: "Templates, prompts, and 100+ credits to start building today." },
          { icon: Users, title: "Active community", text: "Get answers fast from peers and mentors who've been there." },
        ].map((b) => (
          <div key={b.title} className="rounded-xl border border-border bg-card p-6">
            <b.icon className="w-8 h-8 text-primary mb-3" />
            <h3 className="font-bold text-lg mb-2">{b.title}</h3>
            <p className="text-sm text-muted-foreground">{b.text}</p>
          </div>
        ))}
      </section>

      <section id="pricing" className="max-w-5xl mx-auto px-4 py-16">
        <div className="text-center mb-12">
          <h2 className="text-3xl md:text-4xl font-black mb-3">Choose your plan</h2>
          <p className="text-muted-foreground">Start with Starter and upgrade anytime — pay only the $101 difference.</p>
        </div>
        <div className="grid md:grid-cols-2 gap-8 mt-8">
          <PricingCard
            tier="starter"
            price={99}
            title="Starter"
            tagline="Foundations + community"
            features={STARTER_FEATURES}
          />
          <PricingCard
            tier="full"
            price={200}
            title="Full"
            tagline="Everything + 1-on-1 mentorship"
            features={FULL_FEATURES}
            badge="Best value"
            highlighted
          />
        </div>
        <p className="text-center text-sm text-muted-foreground mt-8">
          <Shield className="inline w-4 h-4 mr-1" /> Secure checkout via Stripe · USD only · Instant access after payment
        </p>
      </section>

      <section className="max-w-3xl mx-auto px-4 py-16">
        <h2 className="text-3xl font-black text-center mb-10">Frequently asked questions</h2>
        <div className="space-y-6">
          {[
            {
              q: "What's the difference between Starter and Full?",
              a: "Starter unlocks the foundation lessons (1-12), the community, the template library, and 100 AI credits. Full includes the entire curriculum, 500 credits, and 1-on-1 mentorship + free strategy consultation.",
            },
            {
              q: "Can I upgrade later?",
              a: "Yes. From inside the student portal you can upgrade Starter to Full anytime by paying the $101 difference. You'll get +400 credits and instant access to all advanced lessons and mentorship.",
            },
            {
              q: "How long do I have access?",
              a: "Lifetime access. You also get all future updates to the curriculum at no extra cost.",
            },
            {
              q: "Do I need any coding experience?",
              a: "No. The course is built specifically for non-coders. We use AI tools, templates, and visual builders to ship real products.",
            },
            {
              q: "What payment methods do you accept?",
              a: "All major credit and debit cards, processed securely by Stripe in USD.",
            },
          ].map((item) => (
            <div key={item.q} className="rounded-xl border border-border bg-card p-6">
              <h3 className="font-bold mb-2 flex items-start gap-2">
                <MessageCircle className="w-5 h-5 text-primary shrink-0 mt-0.5" /> {item.q}
              </h3>
              <p className="text-sm text-muted-foreground leading-relaxed pl-7">{item.a}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="max-w-3xl mx-auto px-4 py-16 text-center">
        <Crown className="w-12 h-12 text-primary mx-auto mb-4" />
        <h2 className="text-3xl md:text-4xl font-black mb-4">Ready to build?</h2>
        <p className="text-muted-foreground mb-8">Pick a plan and get instant access to the portal.</p>
        <Link href="/global/checkout?plan=full">
          <a className="inline-flex items-center gap-2 px-8 py-4 rounded-xl bg-gradient-to-r from-primary to-accent text-white font-bold hover:shadow-lg hover:shadow-primary/30 transition-all">
            Get Full Access — $200 <ArrowRight className="w-5 h-5" />
          </a>
        </Link>
      </section>

      <footer className="border-t border-border py-8 text-center text-sm text-muted-foreground">
        © Nocoding AI University. All rights reserved.
      </footer>
    </div>
  );
}
