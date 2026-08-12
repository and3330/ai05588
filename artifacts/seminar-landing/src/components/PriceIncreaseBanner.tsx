import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle, X } from "lucide-react";
import { tracking } from "../lib/tracking";

// 漲價時程（台北時間）
// 現在 ~ 8/16 23:59:59 → NT$6,888
// 8/17 ~ 8/31 23:59:59 → NT$9,800
const PHASE1_END = new Date("2026-08-16T23:59:59+08:00").getTime();
const PHASE2_END = new Date("2026-08-31T23:59:59+08:00").getTime();

const DISMISS_KEY = "price-banner-dismissed";

function pad(n: number) {
  return String(n).padStart(2, "0");
}

function splitCountdown(diffMs: number) {
  const diff = Math.max(0, diffMs);
  return {
    days: Math.floor(diff / 86400000),
    hours: Math.floor((diff % 86400000) / 3600000),
    minutes: Math.floor((diff % 3600000) / 60000),
    seconds: Math.floor((diff % 60000) / 1000),
  };
}

function TimeChip({ value, label }: { value: string; label: string }) {
  return (
    <span className="inline-flex items-baseline gap-0.5">
      <span className="inline-flex items-center justify-center min-w-[1.9em] px-1 py-0.5 rounded-md bg-white/15 font-mono font-black text-sm sm:text-base tabular-nums">
        {value}
      </span>
      <span className="text-[10px] sm:text-xs opacity-80 font-bold">{label}</span>
    </span>
  );
}

export function PriceIncreaseBanner({
  onCtaClick,
  source,
}: {
  onCtaClick: () => void;
  source: string;
}) {
  const [dismissed, setDismissed] = useState(() => {
    try {
      return typeof window !== "undefined" && sessionStorage.getItem(DISMISS_KEY) === "1";
    } catch {
      return false;
    }
  });
  const [mounted, setMounted] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  // 延遲 0.8 秒再「掉下來」，比較有戲劇效果
  useEffect(() => {
    const t = setTimeout(() => setMounted(true), 800);
    const tick = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      clearTimeout(t);
      clearInterval(tick);
    };
  }, []);

  // 隨時間即時切換階段：開著分頁跨過期限也會自動更新/收起
  const phase = now <= PHASE1_END ? 1 : now <= PHASE2_END ? 2 : 0;
  const countdown = useMemo(
    () => splitCountdown((phase === 1 ? PHASE1_END : PHASE2_END) - now),
    [phase, now],
  );
  const barRef = useRef<HTMLDivElement | null>(null);

  // 依實際高度設定 CSS 變數，讓 Navbar / 頁面內容跟著下移
  useEffect(() => {
    const visible = mounted && !dismissed && phase !== 0;
    const setVar = (px: number) =>
      document.documentElement.style.setProperty("--price-banner-h", `${px}px`);
    if (!visible) {
      setVar(0);
      return;
    }
    const el = barRef.current;
    if (!el) return;
    setVar(el.offsetHeight);
    const ro = new ResizeObserver(() => setVar(el.offsetHeight));
    ro.observe(el);
    return () => {
      ro.disconnect();
      setVar(0);
    };
  }, [mounted, dismissed, phase]);

  if (phase === 0) return null;

  const handleClick = () => {
    tracking.ctaClick("price-banner", source);
    onCtaClick();
  };

  return (
    <AnimatePresence>
      {mounted && !dismissed && (
        <motion.div
          initial={{ y: -80 }}
          animate={{ y: 0 }}
          exit={{ y: -80 }}
          transition={{ type: "spring", stiffness: 260, damping: 26 }}
          ref={barRef}
          className="fixed top-0 left-0 right-0 z-[70]"
        >
          <div
            onClick={handleClick}
            role="button"
            className="cursor-pointer bg-gradient-to-r from-red-700 via-rose-600 to-red-700 text-white shadow-lg shadow-red-900/30"
          >
            <div className="container mx-auto px-3 sm:px-6 min-h-12 py-1.5 flex items-center justify-center gap-2 sm:gap-4">
              <AlertTriangle className="w-4 h-4 shrink-0 animate-pulse text-yellow-300" />
              <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-wrap justify-center leading-none">
                {phase === 1 ? (
                  <>
                    <span className="font-black text-xs sm:text-sm whitespace-nowrap">
                      課程即將漲價！8/16 前鎖定最優惠價{" "}
                      <span className="text-yellow-300">NT$6,888</span>
                      <span className="hidden sm:inline opacity-90">
                        ，8/17 起調漲為 NT$9,800
                      </span>
                    </span>
                    <span className="flex items-center gap-1">
                      <TimeChip value={String(countdown.days)} label="天" />
                      <TimeChip value={pad(countdown.hours)} label="時" />
                      <TimeChip value={pad(countdown.minutes)} label="分" />
                      <TimeChip value={pad(countdown.seconds)} label="秒" />
                    </span>
                  </>
                ) : (
                  <span className="font-black text-xs sm:text-sm whitespace-nowrap">
                    優惠價已調整為{" "}
                    <span className="text-yellow-300">NT$9,800</span>，8/31
                    後恢復原價，把握最後機會
                  </span>
                )}
                <span className="hidden md:inline-flex items-center px-3 py-1 rounded-full bg-white text-red-700 font-black text-xs whitespace-nowrap hover:scale-105 transition-transform">
                  立即報名 →
                </span>
              </div>
              <button
                aria-label="關閉"
                onClick={(e) => {
                  e.stopPropagation();
                  try {
                    sessionStorage.setItem(DISMISS_KEY, "1");
                  } catch {
                    /* ignore */
                  }
                  setDismissed(true);
                }}
                className="shrink-0 p-1 rounded hover:bg-white/15 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
