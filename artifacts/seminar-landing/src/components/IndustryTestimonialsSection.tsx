import { useRef } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { DeferredVimeo } from "./DeferredVimeo";

const videos = [
  { id: "1226999920", title: "為什麼要上課?" },
  { id: "1226999922", title: "講師\\顧問+" },
  { id: "1227004626", title: "POS點餐系統" },
  { id: "1226999927", title: "客戶管理工具+" },
  { id: "1227004797", title: "戰鬥陀螺網站" },
  { id: "1227000011", title: "報價單生產器" },
];

export function IndustryTestimonialsSection() {
  const trackRef = useRef<HTMLDivElement>(null);

  const scroll = (direction: number) => {
    const track = trackRef.current;
    if (!track) return;
    const card = track.firstElementChild as HTMLElement | null;
    track.scrollBy({
      left: direction * ((card?.offsetWidth ?? 240) + 16),
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
    });
  };

  return (
    <section className="relative bg-background py-24" aria-labelledby="industry-testimonials-title">
      <div className="container mx-auto min-w-0 px-4 sm:px-6 lg:px-8">
        <div className="mb-8 text-center">
          <h2 id="industry-testimonials-title" className="mb-4 text-3xl font-bold leading-tight text-foreground md:text-4xl">
            每個行業的真實見證
          </h2>
          <p className="text-base leading-relaxed text-muted-foreground sm:text-lg">
            一套系統，幫各行各業創造最完整的結果
          </p>
        </div>

        <div className="mb-3 flex items-center justify-between gap-3">
          <p className="text-xs text-muted-foreground">左右滑動，點擊播放 6 支影片</p>
          <div className="flex gap-2">
            <button type="button" onClick={() => scroll(-1)} aria-label="向左瀏覽見證影片" aria-controls="industry-testimonials-track" className="rounded-full border border-border p-2 text-foreground transition-colors hover:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button type="button" onClick={() => scroll(1)} aria-label="向右瀏覽見證影片" aria-controls="industry-testimonials-track" className="rounded-full border border-border p-2 text-foreground transition-colors hover:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div
          id="industry-testimonials-track"
          ref={trackRef}
          tabIndex={0}
          role="region"
          aria-label="行業見證影片"
          className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary [scrollbar-color:var(--primary)_transparent]"
        >
          {videos.map((video) => (
            <div key={video.id} data-testid="testimonial-video" className="w-[70%] min-w-0 shrink-0 snap-start sm:w-[calc((100%-2rem)/3)]">
              <div className="overflow-hidden rounded-xl border border-border bg-black">
                <DeferredVimeo
                  videoId={video.id}
                  title={video.title}
                  posterUrl={`${import.meta.env.BASE_URL}images/vimeo-${video.id}.jpg`}
                />
              </div>
              <h3 className="mt-3 text-center text-sm font-bold text-foreground">{video.title}</h3>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}