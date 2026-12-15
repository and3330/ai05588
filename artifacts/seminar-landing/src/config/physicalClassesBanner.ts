// Single source of truth for the /physical-classes top banner.
// To publish art: drop files in artifacts/seminar-landing/public/images/ and set
//   src: "/images/physical-classes-banner.jpg"        (displayed at its natural aspect ratio)
//   mobileSrc: "/images/physical-classes-banner-m.jpg" (optional, ≤767px)
//   alt: describe the art (required when src is set)
// Leave src empty to show the compact branded placeholder strip.
export const PHYSICAL_CLASSES_BANNER: { src: string; mobileSrc?: string; alt: string; href?: string } = {
  src: "/images/ai-super-staff-banner.webp",
  mobileSrc: "",
  alt: "AI 超級員工：打造你的第一支 AI 數位軍團，鄭安廷 Andy 老師主講",
};
