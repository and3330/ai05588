import { useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { PHYSICAL_CLASSES_SALES_CONFIG as CFG } from "../lib/physicalClassesSalesConfig";

const VIDEOS = [
  { title: "一個 AI 管理 50 個專案", file: "2026-12-02-ai-university-employee-pack-2-ad.mp4" },
  { title: "做社群變簡單了", file: "2026-12-02-ai-university-employee-pack-3-ad.mp4" },
  { title: "沒時間經營社群", file: "2026-12-02-ai-university-employee-pack-4-ad.mp4" },
  { title: "我的員工也都在用 AI 員工", file: "2026-12-02-ai-university-employee-pack-5-ad.mp4" },
  { title: "兩萬美金的坑", file: "2026-12-02-ai-university-employee-pack-1-ad.mp4" },
];
const VIDEO_BASE = "https://gork.b-cdn.net/staff/";

type Copy = { kicker: string; title: string; lead?: string; note: string; className: string; idPrefix: string };

const PHYSICAL_COPY: Copy = {
  kicker: "先看實際成果",
  title: `我用 ${CFG.toolName}，取代了團隊裡的剪輯師`,
  lead: "每支影片從 NT$6,000 降到 NT$300，交片更快，品質更好。",
  note: `這些影片都是${CFG.toolName}自主企劃腳本出來的結果`,
  className: "pc-panel min-w-0",
  idPrefix: "marketing-videos",
};

export function PhysicalClassesMarketingVideos({ copy = PHYSICAL_COPY }: { copy?: Copy } = {}) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState<Record<string, boolean>>({});
  const scroll = (direction: number) => {
    const track = trackRef.current;
    if (!track) return;
    track.scrollBy({
      left: direction * ((track.firstElementChild?.getBoundingClientRect().width ?? 220) + 16),
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
    });
  };

  return (
    <section className={copy.className} aria-labelledby={`${copy.idPrefix}-h`} data-testid={copy.idPrefix}>
      <div className="mb-5 sm:mb-6">
        <p className="font-mono text-[11px] font-bold tracking-[0.2em] text-primary">{copy.kicker}</p>
        <h2 id={`${copy.idPrefix}-h`} className="mt-2 text-2xl font-black leading-tight sm:text-3xl">{copy.title}</h2>
        {copy.lead && <p className="mt-4 text-base font-bold leading-relaxed text-primary">{copy.lead}</p>}
        <p className="mt-2 text-sm leading-relaxed text-[hsl(240_10%_32%)]">{copy.note}</p>
      </div>
      <div className="mb-3 flex items-center justify-between gap-3">
        <p className="text-xs text-muted-foreground">向左滑動看更多影片，點擊播放</p>
        <div className="flex gap-2">
          {([-1, 1] as const).map(direction => (
            <button
              key={direction}
              type="button"
              onClick={() => scroll(direction)}
              aria-label={direction < 0 ? "向左瀏覽行銷影片" : "向右瀏覽行銷影片"}
              aria-controls={`${copy.idPrefix}-track`}
              className="flex h-11 w-11 items-center justify-center rounded-full border border-border bg-card text-foreground transition-colors hover:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
            >
              {direction < 0 ? <ChevronLeft aria-hidden className="h-4 w-4" /> : <ChevronRight aria-hidden className="h-4 w-4" />}
            </button>
          ))}
        </div>
      </div>
      <div
        id={`${copy.idPrefix}-track`}
        ref={trackRef}
        role="region"
        aria-label={`${CFG.toolName} 行銷成果影片，共五部`}
        tabIndex={0}
        className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
      >
        {VIDEOS.map(video => (
          <article key={video.file} className="w-[70%] max-w-[240px] min-w-0 shrink-0 snap-start overflow-hidden rounded-2xl border border-border bg-card sm:w-[220px]">
            <video
              src={`${VIDEO_BASE}${video.file}#t=0.1`}
              controls
              playsInline
              preload="metadata"
              aria-label={video.title}
              className="aspect-[9/16] w-full bg-black object-contain"
              onPlay={event => {
                const current = event.currentTarget;
                trackRef.current?.querySelectorAll("video").forEach(other => {
                  if (other !== current) other.pause();
                });
              }}
              onError={() => setFailed(previous => ({ ...previous, [video.file]: true }))}
            />
            <h3 className="px-3 py-4 text-sm font-bold text-foreground">{video.title}</h3>
            {failed[video.file] && (
              <p className="px-3 pb-4 text-sm" role="status">
                影片暫時無法載入。
                <a href={`${VIDEO_BASE}${video.file}`} target="_blank" rel="noopener noreferrer" className="text-primary underline">開新分頁觀看</a>
              </p>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}
