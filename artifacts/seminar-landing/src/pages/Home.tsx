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
import { RegisterSection } from "../components/RegisterSection";
import { FAQSection } from "../components/FAQSection";
import { OutsourcingSection } from "../components/OutsourcingSection";
import { LineCtaSection } from "../components/LineCtaSection";
import { Footer } from "../components/Footer";

export default function Home() {
  return (
    <div className="min-h-screen bg-background text-foreground selection:bg-primary/30 selection:text-primary-foreground">
      <Navbar />
      <main>
        <HeroSection />
        <TargetAudienceSection />
        <CareerPainPointsSection />
        <NoPersonaSection />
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
        <PricingSection />
        <GuaranteeSection />
        <RegisterSection />
        <FAQSection />
        <OutsourcingSection />
        <LineCtaSection />
      </main>
      <Footer />
    </div>
  );
}
