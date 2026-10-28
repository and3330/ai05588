import { useEffect } from "react";
import { PhysicalClassesHero, PhysicalClassesStory, PhysicalClassesFloatingNav, FloatingNavSpacer, PhysicalClassesRegisterCard } from "../components/PhysicalClassesSales";
import { PhysicalClassesBanner } from "../components/PhysicalClassesBanner";
import { Navbar } from "../components/Navbar";

// Same layout as Home: banner on top, course content left, sticky registration info right.
// Registration (cohorts, prices, payment) lives at /physical-classes/register.
// Note: no overflow-hidden/auto on any ancestor of the sticky aside (pc-root uses overflow-x: clip, which keeps sticky working).
export default function PhysicalClasses() {
  useEffect(() => {
    document.title = "AI員工印鈔術｜一人指揮 AI 大軍，從埋頭苦幹到帶隊開賺！ — AI大學|AI University";
    if (window.location.hash) {
      const el = document.getElementById(window.location.hash.slice(1));
      if (el) requestAnimationFrame(() => el.scrollIntoView());
    }
  }, []);
  return <div className="pc-root [--price-banner-h:0px] bg-[hsl(36_40%_96%)] text-[hsl(240_20%_12%)]">
    <Navbar />
    <main className="min-h-[100dvh] scroll-smooth pt-[84px]">
    <PhysicalClassesBanner />
    <div className="mx-auto max-w-[1400px] lg:px-8">
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-10 lg:items-stretch">
        <div className="min-w-0" data-testid="pc-course-content">
          <PhysicalClassesHero />
          <PhysicalClassesStory />
        </div>
        <aside className="min-w-0 px-5 pb-6 lg:px-0 lg:pt-10" data-testid="pc-registration-sidebar" aria-label="課程報名資訊">
          <div className="lg:sticky lg:top-24 lg:max-h-[calc(100vh-12rem)] lg:overflow-y-auto">
            <PhysicalClassesRegisterCard />
          </div>
        </aside>
      </div>
    </div>
    <FloatingNavSpacer />
    <PhysicalClassesFloatingNav />
    </main>
  </div>;
}
