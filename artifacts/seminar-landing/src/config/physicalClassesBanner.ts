// Single source of truth for the /physical-classes top banner.
// To publish art: drop files in artifacts/seminar-landing/public/images/ and set
//   src: "/images/physical-classes-banner.jpg"        (displayed at its natural aspect ratio)
//   mobileSrc: "/images/physical-classes-banner-m.jpg" (optional, ≤767px)
//   alt: describe the art (required when src is set)
// Leave src empty to show the compact branded placeholder strip.
export const PHYSICAL_CLASSES_BANNER: { src: string; mobileSrc?: string; alt: string; href?: string } = {
  src: "https://gork.b-cdn.net/AI%20%E8%B6%85%E7%B4%9A%E4%B8%BB%E7%90%86%E4%BA%BA%EF%BC%9A%E6%89%93%E9%80%A0%E4%BD%A0%E7%9A%84%20AI%20%E6%95%B8%E4%BD%8D%E8%BB%8D%E5%9C%98.png",
  mobileSrc: "",
  alt: "AI 超級主理人：打造你的 AI 數位軍團課程 Banner",
};
