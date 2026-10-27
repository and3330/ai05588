import { useState } from "react";
import { PHYSICAL_CLASSES_BANNER } from "../config/physicalClassesBanner";

type BannerConfig = typeof PHYSICAL_CLASSES_BANNER;

/** Test hook: browser tests may set window.__PC_BANNER_FIXTURE__ before load. Production config is untouched. */
function resolveConfig(): BannerConfig {
  const fx = typeof window !== "undefined" ? (window as unknown as { __PC_BANNER_FIXTURE__?: BannerConfig }).__PC_BANNER_FIXTURE__ : undefined;
  return fx ?? PHYSICAL_CLASSES_BANNER;
}

/** Compact responsive top banner slot. Empty src → reserved placeholder; load failure → same placeholder. */
export function PhysicalClassesBanner({ config }: { config?: BannerConfig }) {
  const { src, mobileSrc, alt, href } = config ?? resolveConfig();
  const [failed, setFailed] = useState(false);
  const state = !src ? "empty" : failed ? "error" : "image";

  if (state !== "image") {
    return <div data-testid="top-banner" data-state={state} aria-hidden
      className="pc-banner w-full bg-[hsl(258_45%_96%)] p-2">
      <div className="flex h-full items-center justify-center rounded-md border border-dashed border-[hsl(258_30%_75%)]">
        <span className="font-mono text-xs tracking-[0.2em] text-[hsl(258_15%_50%)]">Banner 預留區</span>
      </div>
    </div>;
  }

  const img = <picture>
    {mobileSrc ? <source media="(max-width: 767px)" srcSet={mobileSrc} /> : null}
    <img src={src} alt={alt} onError={() => setFailed(true)} decoding="async" fetchPriority="high" className="object-cover" />
  </picture>;
  return <div data-testid="top-banner" data-state="image" className="pc-banner w-full overflow-hidden bg-[hsl(258_45%_96%)]">
    {href ? <a href={href} className="block h-full">{img}</a> : img}
  </div>;
}
