import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, Loader2 } from "lucide-react";
import { currentAdAttribution, withAdAttribution } from "../lib/adAttribution";

const ORIGIN = "https://icta-webinar.com";
const SLUG = /^[a-z0-9](?:[a-z0-9-]{1,58})[a-z0-9]$/;
/** How long the embedded form may take to answer before the page falls back to the button alone. */
const ANSWER_WITHIN_MS = 10_000;
/** Once the frame has loaded something, the form reports its height almost at once; a refused embed never does. */
const ANSWER_AFTER_LOAD_MS = 3_000;

/**
 * Sign-up for a SellCase series of in-person sessions (pick a place, then a date), shown
 * inside the page. The form lives on SellCase and reports its own height, so the page has
 * no inner scrollbar. SellCase only lets sites the organizer listed embed a series; when
 * this site is not listed, or the form does not answer, only the button that opens the
 * same sign-up on SellCase is shown, so a visitor is never left with an empty box.
 */
export function EventSeriesSignup({ slug, buttonLabel = "選地區與梯次報名" }: { slug: string; buttonLabel?: string }) {
  const holder = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const [near, setNear] = useState(false);
  const [height, setHeight] = useState<number | null>(null);
  const [unanswered, setUnanswered] = useState(false);
  const [loaded, setLoaded] = useState(false);
  // Read once: a cookie set later (e.g. _fbp) must not change the iframe src and reload the form.
  const attribution = useMemo(() => { try { return currentAdAttribution(); } catch { return {}; } }, []);
  const valid = SLUG.test(slug);
  const url = (path: string) => withAdAttribution(new URL(`${ORIGIN}${path}/${slug}`), attribution).href;

  // Load the form only when the visitor gets near it: it sits at the bottom of a long page.
  useEffect(() => {
    const node = holder.current;
    if (!node || near) return;
    if (!("IntersectionObserver" in window)) { setNear(true); return; }
    const observer = new IntersectionObserver(entries => { if (entries.some(entry => entry.isIntersecting)) setNear(true); }, { rootMargin: "800px 0px" });
    observer.observe(node);
    return () => observer.disconnect();
  }, [near]);

  useEffect(() => {
    if (!near || !valid) return;
    const receive = (event: MessageEvent) => {
      if (event.origin !== ORIGIN || event.source !== frame.current?.contentWindow) return;
      const next = event.data?.type === "sellcase:event-resize" ? Number(event.data.height) : NaN;
      if (Number.isFinite(next) && next > 0) { setHeight(Math.min(Math.max(Math.ceil(next), 240), 6000)); setUnanswered(false); }
    };
    window.addEventListener("message", receive);
    const timer = window.setTimeout(() => setUnanswered(true), loaded ? ANSWER_AFTER_LOAD_MS : ANSWER_WITHIN_MS);
    return () => { window.removeEventListener("message", receive); clearTimeout(timer); };
  }, [near, valid, loaded]);

  if (!valid) return null;
  const showFrame = near && !(unanswered && height === null);
  return (
    <div ref={holder} data-testid="event-series-signup">
      {showFrame && (
        <div className="relative overflow-hidden rounded-3xl border border-border bg-card shadow-lg shadow-primary/10">
          {height === null && (
            <p className="flex min-h-40 items-center justify-center gap-2 text-base text-muted-foreground" role="status" data-testid="event-series-loading">
              <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />正在載入梯次…
            </p>
          )}
          <iframe
            ref={frame}
            src={url("/embed/event-series")}
            title="選地區與梯次報名"
            className="block w-full border-0"
            style={{ height: height ?? 0 }}
            onLoad={() => setLoaded(true)}
            data-testid="event-series-frame"
          />
        </div>
      )}
      <div className={`flex flex-col items-center gap-2 ${showFrame ? "mt-5" : ""}`}>
        {showFrame && height !== null && <p className="text-base text-muted-foreground">上面的報名表打不開？</p>}
        <a href={url("/event-series")} target="_blank" rel="noopener noreferrer" data-testid="event-series-open"
          className={showFrame && height !== null
            ? "inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border-2 border-primary/40 bg-background px-5 text-lg font-bold text-primary hover:bg-primary/5"
            : "inline-flex min-h-14 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-primary to-accent px-6 text-xl font-black text-white shadow-lg shadow-primary/25 hover:opacity-95 sm:w-auto"}>
          {showFrame && height !== null ? "開新視窗報名" : buttonLabel}<ArrowRight className="h-5 w-5" aria-hidden="true" />
        </a>
      </div>
    </div>
  );
}
