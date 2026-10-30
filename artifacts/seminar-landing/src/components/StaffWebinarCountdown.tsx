import { Clock } from "lucide-react";
import { useRecurringSeminarCountdown } from "../hooks/useRecurringSeminarCountdown";

// Display-only, isolated from the entrepreneur timer and all checkout pricing.
export const STAFF_WEBINAR_CYCLE_SECONDS = 86400 + 14 * 60 + 52;
export const STAFF_WEBINAR_COUNTDOWN_COOKIE = "staff_webinar_countdown_end";

export function StaffWebinarCountdown({ compact = false }: { compact?: boolean } = {}) {
  const remaining = useRecurringSeminarCountdown(STAFF_WEBINAR_CYCLE_SECONDS, STAFF_WEBINAR_COUNTDOWN_COOKIE);
  const seconds = remaining ?? STAFF_WEBINAR_CYCLE_SECONDS;
  const units = [
    { label: "天", value: Math.floor(seconds / 86400) },
    { label: "時", value: Math.floor(seconds % 86400 / 3600) },
    { label: "分", value: Math.floor(seconds % 3600 / 60) },
    { label: "秒", value: seconds % 60 },
  ];
  if (compact) return <div className="min-w-0" data-testid="floating-countdown">
    <p className="flex items-center gap-1 text-[11px] font-bold text-primary"><Clock aria-hidden className="h-3 w-3" />免費體驗課倒數</p>
    <p role="timer" aria-label={`活動循環倒數：${units.map(u => `${u.value}${u.label}`).join(" ")}`} className="mt-0.5 whitespace-nowrap text-sm font-black tabular-nums text-foreground">
      {units[0].value} 天 {units.slice(1).map(u => String(u.value).padStart(2, "0")).join(" : ")}
    </p>
    <p className="text-[10px] leading-tight text-muted-foreground">循環倒數，非報名截止</p>
  </div>;
  return <div data-testid="staff-webinar-countdown" className="rounded-2xl border border-primary/20 bg-gradient-to-br from-primary/10 to-blue-50 p-4">
    <p className="mb-2 flex items-center justify-center gap-1.5 text-xs font-bold text-primary"><Clock aria-hidden className="h-4 w-4" />免費體驗課報名倒數</p>
    <div role="timer" aria-label={`活動循環倒數：${units.map(u => `${u.value}${u.label}`).join(" ")}`} className="grid grid-cols-4 gap-2">
      {units.map(unit => <div key={unit.label} className="min-w-0 text-center">
        <div className="rounded-lg bg-gradient-to-b from-primary to-cyan-500 py-1.5 text-2xl font-black tabular-nums text-white shadow-sm">{String(unit.value).padStart(2, "0")}</div>
        <span className="mt-1.5 block text-[11px] text-muted-foreground">{unit.label}</span>
      </div>)}
    </div>
    <p className="mt-3 text-center text-[11px] leading-relaxed text-muted-foreground">倒數結束自動開始下一輪，非報名截止時間。</p>
  </div>;
}
