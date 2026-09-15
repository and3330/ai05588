const interviews = [
  { id: "1227000903", title: "學員真實案例－蛋糕網站" },
  { id: "1227000904", title: "AI 軟體怎麼選擇" },
  { id: "1227000902", title: "關於小安老師" },
];

export function InstructorInterviewsSection() {
  return (
    <section aria-labelledby="instructor-interviews-title" className="bg-background py-14">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <h2 id="instructor-interviews-title" className="mb-8 text-center text-2xl font-bold text-foreground sm:text-3xl">
          看更多小安老師的採訪
        </h2>
        <p className="mb-3 text-xs text-muted-foreground md:hidden">左右滑動，查看更多採訪</p>
        <div
          className="flex snap-x snap-mandatory gap-5 overflow-x-auto pb-4 md:grid md:grid-cols-2 md:overflow-visible md:pb-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
          data-testid="instructor-interviews"
          role="region"
          aria-label="小安老師採訪影片"
          tabIndex={0}
        >
          {interviews.map((video) => (
            <article key={video.id} className="w-[90%] min-w-0 shrink-0 snap-start overflow-hidden rounded-xl border border-border bg-card md:w-auto">
              <div className="relative aspect-video bg-black">
                <iframe
                  src={`https://player.vimeo.com/video/${video.id}?badge=0&autopause=1&playsinline=1&dnt=1`}
                  title={video.title}
                  loading="lazy"
                  allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
                  allowFullScreen
                  className="absolute inset-0 h-full w-full border-0"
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