import { useEffect, useRef, useState } from "react";
import { ArrowRight, ChevronLeft, ChevronRight, ExternalLink, Globe, Loader2 } from "lucide-react";

interface StudentWork {
  id: number;
  title: string;
  url: string;
  screenshotUrl: string | null;
  description: string | null;
  userName: string | null;
}

function safeUrl(value: string | null): string | undefined {
  if (!value) return undefined;
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) ? url.href : undefined;
  } catch {
    return undefined;
  }
}

export function StudentShowcaseSection({ title = "不誇張，老師真的帶著學員實現成果", label = "學員成果", description = "教 AI 的老師很多，我們做得到讓學員有成果。", headingId = "student-results-title", className = "bg-background py-24", compact = false }: { title?: string; label?: string; description?: string; headingId?: string; className?: string; compact?: boolean } = {}) {
  const [works, setWorks] = useState<StudentWork[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const trackRef = useRef<HTMLDivElement>(null);
  const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(false);
    fetch("/api/showcase-websites/public?type=student", { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("無法載入學員作品");
        const data = await response.json();
        if (!Array.isArray(data)) throw new Error("學員作品資料格式錯誤");
        return data as StudentWork[];
      })
      .then(setWorks)
      .catch(() => { if (!controller.signal.aborted) setError(true); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [attempt]);

  const scroll = (direction: number) => {
    const track = trackRef.current;
    if (!track) return;
    track.scrollBy({
      left: direction * (((track.firstElementChild as HTMLElement | null)?.offsetWidth ?? 132) + (parseFloat(getComputedStyle(track).columnGap) || 0)),
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
    });
  };

  return (
    <section className={className} aria-labelledby={headingId}>
      <div className={compact ? "min-w-0" : "container mx-auto min-w-0 px-4 sm:px-6 lg:px-8"}>
        <div className={compact ? "mb-5" : "mx-auto mb-8 max-w-3xl text-center"}>
          <h2 id={headingId} className={compact ? "text-2xl font-black leading-tight text-foreground sm:text-3xl" : "mb-6 text-3xl font-bold leading-tight text-foreground md:text-4xl"}>{title}</h2>
          {!compact && <>
          <h3 className="mb-3 text-xl font-bold text-primary">{label}</h3>
          <p className="text-base leading-relaxed text-muted-foreground sm:text-lg">
            {description}
          </p>
          </>}
        </div>

        {import.meta.env.SSR ? null : loading ? (
          <div role="status" className="flex items-center justify-center gap-2 py-16 text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin" />載入學員作品中…
          </div>
        ) : error ? (
          <div role="alert" className="rounded-xl border border-border p-8 text-center">
            <p className="mb-3 text-muted-foreground">暫時無法載入學員作品</p>
            <button type="button" onClick={() => setAttempt((value) => value + 1)} className="text-sm font-bold text-primary underline">重新載入</button>
          </div>
        ) : works.length === 0 ? (
          <p className="py-12 text-center text-muted-foreground">目前尚無已公開的學員作品。</p>
        ) : (
          <>
            <div className="mb-3 flex items-center justify-between gap-2">
              <p className="text-xs text-muted-foreground">{compact ? "AI創業家學員網站 · 左右滑動查看" : `共 ${works.length} 件學員作品 · 左右滑動查看`}</p>
              <div className="flex gap-2">
                {([-1, 1] as const).map((direction) => (
                  <button key={direction} type="button" onClick={() => scroll(direction)} aria-label={direction < 0 ? "向左瀏覽學員作品" : "向右瀏覽學員作品"} aria-controls="student-results-track" className="rounded-full border border-border p-2 hover:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">
                    {direction < 0 ? <ChevronLeft className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                  </button>
                ))}
              </div>
            </div>
            <div id="student-results-track" ref={trackRef} role="region" aria-label="學員作品列表" tabIndex={0} className="flex snap-x snap-proximity gap-2 sm:gap-3 overflow-x-auto pb-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">
              {works.map((work) => (
                <a key={work.id} href={safeUrl(work.url)} target="_blank" rel="noopener noreferrer" data-testid="student-work-card" className="group block w-[132px] sm:w-[150px] md:w-[160px] min-w-0 shrink-0 snap-start overflow-hidden rounded-xl border border-border bg-card transition-colors hover:border-primary/50">
                  <div className="relative aspect-[16/10] overflow-hidden bg-muted">
                    <div className="absolute inset-0 flex items-center justify-center"><Globe className="h-10 w-10 text-primary/30" /></div>
                    {safeUrl(work.screenshotUrl) && (
                      <img src={safeUrl(work.screenshotUrl)} alt={work.title} loading="lazy" decoding="async" onError={(event) => { event.currentTarget.style.display = "none"; }} className="relative h-full w-full object-cover object-top" />
                    )}
                  </div>
                  <div className="p-2.5">
                    <h4 className="mb-1.5 min-h-8 line-clamp-2 text-xs leading-snug font-bold text-foreground group-hover:text-primary">{work.title}</h4>
                    {work.description && <p className="mb-2 line-clamp-2 text-[10px] leading-relaxed text-muted-foreground">{work.description}</p>}
                    <div className="flex items-center justify-between gap-1 text-[10px]">
                      <span className="min-w-0 truncate text-muted-foreground">{work.userName}</span>
                      {safeUrl(work.url) && <span className="inline-flex shrink-0 items-center gap-1 text-primary">查看作品<ExternalLink className="h-3 w-3" /></span>}
                    </div>
                  </div>
                </a>
              ))}
            </div>
          </>
        )}

        {!compact && <div className="mt-6 text-center">
          <a href={`${basePath}/showcase`} className="inline-flex items-center gap-2 rounded-full border border-primary/30 px-4 py-2 text-sm font-semibold text-primary transition-colors hover:bg-primary/10">
            前往學員作品區域（看更多）<ArrowRight className="h-4 w-4" />
          </a>
        </div>}
      </div>
    </section>
  );
}