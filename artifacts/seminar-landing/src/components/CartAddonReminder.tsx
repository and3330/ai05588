import { useEffect, useState } from "react";
import { ArrowRight, Clock3 } from "lucide-react";

const STORAGE_KEY = "aiu-cart-addon-reminder-v1";
const DAY_MS = 24 * 60 * 60 * 1000;

type Offer = { discountTwd: number; tripleDiscountTwd: number; quadDiscountTwd: number };

/** A shopping reminder only. Never changes prices, eligibility or checkout input. */
export function CartAddonReminder({ offer }: { offer: Offer }) {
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
  const tiers = [
    { label: "兩門課", amount: offer.discountTwd },
    { label: "三門課", amount: offer.tripleDiscountTwd },
    { label: "四門以上", amount: offer.quadDiscountTwd },
  ].filter(tier => Number.isFinite(tier.amount) && tier.amount > 0);

  return (
    <section aria-labelledby="cart-addon-reminder-title" data-testid="cart-addon-reminder"
      className="rounded-2xl border border-primary/30 bg-primary/5 p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="mb-1 flex items-center gap-1.5 text-xs font-bold text-primary">
            <Clock3 className="h-4 w-4" aria-hidden="true" />購物車加購優惠
          </p>
          <h2 id="cart-addon-reminder-title" className="text-lg font-black">24 小時加購提醒</h2>
          <p className="mt-1 text-sm">喜歡的課程一起帶走，同一筆訂單一次付款。</p>
        </div>
        <div role="timer" aria-live="off" aria-label={ended ? "加購提醒已結束" : "加購提醒剩餘時間"}
          data-testid="cart-addon-countdown"
          className="shrink-0 rounded-xl bg-slate-900 px-4 py-3 font-mono text-2xl font-bold tabular-nums tracking-wider text-white">
          {digits.join(":")}
        </div>
      </div>
      {tiers.length > 0 && (
        <ul className="mt-4 flex flex-wrap gap-2" aria-label="目前多門課合購折扣">
          {tiers.map(tier => (
            <li key={tier.label} className="rounded-lg border border-primary/20 bg-card px-3 py-2 text-sm">
              {tier.label}整筆折 <strong className="text-primary">NT${tier.amount.toLocaleString("zh-TW")}</strong>
            </li>
          ))}
        </ul>
      )}
      <a href="#checkout-add-courses"
        className="mt-3 inline-flex min-h-11 items-center gap-1 text-sm font-bold text-primary underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary">
        查看可加購課程<ArrowRight className="h-4 w-4" aria-hidden="true" />
      </a>
      <p className="mt-1 text-xs leading-relaxed text-muted-foreground" data-testid="cart-addon-reminder-note">
        {ended ? "提醒時間已結束，仍可依目前優惠加購。" : "此倒數僅為選購提醒，結束後不影響優惠或購買資格。"}
        折扣依目前方案與結帳金額為準，不與其他優惠重複計算。
      </p>
    </section>
  );
}
