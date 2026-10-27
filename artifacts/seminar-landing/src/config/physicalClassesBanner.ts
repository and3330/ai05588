// Single source of truth for the /physical-classes top banner.
// To publish art: drop files in artifacts/seminar-landing/public/images/ and set
//   src: "/images/physical-classes-banner.jpg"        (desktop, recommended 2400×400, 6:1)
//   mobileSrc: "/images/physical-classes-banner-m.jpg" (optional, ≤767px, recommended 1200×400, 3:1)
//   alt: describe the art (required when src is set)
// Leave src empty to show the compact branded placeholder strip.
export const PHYSICAL_CLASSES_BANNER: { src: string; mobileSrc?: string; alt: string; href?: string } = {
  src: "",
  mobileSrc: "",
  alt: "",
};
