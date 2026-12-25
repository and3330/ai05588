// Adapted from Magic UI "Text Animate" (MIT, https://magicui.design/docs/components/text-animate).
// Only the blurInUp / fadeIn presets this site uses are kept; uses framer-motion instead of motion/react.
import { memo, type CSSProperties } from "react";
import { motion, type Variants } from "framer-motion";

type By = "word" | "character" | "line";
const stagger: Record<By, number> = { word: 0.05, character: 0.03, line: 0.06 };

const presets: Record<"blurInUp" | "fadeIn", Variants> = {
  blurInUp: {
    hidden: { opacity: 0, filter: "blur(10px)", y: 20 },
    show: { opacity: 1, filter: "blur(0px)", y: 0, transition: { y: { duration: 0.3 }, opacity: { duration: 0.4 }, filter: { duration: 0.3 } } },
  },
  fadeIn: { hidden: { opacity: 0, y: 20 }, show: { opacity: 1, y: 0, transition: { duration: 0.3 } } },
};

const elements = { h1: motion.h1, h2: motion.h2, p: motion.p, span: motion.span, div: motion.div } as const;

const srOnly: CSSProperties = { position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)", whiteSpace: "nowrap" };

function TextAnimateBase({
  children, as = "p", by = "character", animation = "blurInUp", delay = 0, duration = 0.3, className, once = true, startOnView = true,
}: {
  children: string; as?: keyof typeof elements; by?: By; animation?: keyof typeof presets; delay?: number; duration?: number;
  className?: string; once?: boolean; startOnView?: boolean;
}) {
  const Component = elements[as];
  // Build-time page text: the plain sentence once, not a second copy cut into letters.
  if (import.meta.env.SSR) return <Component>{children}</Component>;
  const segments = by === "character" ? Array.from(children) : by === "line" ? children.split("\n") : children.split(/(\s+)/);
  const container: Variants = {
    hidden: { opacity: 1 },
    show: { opacity: 1, transition: { delayChildren: delay, staggerChildren: Math.min(duration / segments.length, stagger[by]) } },
  };
  return (
    <Component
      className={className}
      variants={container}
      initial="hidden"
      whileInView={startOnView ? "show" : undefined}
      animate={startOnView ? undefined : "show"}
      viewport={{ once }}
      aria-label={children}
    >
      <span style={srOnly}>{children}</span>
      {segments.map((s, i) => s === "\n" ? <br key={`br-${i}`} /> : (
        <motion.span
          key={`${by}-${i}`}
          variants={presets[animation]}
          aria-hidden="true"
          style={{ display: by === "line" ? "block" : "inline-block", whiteSpace: "pre" }}
        >{s}</motion.span>
      ))}
    </Component>
  );
}

export const TextAnimate = memo(TextAnimateBase);
