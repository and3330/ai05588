import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Flame } from "lucide-react";

export const PURCHASE_GOAL = 100;
export const PURCHASE_BASE = 200;

function useCountUp(target: number, duration = 1600) {
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (target <= 0) {
      setValue(0);
      return;
    }
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setValue(Math.round(target * eased));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, duration]);
  return value;
}

/** Fetches the funding count once and returns base + real enrollment count (0 until loaded). */
export function useCourseFundingCount() {
  const [purchaseCount, setPurchaseCount] = useState(0);
  useEffect(() => {
    let cancelled = false;
    fetch("/api/course-stats/vibecoding")
      .then((r) => r.json())
      .then((d) => {
        if (!cancelled && typeof d?.count === "number") setPurchaseCount(PURCHASE_BASE + d.count);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);
  return purchaseCount;
}

export function FundingProgressBar({ count }: { count: number }) {
  const animatedCount = useCountUp(count);
  const progressWidth = Math.min(100, count > 0 ? (count / PURCHASE_GOAL) * 100 : 0);

  if (count <= 0) return null;

  return (
    <div>
      <div className="flex items-center justify-between text-sm mb-2">
        <span className="font-bold inline-flex items-center gap-1.5">
          <Flame className="w-4 h-4 text-orange-500" />
          已報名人數 <span className="tabular-nums">{animatedCount.toLocaleString()}</span>
          <span className="text-muted-foreground font-normal">/ {PURCHASE_GOAL} 人</span>
        </span>
      </div>
      <div className="h-2.5 rounded-full bg-muted overflow-hidden">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${progressWidth}%` }}
          transition={{ duration: 1.2, ease: "easeOut" }}
          className="h-full bg-gradient-to-r from-primary via-accent to-primary rounded-full"
        />
      </div>
      <p className="text-[11px] text-muted-foreground mt-1.5">
        {count >= PURCHASE_GOAL
          ? `募資目標 ${PURCHASE_GOAL} 人已大幅超標,感謝 ${count.toLocaleString()} 位學員的支持`
          : `募資目標 ${PURCHASE_GOAL} 人,已有 ${count.toLocaleString()} 位學員加入`}
      </p>
    </div>
  );
}
