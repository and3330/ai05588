// Single source of truth for the /physical-classes top banner.
// To publish art: drop files in artifacts/seminar-landing/public/images/ and set
//   src: "/images/physical-classes-banner.jpg"        (displayed at its natural aspect ratio)
//   mobileSrc: "/images/physical-classes-banner-m.jpg" (optional, ≤767px)
//   alt: describe the art (required when src is set)
// Leave src empty to show the compact branded placeholder strip.
export const PHYSICAL_CLASSES_BANNER: { src: string; mobileSrc?: string; alt: string; href?: string } = {
  src: "/images/ai-staff-banner.webp",
  mobileSrc: "",
  alt: "GrokBot 實戰班：AI員工印鈔機。小安老師帶你招募、訓練 AI 員工，完成實戰任務，並規劃未來 30–90 天的 AI 團隊分工。",
};
