import { useRef } from "react";
import { ChevronLeft, ChevronRight, Play } from "lucide-react";

const slots = Array.from({ length: 6 }, (_, index) => index + 1);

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
          <p className="text-xs text-muted-foreground">左右滑動，查看 6 個影片預留位置</p>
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
          aria-label="行業見證影片，尚未上架"
          className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary [scrollbar-color:var(--primary)_transparent]"
        >
          {slots.map((slot) => (
            <div key={slot} data-testid="testimonial-placeholder" className="w-[70%] min-w-0 shrink-0 snap-start sm:w-[calc((100%-2rem)/3)]">
              <div className="relative flex aspect-[9/16] flex-col items-center justify-center overflow-hidden rounded-xl border border-white/15 bg-gradient-to-b from-[#242424] to-[#0d0d0d]">
                <span className="absolute left-3 top-3 rounded-md border border-white/10 bg-white/5 px-2 py-1 text-xs text-white/50">
                  {String(slot).padStart(2, "0")}
                </span>
                <span aria-hidden="true" className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-amber-400/20 text-amber-300">
                  <Play className="h-6 w-6 translate-x-0.5" fill="currentColor" />
                </span>
                <p className="text-sm font-medium text-white/65">影片待上架</p>
                <p className="mt-1 text-xs text-white/35">見證影片 {String(slot).padStart(2, "0")}</p>
              </div>
              <p className="mt-3 text-center text-sm font-bold text-muted-foreground">行業待填寫</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}