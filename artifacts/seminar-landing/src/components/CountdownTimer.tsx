import { useState, useEffect, useRef } from "react";
import { Clock } from "lucide-react";

const TIMER_STORAGE_KEY = "checkout_timer_start";
// 1 天又 15 小時的限時優惠倒數（第一次進到結帳頁就開始）。
export const TIMER_DURATION_MS = (24 + 15) * 60 * 60 * 1000;

// Drives the countdown from the server-authoritative seminar timer (signed
// cookie) so the displayed time matches the server-decided price. localStorage
// is only a fallback when the timer endpoint is unreachable.
export function useCountdownTimer() {
  const [remaining, setRemaining] = useState<number | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    let cancelled = false;

    function startTicking(start: number) {
      function tick() {
        const left = TIMER_DURATION_MS - (Date.now() - start);
        if (left <= 0) {
          setRemaining(0);
          if (intervalRef.current) clearInterval(intervalRef.current);
        } else {
          setRemaining(left);
        }
      }
      tick();
      intervalRef.current = setInterval(tick, 1000);
    }

    function startFromLocalStorage() {
      let startTime = localStorage.getItem(TIMER_STORAGE_KEY);
      if (!startTime) {
        const now = Date.now().toString();
        localStorage.setItem(TIMER_STORAGE_KEY, now);
        startTime = now;
      }
      let start = parseInt(startTime, 10);
      if (!Number.isFinite(start)) {
        start = Date.now();
        localStorage.setItem(TIMER_STORAGE_KEY, start.toString());
      }
      startTicking(start);
    }

    fetch("/api/seminar/timer", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("timer"))))
      .then((d: { startMs?: number; remainingMs?: number }) => {
        if (cancelled) return;
        const start =
          typeof d.startMs === "number"
            ? d.startMs
            : Date.now() - (TIMER_DURATION_MS - (d.remainingMs ?? TIMER_DURATION_MS));
        startTicking(start);
      })
      .catch(() => {
        if (!cancelled) startFromLocalStorage();
      });

    return () => {
      cancelled = true;
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, []);

  return remaining;
}

// Counts down to a FIXED calendar deadline (e.g. a 2-week campaign end), the
// same for every visitor — unlike useCountdownTimer which is per-visitor.
export function useDeadlineCountdown(endMs: number) {
  // Initialize eagerly so the very first render already reflects the real
  // remaining time (and expired state) — no flash of 00:00:00 or stale copy.
  const [remaining, setRemaining] = useState<number>(() =>
    Math.max(0, endMs - Date.now()),
  );

  useEffect(() => {
    function tick() {
      setRemaining(Math.max(0, endMs - Date.now()));
    }
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [endMs]);

  return remaining;
}

export function CountdownTimer({ remaining }: { remaining: number | null }) {
  if (remaining === null) return null;

  if (remaining <= 0) {
    return (
      <div className="mb-4 rounded-xl bg-red-500/10 border border-red-500/30 p-4 text-center">
        <div className="flex items-center justify-center gap-2">
          <Clock className="w-4 h-4 text-red-500" />
          <span className="text-sm font-bold text-red-500">限時優惠已結束，優惠價格已調漲</span>
        </div>
      </div>
    );
  }

  const totalSeconds = Math.floor(remaining / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const pad = (n: number) => n.toString().padStart(2, "0");

  return (
    <div className="mb-4 rounded-xl bg-gradient-to-r from-primary/10 to-accent/10 border border-primary/20 p-4">
      <div className="flex items-center justify-center gap-2 mb-2">
        <Clock className="w-4 h-4 text-primary" />
        <span className="text-sm font-bold text-primary">限時優惠倒數中，結束後恢復原價</span>
      </div>
      <div className="flex items-center justify-center gap-1">
        {[
          { value: pad(days), label: "天" },
          { value: pad(hours), label: "時" },
          { value: pad(minutes), label: "分" },
          { value: pad(seconds), label: "秒" },
        ].map((unit, i) => (
          <div key={i} className="flex items-center gap-1">
            {i > 0 && <span className="text-xl font-bold text-primary/60 mx-0.5">:</span>}
            <div className="bg-gradient-to-b from-primary to-accent rounded-lg px-3 py-1.5 min-w-[3rem] text-center">
              <span className="text-2xl font-black text-white tabular-nums">{unit.value}</span>
            </div>
            <span className="text-xs text-muted-foreground ml-0.5">{unit.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// Compact single-line variant for tight spaces (e.g. the home plan sidebar).
export function CountdownTimerCompact({ remaining }: { remaining: number | null }) {
  if (remaining === null) return null;

  if (remaining <= 0) {
    return (
      <div className="rounded-lg bg-red-500/10 border border-red-500/30 px-3 py-2 flex items-center justify-center gap-1.5">
        <Clock className="w-3.5 h-3.5 text-red-500 shrink-0" />
        <span className="text-xs font-bold text-red-500">限時優惠已結束，已恢復原價</span>
      </div>
    );
  }

  const totalSeconds = Math.floor(remaining / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const pad = (n: number) => n.toString().padStart(2, "0");

  return (
    <div className="rounded-lg bg-gradient-to-r from-primary/10 to-accent/10 border border-primary/20 px-3 py-2">
      <div className="flex items-center justify-center gap-1.5">
        <Clock className="w-3.5 h-3.5 text-primary shrink-0" />
        <span className="text-[11px] font-bold text-primary">限時優惠倒數</span>
        <span className="text-sm font-black text-primary tabular-nums ml-0.5">
          {days > 0 ? `${days}天 ` : ""}
          {pad(hours)}:{pad(minutes)}:{pad(seconds)}
        </span>
      </div>
    </div>
  );
}
