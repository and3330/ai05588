import { useEffect, useState } from "react";
import { Flame } from "lucide-react";

export function CourseEnrollmentProgress() {
  const [count, setCount] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    fetch(`${import.meta.env.BASE_URL}api/course-stats/vibecoding`, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("無法取得課程人數");
        const data = await response.json();
        if (!Number.isSafeInteger(data.count) || data.count < 0) throw new Error("課程人數格式錯誤");
        setCount(data.count);
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, []);

  const total = count === null ? null : 200 + count;
  return (
    <div className="mx-auto mt-6 max-w-md rounded-xl border border-primary/20 bg-primary/5 p-4 text-left" aria-live="polite">
      <div className="flex items-center gap-1.5 text-sm font-bold">
        <Flame className="h-4 w-4 shrink-0 text-orange-500" />
        <span>課程報名人數</span>
        {total !== null && <span className="ml-auto tabular-nums">{total.toLocaleString("en-US")}／100 人</span>}
      </div>
      {total === null ? (
        <p className="mt-2 text-xs text-muted-foreground">{failed ? "暫時無法取得課程人數，請重新整理。" : "正在載入課程人數…"}</p>
      ) : (
        <div className="mt-2">
          <div role="progressbar" aria-label="課程報名進度" aria-valuemin={0} aria-valuemax={100} aria-valuenow={100} aria-valuetext={`${total} 人，目標 100 人，已達標`} className="h-2.5 overflow-hidden rounded-full bg-muted">
            <div className="h-full w-full rounded-full bg-gradient-to-r from-primary to-accent" />
          </div>
          <p className="mt-1 text-[11px] text-muted-foreground">課程報名目標 100 人</p>
        </div>
      )}
    </div>
  );
}