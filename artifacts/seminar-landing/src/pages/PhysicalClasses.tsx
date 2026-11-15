import { useEffect } from "react";
import { PhysicalClassesHero, PhysicalClassesStory, PhysicalClassesFloatingNav, FloatingNavSpacer, PhysicalClassesRegisterCard } from "../components/PhysicalClassesSales";
import { PhysicalClassesBanner } from "../components/PhysicalClassesBanner";
import { Navbar } from "../components/Navbar";
import { staffPixel } from "../lib/staffPixel";

// Same layout as Home: banner on top, course content left, sticky registration info right.
// Registration (cohorts, prices, payment) lives at /physical-classes/register.
// Note: no overflow-hidden/auto on any ancestor of the sticky aside (pc-root uses overflow-x: clip, which keeps sticky working).
export default function PhysicalClasses() {
  useEffect(() => {
    staffPixel("ViewContent");
    const click = (event: MouseEvent) => {
      const anchor = (event.target as Element)?.closest?.("a");
      // Sign-up now leads to the shared checkout; the older addresses still count.
      if (/\/physical-classes\/(checkout|register)|\/checkout\?course=ai-staff-gorkbot/.test(anchor?.getAttribute("href") ?? "")) staffPixel("StaffCheckoutClick");
      if (anchor?.getAttribute("href") === "#experience-register") staffPixel("StaffWebinarNavigate");
    };
    const video = (event: Event) => {
      if (event.target instanceof HTMLVideoElement) staffPixel("StaffVideoPlay", { video_name: event.target.getAttribute("aria-label") || event.target.currentSrc.split("/").pop()?.split("?")[0] });
    };
    document.addEventListener("click", click);
    document.addEventListener("play", video, true);
    document.title = "AI 超級主理人｜打造你的第一支 AI 數位軍團 — AI大學|AI University";
    if (window.location.hash) {
      const el = document.getElementById(window.location.hash.slice(1));
      if (el) requestAnimationFrame(() => el.scrollIntoView());
    }
    return () => { document.removeEventListener("click", click); document.removeEventListener("play", video, true); };
  }, []);
  return <div className="pc-root [--price-banner-h:0px] bg-[hsl(var(--pc-paper))] text-[hsl(var(--pc-ink))]">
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
          <div className="lg:sticky lg:top-24">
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
