import { Link } from "wouter";
import { motion } from "framer-motion";
import {
  Check, Crown, Sparkles, ArrowRight, Globe, Users, Zap, BookOpen, MessageCircle, Shield,
  Lock, Lightbulb, Target, TrendingUp, Quote, Star,
} from "lucide-react";
import { useLang } from "../lib/i18n";
import { LanguageToggle } from "../components/LanguageToggle";

function PricingCard({
  tier,
  price,
  title,
  tagline,
  features,
  badge,
  highlighted,
  ctaLabel,
}: {
  tier: "starter" | "full";
  price: number;
  title: string;
  tagline: string;
  features: string[];
  badge?: string;
  highlighted?: boolean;
  ctaLabel: string;
}) {
  const { lang } = useLang();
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
        <div className="absolute -top-4 left-1/2 -translate-x-1/2 bg-gradient-to-r from-primary to-accent text-white px-4 py-1 rounded-full text-xs font-bold uppercase tracking-wider whitespace-nowrap">
          {badge}
        </div>
      )}
      <div className="mb-6">
        <h3 className="text-2xl font-black text-foreground mb-1">{title}</h3>
        <p className="text-sm text-muted-foreground">{tagline}</p>
      </div>
      <div className="mb-6">
        <span className="text-5xl font-black text-foreground">${price}</span>
        <span className="text-muted-foreground ml-2 text-sm">
          {lang === "en" ? "USD · one-time" : "美元 · 一次性付款"}
        </span>
      </div>
      <ul className="space-y-3 mb-8 flex-1">
        {features.map((f) => (
          <li key={f} className="flex items-start gap-3 text-sm">
            <Check className="w-5 h-5 text-primary shrink-0 mt-0.5" />
            <span>{f}</span>
          </li>
        ))}
      </ul>
      <Link
        href={`/global/checkout?plan=${tier}`}
        className={`block w-full text-center font-bold py-4 rounded-xl transition-all ${
          highlighted
            ? "bg-gradient-to-r from-primary to-accent text-white hover:shadow-lg hover:shadow-primary/30"
            : "bg-foreground text-background hover:opacity-90"
        }`}
      >
        {ctaLabel} <ArrowRight className="inline w-4 h-4 ml-1" />
      </Link>
    </motion.div>
  );
}

