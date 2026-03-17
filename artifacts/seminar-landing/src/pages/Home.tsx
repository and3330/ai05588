import { Navbar } from "../components/Navbar";
import { HeroSection } from "../components/HeroSection";
import { PainPointsSection } from "../components/PainPointsSection";
import { AnalysisSection } from "../components/AnalysisSection";
import { AILevelsSection } from "../components/AILevelsSection";
import { CoursePreviewSection } from "../components/CoursePreviewSection";
import { ToolsSection } from "../components/ToolsSection";
import { SavingsSection } from "../components/SavingsSection";
import { TargetAudienceSection } from "../components/TargetAudienceSection";
import { InstructorSection } from "../components/InstructorSection";
import { PortfolioSection } from "../components/PortfolioSection";
import { TestimonialsSection } from "../components/TestimonialsSection";
import { TakeawaysSection } from "../components/TakeawaysSection";
import { HowToStartSection } from "../components/HowToStartSection";
import { RegisterSection } from "../components/RegisterSection";
import { Footer } from "../components/Footer";

export default function Home() {
  return (
    <div className="min-h-screen bg-background text-foreground selection:bg-primary/30 selection:text-primary-foreground">
      <Navbar />
      <main>
        <HeroSection />
        <PainPointsSection />
        <AnalysisSection />
        <AILevelsSection />
        <CoursePreviewSection />
        <ToolsSection />
        <SavingsSection />
        <TargetAudienceSection />
        <InstructorSection />
        <PortfolioSection />
        <TestimonialsSection />
        <TakeawaysSection />
        <HowToStartSection />
        <RegisterSection />
      </main>
      <Footer />
    </div>
  );
}
