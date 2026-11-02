import { useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { PHYSICAL_CLASSES_SALES_CONFIG as CFG } from "../lib/physicalClassesSalesConfig";

const VIDEOS = [
  { title: "V1 痛點", file: "aisp-v1-pain.mp4" },
  { title: "V2 會聊天 vs 會做事", file: "aisp-v2-chat-vs-work.mp4" },
  { title: "V3 AI 會亂做", file: "aisp-v3-ai-chaos.mp4" },
  { title: "V4 散落的工具", file: "aisp-v4-scattered-tools.mp4" },
  { title: "形象片 v2", file: "noncodingai-showreel-v2.mp4" },
];
const VIDEO_BASE = "https://gork.b-cdn.net/ads/ai-super-owner/";

export function PhysicalClassesMarketingVideos() {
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
    <section className="pc-panel min-w-0" aria-labelledby="marketing-videos-h" data-testid="marketing-videos">
      <div className="mb-5 sm:mb-6">
        <p className="font-mono text-[11px] font-bold tracking-[0.2em] text-primary">先看實際成果</p>
        <h2 id="marketing-videos-h" className="mt-2 text-2xl font-black leading-tight sm:text-3xl">
          首先我拿{CFG.toolName}先幫我完成了什麼?
        </h2>
        <p className="mt-4 text-base font-bold leading-relaxed">
          沒錯就是先處理每一個商業模式裡面最重要的<span className="text-primary">行銷流</span>
        </p>
        <p className="mt-2 text-sm leading-relaxed text-[hsl(240_10%_32%)]">
          這些影片都是{CFG.toolName}自主企劃腳本出來的結果
        </p>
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
              aria-controls="marketing-videos-track"
              className="flex h-11 w-11 items-center justify-center rounded-full border border-border bg-card text-foreground transition-colors hover:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
            >
              {direction < 0 ? <ChevronLeft aria-hidden className="h-4 w-4" /> : <ChevronRight aria-hidden className="h-4 w-4" />}
            </button>
          ))}
        </div>
      </div>
      <div
        id="marketing-videos-track"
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
