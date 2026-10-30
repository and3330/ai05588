import { useEffect, useState } from "react";

export const SEMINAR_CYCLE_SECONDS = 86400 + 14 * 3600 + 15 * 60 + 16;
const COOKIE_NAME = "free_seminar_countdown_end";
export function getSeminarDeadline(saved: number, now: number, cycleSeconds = SEMINAR_CYCLE_SECONDS): number {
  const cycleMs = cycleSeconds * 1000;
  if (!Number.isSafeInteger(saved) || saved <= now || saved > now + cycleMs) {
    return now + cycleMs;
  }
  return saved;
}

/** Display-only recurring timer; never used for prices or course entitlements. */
export function useRecurringSeminarCountdown(cycleSeconds = SEMINAR_CYCLE_SECONDS, cookieName = COOKIE_NAME): number | null {
  const [remaining, setRemaining] = useState<number | null>(null);

  useEffect(() => {
    const cycleMs = cycleSeconds * 1000;
    let deadline = 0;
    const read = () => {
      try {
        return Number(document.cookie.split("; ").find((part) => part.startsWith(`${cookieName}=`))?.split("=")[1]);
      } catch {
        return NaN;
      }
    };
    const save = (value: number) => {
      try {
        document.cookie = `${cookieName}=${value}; Max-Age=31536000; Path=/; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`;
      } catch {
        // Cookie-disabled browsers retain the countdown for this page lifetime.
      }
    };
    const tick = () => {
      const now = Date.now();
      const saved = read();
      // Share an existing active deadline across tabs without resetting on refresh.
      const candidate = Number.isSafeInteger(saved) && saved > now && saved <= now + cycleMs
        ? saved
        : deadline;
      const next = getSeminarDeadline(candidate, now, cycleSeconds);
      if (next !== deadline) {
        deadline = next;
        save(deadline);
      }
      setRemaining(Math.max(0, Math.ceil((deadline - now) / 1000)));
    };
    tick();
    const interval = window.setInterval(tick, 1000);
    const onVisibility = () => { if (!document.hidden) tick(); };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [cycleSeconds, cookieName]);

  return remaining;
}