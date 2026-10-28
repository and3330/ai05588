// Single source of truth for the /physical-classes top banner.
// To publish art: drop files in artifacts/seminar-landing/public/images/ and set
//   src: "/images/physical-classes-banner.jpg"        (displayed at its natural aspect ratio)
//   mobileSrc: "/images/physical-classes-banner-m.jpg" (optional, ≤767px)
//   alt: describe the art (required when src is set)
// Leave src empty to show the compact branded placeholder strip.
export const PHYSICAL_CLASSES_BANNER: { src: string; mobileSrc?: string; alt: string; href?: string } = {
  src: "https://gork.b-cdn.net/GrokBot%20AI%20%E5%93%A1%E5%B7%A5%E8%BE%A6%E5%85%AC%E5%AE%A4%E5%AF%A6%E6%88%B0%E7%8F%AD.png",
  mobileSrc: "",
  alt: "GrokBot AI 員工辦公室實戰班課程 Banner",
};
