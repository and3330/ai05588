import { useEffect, useState } from "react";

export const SEMINAR_CYCLE_SECONDS = 86400 + 14 * 3600 + 15 * 60 + 16;
const COOKIE_NAME = "free_seminar_countdown_end";
const CYCLE_MS = SEMINAR_CYCLE_SECONDS * 1000;

export function getSeminarDeadline(saved: number, now: number): number {
  if (!Number.isSafeInteger(saved) || saved <= now || saved > now + CYCLE_MS) {
    return now + CYCLE_MS;
  }
  return saved;
}

/** Display-only recurring timer; never used for prices or course entitlements. */
export function useRecurringSeminarCountdown(): number | null {
  const [remaining, setRemaining] = useState<number | null>(null);

  useEffect(() => {
    let deadline = 0;
    const read = () => {
      try {
        return Number(document.cookie.split("; ").find((part) => part.startsWith(`${COOKIE_NAME}=`))?.split("=")[1]);
      } catch {
        return NaN;
      }
    };
    const save = (value: number) => {
      try {
        document.cookie = `${COOKIE_NAME}=${value}; Max-Age=31536000; Path=/; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`;
      } catch {
        // Cookie-disabled browsers retain the countdown for this page lifetime.
      }
    };
    const tick = () => {
      const now = Date.now();
      const saved = read();
      // Share an existing active deadline across tabs without resetting on refresh.
      const candidate = Number.isSafeInteger(saved) && saved > now && saved <= now + CYCLE_MS
        ? saved
        : deadline;
      const next = getSeminarDeadline(candidate, now);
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
  }, []);

  return remaining;
}