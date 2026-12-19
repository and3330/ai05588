import { useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

const videoFiles = [
  "class-one-day",
  "class-ai-system-anxiety",
  "testimonial-xiangu",
  "testimonial-wilson",
  "testimonial-xuhao-v2",
  "testimonial-ruirui-v2",
];

export function StudentVideoTestimonials({ layout = "course" }: { layout?: "course" | "physical" }) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [failedVideos, setFailedVideos] = useState<string[]>([]);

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
    <section className={layout === "physical" ? "pc-panel min-w-0" : "relative bg-background py-24"} aria-labelledby="student-video-testimonials-title">
      <div className={layout === "physical" ? "min-w-0" : "container mx-auto min-w-0 px-4 sm:px-6 lg:px-8"}>
        <div className="mb-8 text-center">
          <h2 id="student-video-testimonials-title" className="mb-4 text-3xl font-bold leading-tight text-foreground md:text-4xl">
            學員見證
          </h2>
          <p className="text-base leading-relaxed text-muted-foreground sm:text-lg">
            聽聽學員的真實上課心得
          </p>
        </div>

        <div className="mb-3 flex items-center justify-between gap-3">
          <p className="text-xs text-muted-foreground">向左滑動看更多，點擊播放 6 支影片</p>
          <div className="flex gap-2">
            <button type="button" onClick={() => scroll(-1)} aria-label="向左瀏覽學員見證" aria-controls="student-video-testimonials-track" className="flex h-11 w-11 items-center justify-center rounded-full border border-border text-foreground transition-colors hover:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <button type="button" onClick={() => scroll(1)} aria-label="向右瀏覽學員見證" aria-controls="student-video-testimonials-track" className="flex h-11 w-11 items-center justify-center rounded-full border border-border text-foreground transition-colors hover:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div
          id="student-video-testimonials-track"
          ref={trackRef}
          tabIndex={0}
          role="region"
          aria-label="學員見證影片，可左右捲動"
          className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary [scrollbar-color:var(--primary)_transparent]"
        >
          {videoFiles.map((file, index) => {
            const title = `學員見證 ${String(index + 1).padStart(2, "0")}`;
            const url = `https://gork.b-cdn.net/videos/class-testimonials/${file}.mp4`;
            return (
              <div key={file} data-testid="student-testimonial-video" className={layout === "physical"
                ? "w-[70%] max-w-[240px] min-w-0 shrink-0 snap-start sm:w-[220px]"
                : "w-[70%] min-w-0 shrink-0 snap-start sm:w-[calc((100%-2rem)/3)]"}>
                <div className="overflow-hidden rounded-xl border border-border bg-black">
                  <video
                    src={`${url}#t=0.1`}
                    controls
                    playsInline
                    preload="metadata"
                    aria-label={title}
                    className="aspect-[9/16] w-full object-contain focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
                    onPlay={(event) => {
                      trackRef.current?.querySelectorAll("video").forEach((video) => {
                        if (video !== event.currentTarget) video.pause();
                      });
                    }}
                    onError={() => setFailedVideos((current) => current.includes(file) ? current : [...current, file])}
                  >
                    您的瀏覽器不支援影片播放。
                  </video>
                </div>
                <h3 className="mt-3 text-center text-sm font-bold text-foreground">{title}</h3>
                {failedVideos.includes(file) && (
                  <p role="status" className="mt-2 text-center text-sm text-muted-foreground">
                    影片暫時無法載入，請
                    <a href={url} target="_blank" rel="noopener noreferrer" className="ml-1 underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">
                      開啟影片重試<span className="sr-only">（另開分頁）</span>
                    </a>
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
