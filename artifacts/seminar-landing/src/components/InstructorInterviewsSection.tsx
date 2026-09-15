import { useRef } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { DeferredVimeo } from "./DeferredVimeo";

const interviews = [
  { id: "1227000903", title: "學員真實案例－蛋糕網站" },
  { id: "1227000904", title: "AI 軟體怎麼選擇" },
  { id: "1227000902", title: "關於小安老師" },
];

export function InstructorInterviewsSection() {
  const trackRef = useRef<HTMLDivElement>(null);
  const scroll = (direction: number) => {
    const track = trackRef.current;
    if (!track) return;
    track.scrollBy({
      left: direction * ((track.firstElementChild?.getBoundingClientRect().width ?? 320) + 20),
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
    });
  };
  return (
    <section aria-labelledby="instructor-interviews-title" className="bg-background py-14">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <h2 id="instructor-interviews-title" className="mb-8 text-center text-2xl font-bold text-foreground sm:text-3xl">
          看更多小安老師的採訪
        </h2>
        <div className="mb-3 flex items-center justify-between gap-3">
          <p className="text-xs text-muted-foreground">左右滑動，點擊觀看採訪</p>
          <div className="flex gap-2">
            {([-1, 1] as const).map((direction) => (
              <button key={direction} type="button" onClick={() => scroll(direction)} aria-label={direction < 0 ? "向左瀏覽採訪" : "向右瀏覽採訪"} aria-controls="instructor-interviews-track" className="rounded-full border border-border p-2 text-foreground hover:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">
                {direction < 0 ? <ChevronLeft className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
              </button>
            ))}
          </div>
        </div>
        <div
          ref={trackRef}
          id="instructor-interviews-track"
          className="flex snap-x snap-mandatory gap-5 overflow-x-auto pb-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
          data-testid="instructor-interviews"
          role="region"
          aria-label="小安老師採訪影片"
          tabIndex={0}
        >
          {interviews.map((video) => (
            <article key={video.id} className="w-[90%] min-w-0 shrink-0 snap-start overflow-hidden rounded-xl border border-border bg-card md:w-[80%]">
              <div className="relative aspect-video bg-black">
                <DeferredVimeo
                  videoId={video.id}
                  title={video.title}
                  posterUrl={`${import.meta.env.BASE_URL}images/vimeo-${video.id}.jpg`}
                  aspectRatio="landscape"
                />
              </div>
              <div className="p-4">
                <h3 className="text-base font-bold text-foreground">{video.title}</h3>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}