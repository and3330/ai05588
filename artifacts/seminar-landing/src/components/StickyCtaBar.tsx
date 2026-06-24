import { useEffect } from "react";
import { ShoppingCart, Ticket } from "lucide-react";
import { tracking } from "../lib/tracking";
import { useCountdownTimer, CountdownTimerCompact } from "./CountdownTimer";

function scrollToCard(id: string) {
  const getTarget = () =>
    document.getElementById(id) ??
    document.getElementById("register-cards") ??
    document.getElementById("register");

  if (!getTarget()) return;

  // Content above the pricing section (images, the eWebinar widget, etc.) can
  // finish loading after the click, which shifts the layout and leaves the
  // smooth scroll short of the target. Keep re-aligning until the target's
  // position stops moving, or until a short time budget elapses. Abort if the
  // user starts scrolling manually so we don't fight their input.
  let aborted = false;
  const cleanup = () => {
    window.removeEventListener("wheel", abort);
    window.removeEventListener("touchmove", abort);
    window.removeEventListener("keydown", onKey);
  };
  const abort = () => {
    aborted = true;
    cleanup();
  };
  const onKey = (e: KeyboardEvent) => {
    if (
      ["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "].includes(e.key)
    ) {
      abort();
    }
  };
  window.addEventListener("wheel", abort, { passive: true });
  window.addEventListener("touchmove", abort, { passive: true });
  window.addEventListener("keydown", onKey);

  const start = Date.now();
  let lastTop = Number.NaN;
  let stable = 0;

  const tick = () => {
    if (aborted) return;
    const el = getTarget();
    if (!el) {
      cleanup();
      return;
    }
    el.scrollIntoView({ behavior: "smooth", block: "start" });
    const top = Math.round(el.getBoundingClientRect().top);
    if (Number.isFinite(lastTop) && Math.abs(top - lastTop) <= 2) {
      stable += 1;
    } else {
      stable = 0;
    }
    lastTop = top;
    if (stable >= 3 || Date.now() - start > 1800) {
      cleanup();
      return;
    }
    window.setTimeout(tick, 220);
  };
  tick();
}

export function StickyCtaBar() {
  const remaining = useCountdownTimer();
  // Hide only the eWebinar fixed bar (not the whole widget root), so the
  // registration modal triggered by the 免費報名說明會 card still works while
  // this custom bar replaces the eWebinar nav bar.
  useEffect(() => {
    const id = "sticky-cta-hide-ewebinar-bar";
    if (!document.getElementById(id)) {
      const style = document.createElement("style");
      style.id = id;
      style.textContent =
        "#w1775097737885 .ewebinar__FixedBar, .ewebinar__FixedBar { display: none !important; }";
      document.head.appendChild(style);
    }
    return () => {
      document.getElementById(id)?.remove();
    };
  }, []);

  return (
    <div className="fixed inset-x-0 bottom-0 z-50 lg:hidden border-t border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80 shadow-[0_-4px_24px_rgba(0,0,0,0.1)]">
      <div className="container mx-auto px-3 py-3 sm:px-4">
        <div className="mx-auto max-w-3xl mb-2">
          <CountdownTimerCompact remaining={remaining} />
        </div>
        <div className="mx-auto grid max-w-3xl grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => {
              tracking.ctaClick("直接購買", "sticky_bar");
              scrollToCard("register-purchase-card");
            }}
            className="group inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-primary to-accent px-4 py-3.5 text-sm font-bold text-white shadow-lg shadow-primary/30 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-xl hover:shadow-primary/40 sm:text-base"
          >
            <ShoppingCart className="h-5 w-5" />
            直接購買
          </button>
          <button
            type="button"
            onClick={() => {
              tracking.ctaClick("免費參加講座", "sticky_bar");
              scrollToCard("register-seminar-card");
            }}
            className="group inline-flex items-center justify-center gap-2 rounded-xl border-2 border-blue-500/50 bg-card px-4 py-3.5 text-sm font-bold text-foreground transition-all duration-300 hover:-translate-y-0.5 hover:bg-blue-500/10 sm:text-base"
          >
            <Ticket className="h-5 w-5" />
            免費參加講座
          </button>
        </div>
      </div>
    </div>
  );
}
