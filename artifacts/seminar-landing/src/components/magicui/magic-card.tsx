// Adapted from Magic UI "Magic Card" (MIT, https://magicui.design/docs/components/magic-card), gradient mode:
// a spotlight follows the pointer and lights the border. Colors come from props so it fits the page palette.
import { useCallback, useEffect, type ElementType, type ReactNode } from "react";
import { motion, useMotionTemplate, useMotionValue } from "framer-motion";

export function MagicCard({
  children, className = "", as = "div", gradientSize = 220, gradientColor = "rgba(216,195,165,.55)",
  gradientFrom = "#C9A679", gradientTo = "#8B6B4A", background = "#FBF8F3", border = "rgba(139,107,74,.18)",
}: {
  children?: ReactNode; className?: string; as?: "div" | "li"; gradientSize?: number; gradientColor?: string;
  gradientFrom?: string; gradientTo?: string; background?: string; border?: string;
}) {
  const mouseX = useMotionValue(-gradientSize);
  const mouseY = useMotionValue(-gradientSize);
  const reset = useCallback(() => { mouseX.set(-gradientSize); mouseY.set(-gradientSize); }, [mouseX, mouseY, gradientSize]);
  useEffect(() => {
    const out = (e: PointerEvent) => { if (!e.relatedTarget) reset(); };
    window.addEventListener("pointerout", out);
    window.addEventListener("blur", reset);
    return () => { window.removeEventListener("pointerout", out); window.removeEventListener("blur", reset); };
  }, [reset]);

  const Component = (as === "li" ? motion.li : motion.div) as ElementType;
  const borderBg = useMotionTemplate`linear-gradient(${background} 0 0) padding-box, radial-gradient(${gradientSize}px circle at ${mouseX}px ${mouseY}px, ${gradientFrom}, ${gradientTo}, ${border} 100%) border-box`;
  const glow = useMotionTemplate`radial-gradient(${gradientSize}px circle at ${mouseX}px ${mouseY}px, ${gradientColor}, transparent 100%)`;
  return (
    <Component
      className={`mc ${className}`}
      onPointerMove={(e: React.PointerEvent<HTMLElement>) => {
        const r = e.currentTarget.getBoundingClientRect();
        mouseX.set(e.clientX - r.left); mouseY.set(e.clientY - r.top);
      }}
      onPointerLeave={reset}
      style={{ background: borderBg }}
    >
      <motion.span aria-hidden="true" className="mc-glow" style={{ background: glow }} />
      <div className="mc-body">{children}</div>
    </Component>
  );
}

/** Styles shared by every MagicCard; include once on the page. */
export const MAGIC_CARD_CSS = `
.mc{position:relative;isolation:isolate;overflow:hidden;border:1px solid transparent;transition:transform .35s cubic-bezier(.2,.7,.2,1),box-shadow .35s}
.mc-glow{pointer-events:none;position:absolute;inset:1px;border-radius:inherit;opacity:0;transition:opacity .3s;z-index:0}
.mc:hover .mc-glow{opacity:1}
.mc:hover{transform:translateY(-3px);box-shadow:0 14px 34px rgba(46,42,38,.14)}
.mc-body{position:relative;z-index:1}
@media (hover:none){.mc:hover{transform:none}}
@media (prefers-reduced-motion:reduce){.mc,.mc:hover{transform:none;transition:none}}
`;
