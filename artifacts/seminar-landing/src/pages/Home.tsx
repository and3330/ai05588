import { Navbar } from "../components/Navbar";
import { HeroSection } from "../components/HeroSection";
import { TargetAudienceSection } from "../components/TargetAudienceSection";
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
import { LineCtaSection } from "../components/LineCtaSection";
import { Footer } from "../components/Footer";

export default function Home() {
  return (
    <div className="min-h-screen bg-background text-foreground selection:bg-primary/30 selection:text-primary-foreground">
      <Navbar />
      <main>
        {/* 1. 品牌宣言 */}
        <HeroSection />
        <VimeoSection />
        {/* 2. 問題問答 → 解決痛點 */}
        <MarketTruthSection />
        <FAQSection />
        {/* 3. 比較評比 */}
        <ComparisonSection />
        {/* 4. 適用族群 */}
        <TargetAudienceSection />
        {/* 5. 產品相關：規格、情境、拆解 */}
        <CoursePreviewSection />
        <CurriculumSection />
        <PortfolioSection />
        {/* 6. 信任感：權威代言、口碑推薦、認證、保證 */}
        <InstructorSection />
        <MediaCoverageSection />
        <StudentOutcomesSection />
        <ExclusiveResourcesSection />
        <TestimonialsSection />
        <GuaranteeSection />
        {/* 7. CTA：產品組合、優惠、行動指引 */}
        <PricingSection />
        <RegisterSection />
        <LineCtaSection />
      </main>
      <Footer />
    </div>
  );
}
