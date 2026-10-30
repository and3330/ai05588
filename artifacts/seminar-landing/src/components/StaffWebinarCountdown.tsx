import { Clock } from "lucide-react";
import { useRecurringSeminarCountdown } from "../hooks/useRecurringSeminarCountdown";

// Display-only, isolated from the entrepreneur timer and all checkout pricing.
export const STAFF_WEBINAR_CYCLE_SECONDS = 86400 + 14 * 60 + 52;
export const STAFF_WEBINAR_COUNTDOWN_COOKIE = "staff_webinar_countdown_end";

export function StaffWebinarCountdown() {
  const remaining = useRecurringSeminarCountdown(STAFF_WEBINAR_CYCLE_SECONDS, STAFF_WEBINAR_COUNTDOWN_COOKIE);
  const seconds = remaining ?? STAFF_WEBINAR_CYCLE_SECONDS;
  const units = [
    { label: "天", value: Math.floor(seconds / 86400) },
    { label: "時", value: Math.floor(seconds % 86400 / 3600) },
    { label: "分", value: Math.floor(seconds % 3600 / 60) },
    { label: "秒", value: seconds % 60 },
  ];
  return <div data-testid="staff-webinar-countdown" className="rounded-2xl border border-primary/20 bg-gradient-to-br from-primary/10 to-blue-50 p-4">
    <p className="mb-3 flex items-center justify-center gap-1.5 text-xs font-bold text-primary"><Clock aria-hidden className="h-4 w-4" />免費說明會 · 活動循環倒數</p>
    <div role="timer" aria-label={`活動循環倒數：${units.map(u => `${u.value}${u.label}`).join(" ")}`} className="grid grid-cols-4 gap-2">
      {units.map(unit => <div key={unit.label} className="min-w-0 text-center">
        <div className="rounded-xl bg-gradient-to-br from-primary to-blue-500 py-2.5 text-2xl font-black tabular-nums text-white shadow-sm">{String(unit.value).padStart(2, "0")}</div>
        <span className="mt-1.5 block text-[11px] text-muted-foreground">{unit.label}</span>
      </div>)}
    </div>
    <p className="mt-3 text-center text-[11px] leading-relaxed text-muted-foreground">倒數結束自動開始下一輪，非報名截止時間。</p>
  </div>;
}
