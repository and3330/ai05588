import { useEffect, useRef } from "react";
import { Navbar } from "../components/Navbar";
import { HeroSection } from "../components/HeroSection";
import { TargetAudienceSection } from "../components/TargetAudienceSection";
import { CareerPainPointsSection } from "../components/CareerPainPointsSection";
import { NoPersonaSection } from "../components/NoPersonaSection";
import { VimeoSection } from "../components/VimeoSection";
import { MarketTruthSection } from "../components/MarketTruthSection";
import { CoursePreviewSection } from "../components/CoursePreviewSection";
import { InstructorSection } from "../components/InstructorSection";
import { MediaCoverageSection } from "../components/MediaCoverageSection";
import { PortfolioSection } from "../components/PortfolioSection";
import { TestimonialsSection } from "../components/TestimonialsSection";
import { StudentOutcomesSection } from "../components/StudentOutcomesSection";
import { CurriculumSection } from "../components/CurriculumSection";
import { ExclusiveResourcesSection } from "../components/ExclusiveResourcesSection";
import { ComparisonSection } from "../components/ComparisonSection";
import { PricingSection } from "../components/PricingSection";
import { GuaranteeSection } from "../components/GuaranteeSection";
import { BuyCtaSection } from "../components/BuyCtaSection";
import { FAQSection } from "../components/FAQSection";
import { LineCtaSection } from "../components/LineCtaSection";
import { Footer } from "../components/Footer";
import { tracking } from "../lib/tracking";
import { PhilosophySection } from "../components/PhilosophySection";
import { SocialProofToast } from "../components/SocialProofToast";
import { BuyFloatingBar } from "../components/BuyFloatingBar";

export default function Buy() {
  const mainRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const thresholds = [25, 50, 75, 100];
    const fired = new Set<number>();

    function onScroll() {
      const docH = document.documentElement.scrollHeight - window.innerHeight;
      if (docH <= 0) return;
      const pct = Math.round((window.scrollY / docH) * 100);
      for (const t of thresholds) {
        if (pct >= t && !fired.has(t)) {
          fired.add(t);
          tracking.scrollDepth(t);
        }
      }
    }

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <div className="min-h-screen bg-background text-foreground selection:bg-primary/30 selection:text-primary-foreground">
      <Navbar />
      <main ref={mainRef} className="pb-24">
        <HeroSection />
        <TargetAudienceSection />
        <CareerPainPointsSection />
        <NoPersonaSection />
        <PhilosophySection />
        <VimeoSection />
        <MarketTruthSection />
        <CoursePreviewSection />
        <InstructorSection />
        <MediaCoverageSection />
        <PortfolioSection />
        <StudentOutcomesSection />
        <CurriculumSection />
        <ExclusiveResourcesSection />
        <TestimonialsSection />
        <ComparisonSection />
        <PricingSection mode="buy" />
        <GuaranteeSection />
        <BuyCtaSection />
        <FAQSection mode="buy" />
        <LineCtaSection />
      </main>
      <Footer />
      <SocialProofToast action="購買課程" />
      <BuyFloatingBar />
    </div>
  );
}
