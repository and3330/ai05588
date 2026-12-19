import { staffPixel } from "./staffPixel";

// AI 大學幼幼班 in-person seminar: thanks page /seminar-thanks/ai-starter-kids.
// PageView comes from the Pixel base code in index.html (top-level window only).
// No customer fields, tokens or query strings may be included in pixel payloads.
export const AI_STARTER_KIDS_COURSE = "ai-starter-kids";
export const AI_STARTER_KIDS_REGISTRATION = {
  content_name: "AI 大學幼幼班 實體說明會",
  content_ids: [AI_STARTER_KIDS_COURSE],
  content_type: "product",
  currency: "TWD",
  value: 0,
};

const POLL_MS = 500;
const MAX_POLLS = 40;

// Per page load only (module scope): React StrictMode runs effects twice, but a reload
// sends the event again so it can be checked in Events Manager / Pixel Helper.
let sent = false;
let leftFrame = false;

function isTopLevelWindow(): boolean {
  try { return window.self === window.top; } catch { return false; }
}

/**
 * Call from the thanks page effect; returns the effect cleanup.
 * - Inside an iframe (the SellCase form redirected its own frame here): sends nothing and
 *   moves the top window to this URL, so the visitor sees the full page and the top-level
 *   load counts PageView and CompleteRegistration once.
 * - Top-level: sends CompleteRegistration once per page load, waiting briefly for fbq.
 */
export function startAiStarterKidsThanks(): () => void {
  if (!isTopLevelWindow()) {
    if (!leftFrame) {
      leftFrame = true;
      try { window.top?.location.assign(window.location.href); } catch { /* cross-origin parent: stay framed, send nothing */ }
    }
    return () => {};
  }
  if (sent) return () => {};
  let timer: ReturnType<typeof setInterval> | undefined;
  let polls = 0;
  const stop = () => { if (timer !== undefined) { clearInterval(timer); timer = undefined; } };
  const attempt = () => {
    if (sent) { stop(); return; }
    if (typeof window.fbq !== "function") { if (++polls > MAX_POLLS) stop(); return; }
    sent = true;
    stop();
    staffPixel("CompleteRegistration", AI_STARTER_KIDS_REGISTRATION);
  };
  attempt();
  if (!sent) timer = setInterval(attempt, POLL_MS);
  return stop;
}
