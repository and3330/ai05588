import { Play } from "lucide-react";

export function IntroVideo() {
  return (
    <div
      data-testid="home-intro-video"
      className="mb-6 overflow-hidden rounded-2xl border border-white/15 bg-[#111111] shadow-xl shadow-black/15"
    >
      <div className="flex items-center gap-3 border-b border-white/10 px-4 py-3 sm:px-5 sm:py-4">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-amber-300/25 bg-amber-300/10 text-amber-300">
          <Play className="h-4 w-4" fill="currentColor" />
        </span>
        <div className="min-w-0">
          <h2 className="text-sm font-bold leading-relaxed text-white sm:text-base">
            AI 創業家｜打造你第一個收入系統
          </h2>
          <p className="text-xs text-white/50">AI大學|AI University · 前導影片</p>
        </div>
      </div>
      <div className="relative aspect-video bg-black">
        <iframe
          src="https://player.vimeo.com/video/1197120587?badge=0&autopause=1&playsinline=1&dnt=1"
          title="AI 創業家前導影片"
          loading="lazy"
          allow="autoplay; fullscreen; picture-in-picture; encrypted-media; clipboard-write"
          allowFullScreen
          className="absolute inset-0 h-full w-full border-0"
        />
      </div>
      <div className="border-t border-white/10 px-4 py-2 text-right">
        <a
          href="https://vimeo.com/1197120587"
          target="_blank"
          rel="noopener noreferrer"
          className="text-xs text-white/60 underline underline-offset-4 hover:text-white"
        >
          無法播放？前往 Vimeo 觀看
        </a>
      </div>
    </div>
  );
}