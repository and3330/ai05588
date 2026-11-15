import { useEffect, useState } from "react";

const STORAGE_KEY = "aiu-cart-addon-reminder-v1";
const DAY_MS = 24 * 60 * 60 * 1000;

/** A shopping reminder only. Never changes prices, eligibility or checkout input. */
export function CartAddonReminder() {
  const [deadline, setDeadline] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const started = Date.now();
    let end = started + DAY_MS;
    try {
      const saved = Number(localStorage.getItem(STORAGE_KEY));
      if (Number.isSafeInteger(saved) && saved > 0 && saved <= end) end = saved;
      else localStorage.setItem(STORAGE_KEY, String(end));
    } catch {
      // Storage-disabled browsers still get a reminder for this visit.
    }
    setDeadline(end);
    setNow(started);
    const tick = () => setNow(Date.now());
    const interval = window.setInterval(tick, 1000);
    window.addEventListener("focus", tick);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", tick);
      document.removeEventListener("visibilitychange", tick);
    };
  }, []);

  const seconds = deadline === null ? null : Math.max(0, Math.ceil((deadline - now) / 1000));
  const ended = seconds === 0;
  const digits = seconds === null ? ["--", "--", "--"] : [
    Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60,
  ].map(value => String(value).padStart(2, "0"));
  return (
    <section aria-labelledby="cart-addon-reminder-title" data-testid="cart-addon-reminder"
      className="rounded-xl border border-primary/20 bg-gradient-to-r from-primary/10 to-accent/10 p-4 text-center">
        <h2 id="cart-addon-reminder-title" className="mb-3 text-sm font-bold text-primary">
          優惠只剩下
        </h2>
        <div role="timer" aria-live="off" aria-label={ended ? "加購提醒已結束" : "加購提醒剩餘時間"}
          data-testid="cart-addon-countdown"
          data-time={digits.join(":")}
          className="flex items-center justify-center gap-2">
          {digits.map((value, index) => (
            <div key={index} className="flex items-center gap-2">
              {index > 0 && <span aria-hidden="true" className="text-xl font-bold text-primary/60">:</span>}
              <div className="min-w-14 rounded-lg bg-gradient-to-b from-primary to-accent px-3 py-2 text-white">
                <span className="block text-2xl font-black tabular-nums">{value}</span>
                <span className="block text-xs">{["時", "分", "秒"][index]}</span>
              </div>
            </div>
          ))}
        </div>
      <p className="sr-only" data-testid="cart-addon-reminder-note">
        {ended ? "提醒時間已結束，仍可依目前優惠加購。" : "此倒數僅為選購提醒，結束後不影響優惠或購買資格。"}
        折扣依目前方案與結帳金額為準，不與其他優惠重複計算。
      </p>
    </section>
  );
}
