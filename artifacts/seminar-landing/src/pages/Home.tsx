import { Navbar } from "../components/Navbar";
import { HeroSection } from "../components/HeroSection";
import { TargetAudienceSection } from "../components/TargetAudienceSection";
import { PainPointsSection } from "../components/PainPointsSection";
import { AILevelsSection } from "../components/AILevelsSection";
import { CoursePreviewSection } from "../components/CoursePreviewSection";
import { ToolsSection } from "../components/ToolsSection";
import { CurriculumSection } from "../components/CurriculumSection";
import { SavingsSection } from "../components/SavingsSection";
import { InstructorSection } from "../components/InstructorSection";
import { PortfolioSection } from "../components/PortfolioSection";
import { TestimonialsSection } from "../components/TestimonialsSection";
import { TakeawaysSection } from "../components/TakeawaysSection";
import { HowToStartSection } from "../components/HowToStartSection";
import { RegisterSection } from "../components/RegisterSection";
import { FAQSection } from "../components/FAQSection";
import { Footer } from "../components/Footer";

export default function Home() {
  return (
    <div className="min-h-screen bg-background text-foreground selection:bg-primary/30 selection:text-primary-foreground">
      <Navbar />
      <main>
        <HeroSection />
        <TargetAudienceSection />
        <PainPointsSection />
        <AILevelsSection />
        <CoursePreviewSection />
        <ToolsSection />
        <SavingsSection />
        <InstructorSection />
        <PortfolioSection />
        <TestimonialsSection />
        <TakeawaysSection />
        <CurriculumSection />
        <RegisterSection />
        <HowToStartSection />
        <FAQSection />
      </main>
      <Footer />
    </div>
  );
}
