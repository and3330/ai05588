import { useState, useEffect } from "react";
import { Clock } from "lucide-react";

// 全站統一的優惠截止時間（台北時間 2026/8/16 23:59:59）。
// 8/17 起課程調漲為 NT$9,800（伺服器端 seminar-timer 同步此期限）。
export const SEMINAR_DEADLINE_MS = new Date("2026-08-16T23:59:59+08:00").getTime();

// 所有頁面的倒數計時器都倒數到同一個固定期限；到期後 remaining 為 0，
// 各計時器 UI 自動隱藏，結帳價格由伺服器依同一期限決定。
export function useCountdownTimer() {
  const [remaining, setRemaining] = useState<number | null>(null);

  useEffect(() => {
    const tick = () => setRemaining(Math.max(0, SEMINAR_DEADLINE_MS - Date.now()));
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, []);

  return remaining;
}

export const SEMINAR_PRICE_BEFORE = 6888;
export const SEMINAR_PRICE_AFTER = 9800;

// 期限前/後應顯示的課程價格（與伺服器收款邏輯同一組常數與期限）。
export function useSeminarPricing() {
  const remaining = useCountdownTimer();
  const expired = remaining !== null && remaining <= 0;
  const price = expired ? SEMINAR_PRICE_AFTER : SEMINAR_PRICE_BEFORE;
  return { remaining, expired, price, priceLabel: `NT$ ${price.toLocaleString()}` };
}

export function CountdownTimer({ remaining }: { remaining: number | null }) {
  if (remaining === null) return null;

  // 倒數採永久循環（結束即重新倒數），不再出現「已結束」狀態。
  if (remaining <= 0) return null;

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
        <span className="text-sm font-bold text-primary">限時優惠倒數中，把握優惠價</span>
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

  // 倒數採永久循環（結束即重新倒數），不再出現「已結束」狀態。
  if (remaining <= 0) return null;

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
