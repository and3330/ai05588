// Adapted from Magic UI "Blur Fade" (MIT, https://magicui.design/docs/components/blur-fade); uses framer-motion.
import { useRef, type ReactNode } from "react";
import { motion, useInView, type Variants } from "framer-motion";

export function BlurFade({
  children, className, duration = 0.5, delay = 0, offset = 12, direction = "up", inViewMargin = "-60px", blur = "6px",
}: {
  children: ReactNode; className?: string; duration?: number; delay?: number; offset?: number;
  direction?: "up" | "down" | "left" | "right"; inViewMargin?: string; blur?: string;
}) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: inViewMargin as never });
  const axis = direction === "left" || direction === "right" ? "x" : "y";
  const variants: Variants = {
    hidden: { [axis]: direction === "right" || direction === "down" ? -offset : offset, opacity: 0, filter: `blur(${blur})` },
    visible: { [axis]: 0, opacity: 1, filter: "blur(0px)" },
  };
  return (
    <motion.div
      ref={ref}
      initial="hidden"
      animate={inView ? "visible" : "hidden"}
      variants={variants}
      transition={{ delay: 0.04 + delay, duration, ease: "easeOut" }}
      className={className}
    >{children}</motion.div>
  );
}
