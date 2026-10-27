import { useEffect } from "react";
import { PhysicalClassesHero, PhysicalClassesStory, PhysicalClassesFloatingNav, FloatingNavSpacer } from "../components/PhysicalClassesSales";

// Introduction only. Registration lives at /physical-classes/register.
export default function PhysicalClasses() {
  useEffect(() => {
    document.title = "AI員工印鈔機｜一人指揮 AI 大軍，從埋頭苦幹到帶隊開賺！ — AI大學|AI University";
    if (window.location.hash) {
      const el = document.getElementById(window.location.hash.slice(1));
      if (el) requestAnimationFrame(() => el.scrollIntoView());
    }
  }, []);
  return <main className="min-h-[100dvh] scroll-smooth pc-root bg-[hsl(36_40%_96%)] text-[hsl(240_20%_12%)]">
    <PhysicalClassesHero />
    <PhysicalClassesStory />
    <FloatingNavSpacer />
    <PhysicalClassesFloatingNav />
  </main>;
}
