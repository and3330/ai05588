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
        <div className="grid grid-cols-1 gap-5 md:grid-cols-3" data-testid="instructor-interviews">
          {interviews.map((video) => (
            <article key={video.id} className="min-w-0 overflow-hidden rounded-xl border border-border bg-card">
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
                <h3 className="mb-2 text-sm font-bold text-foreground">{video.title}</h3>
                <a
                  href={`https://vimeo.com/${video.id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs text-muted-foreground underline underline-offset-4 hover:text-primary"
                >
                  前往 Vimeo 觀看
                </a>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}