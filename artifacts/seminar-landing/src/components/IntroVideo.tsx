export function IntroVideo() {
  return (
    <div
      data-testid="home-intro-video"
      className="relative mb-6 aspect-video w-full overflow-hidden rounded-2xl bg-black shadow-xl shadow-black/15"
    >
        <iframe
          src="https://player.vimeo.com/video/1226999921?badge=0&autopause=1&playsinline=1&dnt=1&muted=0"
          title="AI 創業家前導影片"
          loading="lazy"
          allow="autoplay; fullscreen; picture-in-picture; encrypted-media; clipboard-write"
          allowFullScreen
          className="absolute inset-0 h-full w-full border-0"
        />
    </div>
  );
}