// Adapted from Magic UI "Flickering Grid" (MIT, https://magicui.design/docs/components/flickering-grid).
// Canvas grid whose squares fade in and out. Pauses off screen; draws one still frame for reduced-motion users.
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";

export function FlickeringGrid({
  squareSize = 4, gridGap = 6, flickerChance = 0.3, color = "rgb(0,0,0)", maxOpacity = 0.3, className, style,
}: {
  squareSize?: number; gridGap?: number; flickerChance?: number; color?: string; maxOpacity?: number;
  className?: string; style?: CSSProperties;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [isInView, setIsInView] = useState(false);
  const [size, setSize] = useState({ width: 0, height: 0 });

  const rgba = useMemo(() => {
    if (import.meta.env.SSR) return "rgba(0,0,0,"; // no canvas while the page text is written at build time
    const c = document.createElement("canvas"); c.width = c.height = 1;
    const ctx = c.getContext("2d"); if (!ctx) return "rgba(0,0,0,";
    ctx.fillStyle = color; ctx.fillRect(0, 0, 1, 1);
    const [r, g, b] = Array.from(ctx.getImageData(0, 0, 1, 1).data);
    return `rgba(${r},${g},${b},`;
  }, [color]);

  const setup = useCallback((canvas: HTMLCanvasElement, width: number, height: number) => {
    const dpr = window.devicePixelRatio || 1;
    canvas.width = width * dpr; canvas.height = height * dpr;
    const cols = Math.ceil(width / (squareSize + gridGap));
    const rows = Math.ceil(height / (squareSize + gridGap));
    const squares = new Float32Array(cols * rows);
    for (let i = 0; i < squares.length; i++) squares[i] = Math.random() * maxOpacity;
    return { cols, rows, squares, dpr };
  }, [squareSize, gridGap, maxOpacity]);

  const draw = useCallback((ctx: CanvasRenderingContext2D, w: number, h: number, p: ReturnType<typeof setup>) => {
    ctx.clearRect(0, 0, w, h);
    for (let i = 0; i < p.cols; i++) for (let j = 0; j < p.rows; j++) {
      ctx.fillStyle = `${rgba}${p.squares[i * p.rows + j]})`;
      ctx.fillRect(i * (squareSize + gridGap) * p.dpr, j * (squareSize + gridGap) * p.dpr, squareSize * p.dpr, squareSize * p.dpr);
    }
  }, [rgba, squareSize, gridGap]);

  useEffect(() => {
    const canvas = canvasRef.current, container = containerRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !container || !ctx) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let params = setup(canvas, container.clientWidth, container.clientHeight);
    let frame: number | null = null;
    const resize = () => {
      setSize({ width: container.clientWidth, height: container.clientHeight });
      params = setup(canvas, container.clientWidth, container.clientHeight);
      draw(ctx, canvas.width, canvas.height, params);
    };
    resize();
    let last = 0;
    const animate = (t: number) => {
      const dt = last ? (t - last) / 1000 : 0; last = t;
      for (let i = 0; i < params.squares.length; i++) if (Math.random() < flickerChance * dt) params.squares[i] = Math.random() * maxOpacity;
      draw(ctx, canvas.width, canvas.height, params);
      frame = requestAnimationFrame(animate);
    };
    const ro = new ResizeObserver(resize); ro.observe(container);
    const io = new IntersectionObserver(([e]) => setIsInView(e.isIntersecting), { threshold: 0 }); io.observe(canvas);
    if (isInView && !reduce) frame = requestAnimationFrame(animate);
    return () => { if (frame !== null) cancelAnimationFrame(frame); ro.disconnect(); io.disconnect(); };
  }, [setup, draw, flickerChance, maxOpacity, isInView]);

  return (
    <div ref={containerRef} className={className} style={{ width: "100%", height: "100%", ...style }} aria-hidden="true">
      <canvas ref={canvasRef} style={{ width: size.width, height: size.height, pointerEvents: "none", display: "block" }} />
    </div>
  );
}