export default function Global() {
  const { t, lang } = useLang();

  const benefits = [
    { icon: BookOpen, title: t("benefitNonCoder"), text: t("benefitNonCoderText") },
    { icon: Zap, title: t("benefitTools"), text: t("benefitToolsText") },
    { icon: Users, title: t("benefitCommunity"), text: t("benefitCommunityText") },
  ];

  const pains = [
    { icon: Lightbulb, title: t("pain1"), text: t("pain1Text") },
    { icon: Lock, title: t("pain2"), text: t("pain2Text") },
    { icon: Target, title: t("pain3"), text: t("pain3Text") },
    { icon: TrendingUp, title: t("pain4"), text: t("pain4Text") },
  ];

  const lessons: { label: string; full?: boolean }[] = [
    { label: t("c1") },  { label: t("c2") },  { label: t("c3") },
    { label: t("c4") },  { label: t("c5") },  { label: t("c6") },
    { label: t("c7") },  { label: t("c8") },  { label: t("c9") },
    { label: t("c10") }, { label: t("c11") }, { label: t("c12") },
    { label: t("c13"), full: true }, { label: t("c14"), full: true },
    { label: t("c15"), full: true }, { label: t("c16"), full: true },
    { label: t("c17"), full: true },
  ];

  const outcomes = [t("outcome1"), t("outcome2"), t("outcome3"), t("outcome4")];

  const testimonials = [
    { quote: t("testimonial1Quote"), author: t("testimonial1Author") },
    { quote: t("testimonial2Quote"), author: t("testimonial2Author") },
    { quote: t("testimonial3Quote"), author: t("testimonial3Author") },
  ];

  const starterFeatures = [t("starter1"), t("starter2"), t("starter3"), t("starter4"), t("starter5")];
  const fullFeatures = [t("full1"), t("full2"), t("full3"), t("full4"), t("full5"), t("full6"), t("full7")];

  const faqs = [
    { q: t("faq1Q"), a: t("faq1A") },
    { q: t("faq2Q"), a: t("faq2A") },
    { q: t("faq3Q"), a: t("faq3A") },
    { q: t("faq4Q"), a: t("faq4A") },
    { q: t("faq5Q"), a: t("faq5A") },
  ];

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="absolute inset-0 -z-10 bg-gradient-to-b from-primary/5 via-background to-background pointer-events-none" />

      <header className="border-b border-border bg-background/70 backdrop-blur-sm sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 min-w-0">
            <Globe className="w-6 h-6 text-primary shrink-0" />
            <span className="font-black text-lg truncate">{t("brand")}</span>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <LanguageToggle />
            <a href="/student-portal/login" className="text-sm font-medium text-muted-foreground hover:text-foreground hidden sm:inline">
              {t("studentLogin")}
            </a>
          </div>
        </div>
      </header>

      {/* HERO */}
      <section className="max-w-5xl mx-auto px-4 pt-16 pb-12 text-center">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
        >
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-primary/10 text-primary text-sm font-medium mb-6">
            <Sparkles className="w-4 h-4" /> {t("heroBadge")}
          </div>
          <h1 className="text-4xl md:text-6xl font-black tracking-tight leading-tight mb-6">
            {t("heroTitle1")}
            <span className="bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
              {t("heroTitleHighlight")}
            </span>
            {t("heroTitle2")}
          </h1>
          <p className="text-lg md:text-xl text-muted-foreground max-w-3xl mx-auto leading-relaxed mb-8">
            {t("heroSubtitle")}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <a
              href="#pricing"
              className="inline-flex items-center gap-2 px-7 py-3.5 rounded-xl bg-gradient-to-r from-primary to-accent text-white font-bold hover:shadow-lg hover:shadow-primary/30 transition-all"
            >
              {t("heroCtaPrimary")} <ArrowRight className="w-4 h-4" />
            </a>
          </div>
        </motion.div>
      </section>

      {/* BENEFITS */}
      <section className="max-w-5xl mx-auto px-4 grid md:grid-cols-3 gap-6 py-8">
        {benefits.map((b) => (
          <div key={b.title} className="rounded-xl border border-border bg-card p-6">
            <b.icon className="w-8 h-8 text-primary mb-3" />
            <h3 className="font-bold text-lg mb-2">{b.title}</h3>
            <p className="text-sm text-muted-foreground">{b.text}</p>
          </div>
        ))}
      </section>

      {/* PAIN POINTS */}
      <section className="max-w-5xl mx-auto px-4 py-20">
        <div className="text-center mb-12">
          <h2 className="text-3xl md:text-4xl font-black mb-3">{t("painTitle")}</h2>
          <p className="text-muted-foreground">{t("painSubtitle")}</p>
        </div>
        <div className="grid md:grid-cols-2 gap-5">
          {pains.map((p) => (
            <div key={p.title} className="rounded-xl border border-border bg-card p-6 flex gap-4">
              <p.icon className="w-8 h-8 text-primary shrink-0" />
              <div>
                <h3 className="font-bold mb-1.5">{p.title}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">{p.text}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* TRUTH / WHY NOW */}
      <section className="bg-muted/30 border-y border-border">
        <div className="max-w-3xl mx-auto px-4 py-20 text-center">
          <h2 className="text-3xl md:text-4xl font-black mb-6">{t("truthTitle")}</h2>
          <p className="text-base md:text-lg text-muted-foreground leading-relaxed">{t("truthBody")}</p>
        </div>
      </section>

      {/* CURRICULUM */}
      <section className="max-w-5xl mx-auto px-4 py-20">
        <div className="text-center mb-12">
          <h2 className="text-3xl md:text-4xl font-black mb-3">{t("curriculumTitle")}</h2>
          <p className="text-muted-foreground">{t("curriculumSubtitle")}</p>
        </div>
        <div className="grid sm:grid-cols-2 gap-3">
          {lessons.map((lesson, i) => (
            <div
              key={i}
              className={`rounded-lg border p-4 flex items-center gap-3 ${
                lesson.full ? "border-primary/40 bg-primary/5" : "border-border bg-card"
              }`}
            >
              <div className="w-8 h-8 rounded-full bg-primary/10 text-primary font-bold text-sm flex items-center justify-center shrink-0">
                {i + 1}
              </div>
              <div className="flex-1 text-sm font-medium">{lesson.label}</div>
              {lesson.full && (
                <span className="text-[10px] font-bold uppercase tracking-wide text-primary bg-primary/15 px-2 py-0.5 rounded-full whitespace-nowrap">
                  {t("fullOnly")}
                </span>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* OUTCOMES */}
      <section className="max-w-5xl mx-auto px-4 py-20">
        <div className="text-center mb-12">
          <h2 className="text-3xl md:text-4xl font-black mb-3">{t("outcomesTitle")}</h2>
          <p className="text-muted-foreground">{t("outcomesSubtitle")}</p>
        </div>
        <div className="grid sm:grid-cols-2 gap-4">
          {outcomes.map((o) => (
            <div key={o} className="rounded-xl border border-border bg-card p-5 flex items-start gap-3">
              <Star className="w-5 h-5 text-primary shrink-0 mt-0.5" />
              <span className="text-sm font-medium">{o}</span>
            </div>
          ))}
        </div>
      </section>

      {/* TESTIMONIALS */}
      <section className="bg-muted/30 border-y border-border">
        <div className="max-w-5xl mx-auto px-4 py-20">
          <h2 className="text-3xl md:text-4xl font-black text-center mb-12">{t("testimonialsTitle")}</h2>
          <div className="grid md:grid-cols-3 gap-5">
            {testimonials.map((tt) => (
              <div key={tt.author} className="rounded-xl border border-border bg-card p-6">
                <Quote className="w-6 h-6 text-primary mb-3" />
                <p className="text-sm leading-relaxed mb-4">{tt.quote}</p>
                <div className="text-xs text-muted-foreground font-medium">— {tt.author}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* INSTRUCTOR */}
      <section className="max-w-3xl mx-auto px-4 py-20 text-center">
        <h2 className="text-3xl md:text-4xl font-black mb-6">{t("instructorTitle")}</h2>
        <p className="text-base md:text-lg text-muted-foreground leading-relaxed">{t("instructorBio")}</p>
      </section>

      {/* PRICING */}
      <section id="pricing" className="max-w-5xl mx-auto px-4 py-20">
        <div className="text-center mb-12">
          <h2 className="text-3xl md:text-4xl font-black mb-3">{t("pricingTitle")}</h2>
          <p className="text-muted-foreground">{t("pricingSubtitle")}</p>
        </div>
        <div className="grid md:grid-cols-2 gap-8 mt-8">
          <PricingCard
            tier="starter"
            price={99}
            title={t("starter")}
            tagline={t("starterTagline")}
            features={starterFeatures}
            ctaLabel={t("starterCta")}
          />
          <PricingCard
            tier="full"
            price={200}
            title={t("full")}
            tagline={t("fullTagline")}
            features={fullFeatures}
            badge={t("bestValue")}
            highlighted
            ctaLabel={t("fullCta")}
          />
        </div>
        <p className="text-center text-sm text-muted-foreground mt-8 px-2">
          <Shield className="inline w-4 h-4 mr-1" /> {t("paymentNote")}
        </p>
      </section>

      {/* FAQ */}
      <section className="max-w-3xl mx-auto px-4 py-20">
        <h2 className="text-3xl font-black text-center mb-10">{t("faqTitle")}</h2>
        <div className="space-y-5">
          {faqs.map((item) => (
            <div key={item.q} className="rounded-xl border border-border bg-card p-6">
              <h3 className="font-bold mb-2 flex items-start gap-2">
                <MessageCircle className="w-5 h-5 text-primary shrink-0 mt-0.5" /> {item.q}
              </h3>
              <p className="text-sm text-muted-foreground leading-relaxed pl-7">{item.a}</p>
            </div>
          ))}
        </div>
      </section>

      {/* FINAL CTA */}
      <section className="max-w-3xl mx-auto px-4 py-20 text-center">
        <Crown className="w-12 h-12 text-primary mx-auto mb-4" />
        <h2 className="text-3xl md:text-4xl font-black mb-4">{t("finalCtaTitle")}</h2>
        <p className="text-muted-foreground mb-8">{t("finalCtaSubtitle")}</p>
        <Link
          href="/global/checkout?plan=full"
          className="inline-flex items-center gap-2 px-8 py-4 rounded-xl bg-gradient-to-r from-primary to-accent text-white font-bold hover:shadow-lg hover:shadow-primary/30 transition-all"
        >
          {t("finalCtaButton")} <ArrowRight className="w-5 h-5" />
        </Link>
      </section>

      <footer className="border-t border-border py-8 text-center text-sm text-muted-foreground">
        {t("footer")}
      </footer>

      {/* hidden marker for lang debugging */}
      <span className="sr-only" data-lang={lang} />
    </div>
  );
}
