import { useEffect } from "react";
import { PhysicalClassesHero, PhysicalClassesStory, PhysicalClassesFloatingNav, FloatingNavSpacer } from "../components/PhysicalClassesStory";

// Introduction only. Registration lives at /physical-classes/register.
export default function PhysicalClasses() {
  useEffect(() => {
    document.title = "升級 Vibe Coding 2.0 AI 創業家實作班｜讓 AI 員工帶你真正解放雙手 — AI大學|AI University";
    if (window.location.hash) {
      const el = document.getElementById(window.location.hash.slice(1));
      if (el) requestAnimationFrame(() => el.scrollIntoView());
    }
  }, []);
  return <main className="min-h-[100dvh] scroll-smooth bg-[hsl(36_40%_96%)] text-[hsl(240_20%_12%)]">
    <PhysicalClassesHero />
    <PhysicalClassesStory />
    <FloatingNavSpacer />
    <PhysicalClassesFloatingNav />
  </main>;
}
