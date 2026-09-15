import { useEffect, useState } from "react";
import {
  AlertTriangle,
  CalendarDays,
  Check,
  Clock3,
  Flame,
  Gift,
  GraduationCap,
  MonitorPlay,
} from "lucide-react";
import { openSeminarRegistration } from "../lib/seminar";
import { useRecurringSeminarCountdown } from "../hooks/useRecurringSeminarCountdown";

function useCountUp(target: number | null, duration = 1000) {
  const [value, setValue] = useState(0);

  useEffect(() => {
    if (target === null) {
      setValue(0);
      return;
    }

    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setValue(Math.round(target * eased));
      if (progress < 1) raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, duration]);

  return value;
}

function CountdownUnit({ value, label }: { value: number; label: string }) {
  return (
    <div className="min-w-0 flex-1 text-center">
      <div className="rounded-lg bg-gradient-to-b from-primary to-accent px-1.5 py-1.5 sm:px-2 sm:py-2">
        <span className="text-xl sm:text-2xl font-black text-white tabular-nums">
          {value.toString().padStart(2, "0")}
        </span>
      </div>
      <span className="mt-1 block text-[10px] text-muted-foreground">{label}</span>
    </div>
  );
}

export function FreeSeminarCard() {
  const remaining = useRecurringSeminarCountdown();
  const [courseCount, setCourseCount] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;

    // This endpoint counts paid enrollments for the vibecoding course, not
    // registrations for the free webinar. Keep that distinction explicit in
    // the label below and never add a display-only base number.
    fetch("/api/course-stats/vibecoding")
      .then((response) => {
        if (!response.ok) throw new Error("無法取得報名統計");
        return response.json();
      })
      .then((data) => {
        if (!cancelled && typeof data?.count === "number" && Number.isFinite(data.count)) {
          setCourseCount(data.count);
        }
      })
      .catch(() => {
        // The card remains useful when the optional enrollment statistic is unavailable.
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const animatedCourseCount = useCountUp(courseCount);
  const totalSeconds = remaining === null ? null : Math.max(0, remaining);
  const days = totalSeconds === null ? 0 : Math.floor(totalSeconds / 86400);
  const hours = totalSeconds === null ? 0 : Math.floor((totalSeconds % 86400) / 3600);
  const minutes = totalSeconds === null ? 0 : Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds === null ? 0 : totalSeconds % 60;

  return (
    <div className="overflow-hidden rounded-2xl border-2 border-primary/30 bg-card shadow-xl shadow-primary/10">
      <div className="border-b border-border bg-gradient-to-br from-primary/10 to-accent/5 p-5 sm:p-6">
        <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-primary/15 px-2.5 py-1 text-[11px] font-bold text-primary">
          <GraduationCap className="h-3.5 w-3.5" />
          免費線上體驗課
        </div>
        <h2 className="text-xl font-black leading-tight sm:text-2xl">AI 創業家免費體驗課</h2>
        <p className="mt-2 text-xs leading-relaxed text-muted-foreground sm:text-sm">
          把 AI 變成一個可實際運行、產生收入的事業
        </p>

        {courseCount !== null && (
          <div className="mt-4 inline-flex items-center gap-1.5 text-sm font-bold">
            <Flame className="h-4 w-4 text-orange-500" />
            <span>已報名課程人數</span>
            <span className="tabular-nums">{animatedCourseCount.toLocaleString()}</span>
          </div>
        )}
        {courseCount !== null && (
          <div className="mt-2">
            <div className="h-2.5 overflow-hidden rounded-full bg-muted">
              <div className="h-full rounded-full bg-gradient-to-r from-primary to-accent" style={{ width: `${Math.min(100, Math.max(0, courseCount))}%` }} />
            </div>
            <p className="mt-1 text-[11px] text-muted-foreground">課程報名目標 100 人</p>
          </div>
        )}
      </div>

      <div className="space-y-4 p-5 sm:p-6">
        <div className="rounded-xl border border-primary/20 bg-muted/40 p-4">
          <div className="mb-3 flex items-start gap-2">
            <MonitorPlay className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
            <p className="text-sm font-black leading-snug">AI 創業家打造你第一個收入系統</p>
          </div>

          <div className="space-y-2.5 text-xs leading-relaxed text-muted-foreground">
            <div className="flex items-start gap-2">
              <Gift className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
              <span>
                <span className="font-bold text-foreground">完課就送課程精華筆記</span>
              </span>
            </div>
            <div className="flex items-start gap-2">
              <CalendarDays className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
              <span>日期：依線上說明會場次時間</span>
            </div>
            <div className="flex items-start gap-2">
              <Clock3 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
              <span>時間：約 30～50 分鐘</span>
            </div>
            <div className="flex items-start gap-2">
              <MonitorPlay className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
              <span>上課方式：線上上課（報名之後透過信箱提供直播連結）</span>
            </div>
          </div>
        </div>

        <div className="flex items-start gap-2 rounded-xl border border-orange-400/40 bg-orange-500/10 px-3 py-2.5 text-xs font-bold leading-relaxed text-orange-800 dark:text-orange-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>請務必加入 LINE 領取 100 萬創業公式</span>
        </div>

        {remaining !== null && (
          <div className="rounded-xl border border-primary/20 bg-gradient-to-r from-primary/10 to-accent/10 p-3">
            <div className="mb-2 flex items-center justify-center gap-1.5">
              <Clock3 className="h-3.5 w-3.5 text-primary" />
              <span className="text-xs font-bold text-primary">免費體驗課報名倒數</span>
            </div>
            <div className="flex items-start gap-1">
              <CountdownUnit value={days} label="天" />
              <span className="pt-2 text-lg font-bold text-primary/60">:</span>
              <CountdownUnit value={hours} label="時" />
              <span className="pt-2 text-lg font-bold text-primary/60">:</span>
              <CountdownUnit value={minutes} label="分" />
              <span className="pt-2 text-lg font-bold text-primary/60">:</span>
              <CountdownUnit value={seconds} label="秒" />
            </div>
            <p className="mt-2 text-center text-[10px] text-muted-foreground">
              倒數結束後自動開始下一輪
            </p>
          </div>
        )}

        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold text-muted-foreground">體驗課費用</p>
            <div className="mt-0.5 flex items-baseline gap-2">
              <span className="text-sm text-muted-foreground line-through">NT$3,200</span>
              <span className="text-3xl font-black leading-none text-primary">NT$0</span>
            </div>
          </div>
          <span className="rounded-md bg-red-500/15 px-2 py-1 text-[11px] font-black text-red-500">限時免費</span>
        </div>

        <button
          type="button"
          onClick={() => openSeminarRegistration("home_free_seminar_card")}
          className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-primary to-accent px-4 py-3 text-sm font-black text-white shadow-lg shadow-primary/25 transition-all hover:-translate-y-0.5 hover:shadow-xl hover:shadow-primary/40"
        >
          <Check className="h-4 w-4" />
          報名說明會
        </button>
      </div>
    </div>
  );
}