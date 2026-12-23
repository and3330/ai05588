import React from "react";
import { Link, useLocation, useParams } from "wouter";
import { Check, ChevronDown, ChevronLeft, Lock } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import {
  getGetLessonBySlugQueryKey, getGetLessonsQueryKey, useCompleteLesson, useGetLessonBySlug, useGetLessons,
  type LessonDetail, type LessonSummary,
} from "@workspace/api-client-react";
import { BigButton, BigLink, EasyCard, EasyError, EasyLoading, EasyTitle } from "@/components/easy/easy-ui";
import { CohortReplayLinks } from "@/components/cohorts/cohort-replay-links";
import { LessonAttachments } from "@/components/lesson-attachments";
import { SlideViewer } from "@/components/slide-viewer";
import { VimeoPlayer } from "@/components/vimeo-player";
import { getToolById } from "@/lib/ai-tools-config";
import { lessonStep, spokenDay } from "@/lib/easy-mode";
import { gammaEmbed, googleSlidesEmbed, resolveImageUrl } from "@/lib/lesson-embeds";

type OutlineLesson = LessonSummary & { tierLocked?: boolean };

export default function EasyLesson() {
  const { slug = "" } = useParams<{ slug: string }>();
  // A new lesson starts clean: no message or finished state left over from the one before.
  return <Lesson key={slug} slug={slug} />;
}

function Lesson({ slug }: { slug: string }) {
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const { data: lesson, isLoading, error, refetch } = useGetLessonBySlug(slug);
  const { data: all, isFetching: outlineLoading } = useGetLessons();
  const [message, setMessage] = React.useState("");
  const complete = useCompleteLesson({
    mutation: {
      onSuccess: () => {
        setMessage("");
        void queryClient.invalidateQueries({ queryKey: getGetLessonsQueryKey() });
        void queryClient.invalidateQueries({ queryKey: getGetLessonBySlugQueryKey(slug) });
      },
      onError: () => setMessage("剛才沒有記錄成功，請再按一次「我上完了」。"),
    },
  });

  if (isLoading) return <EasyLoading />;
  if (!lesson) {
    const reason = (error as { data?: { message?: string } | null } | null)?.data?.message;
    return (
      <div className="space-y-4">
        <EasyError message={reason || "這堂課現在打不開。"} onRetry={() => void refetch()} />
        <BigLink href="/my-courses">回我的課程</BigLink>
      </div>
    );
  }

  // Lesson numbers only mean something inside one course.
  const outline = lesson.courseId == null ? [] : ((all ?? []) as OutlineLesson[])
    .filter((item) => item.courseId === lesson.courseId).sort((a, b) => a.lessonNumber - b.lessonNumber);
  const index = outline.findIndex((item) => item.id === lesson.id);
  const previous = index > 0 ? outline[index - 1] : null;
  const next = index >= 0 ? outline[index + 1] ?? null : null;
  const completed = lesson.completed || complete.isSuccess;
  const step = lessonStep({ ...lesson, completed }, next);
  // Right after finishing, the list still says the next lesson is locked until it has been read again.
  const checking = completed && step === "locked" && outlineLoading;
  const tool = lesson.aiToolId ? getToolById(lesson.aiToolId) : undefined;

  const goNext = () => {
    if (!next) return;
    if (next.unlocked) { setLocation(`/lessons/${next.slug}`); return; }
    if (step === "finish") setMessage("看完以後，先按「我上完了」，就能上下一堂。");
    else if (step === "assignment") setMessage("交完作業，就能上下一堂。");
    else if (step === "waiting") setMessage(`下一堂 ${spokenDay(next.releaseDate!)} 開放。`);
    else if (step === "not-included") setMessage("下一堂不在您目前的課程方案裡，可以問老師。");
    else setMessage("下一堂還沒開放，可以問老師。");
  };

  const hasVideo = !!lesson.vimeoUrl;
  const texts = lesson.contents.filter((item) => item.type === "subtitle" || item.type === "keypoint");
  const images = lesson.contents.filter((item) => item.type === "image");
  const hasDecks = (lesson.slides?.length ?? 0) > 0 || !!lesson.googleSlidesUrl || !!lesson.gammaUrl;

  return (
    <div className="space-y-5">
      <Link href="/my-courses" className="inline-flex min-h-[2.6rem] items-center gap-1 rounded-xl bg-primary/10 py-1 pl-2 pr-4 text-base font-black text-primary">
        <ChevronLeft className="h-7 w-7" aria-hidden />回課程
      </Link>
      {hasVideo ? <VimeoPlayer url={lesson.vimeoUrl!} title={lesson.title} /> : <Decks lesson={lesson} />}
      <div>
        <p className="text-foreground/75">第 {lesson.lessonNumber} 堂{outline.length > 0 ? `，共 ${outline.length} 堂` : ""}</p>
        <EasyTitle>{lesson.title}</EasyTitle>
      </div>

      <div className="space-y-3.5">
        {completed ? (
          <p className="flex min-h-[3.6rem] items-center justify-center gap-2 rounded-2xl border-[3px] border-emerald-700 bg-emerald-50 text-xl font-black text-emerald-800" data-testid="easy-finished">
            <Check className="h-7 w-7" aria-hidden />這堂上完了
          </p>
        ) : (
          <BigButton tone="main" disabled={complete.isPending} onClick={() => complete.mutate({ id: lesson.id })} data-testid="easy-finish">
            {complete.isPending ? "記錄中…" : "我上完了"}
          </BigButton>
        )}
        {step === "assignment" && <BigLink tone="main" href={tool ? `/tools/${tool.id}` : `/assignments/${lesson.id}`} data-testid="easy-assignment">去交作業</BigLink>}
        {next && (
          <BigButton tone={step === "next" ? "main" : "plain"} disabled={complete.isPending || checking} onClick={goNext} data-testid="easy-next">
            {checking ? "準備下一堂…" : "下一堂"}
          </BigButton>
        )}
        {step === "end" && index >= 0 && <p className="text-center text-lg font-bold">這是最後一堂，恭喜您上完了！</p>}
        <p role="status" className="text-center text-lg font-bold text-primary empty:hidden" data-testid="easy-message">{message}</p>
        {previous?.unlocked && <BigLink tone="quiet" href={`/lessons/${previous.slug}`}>上一堂</BigLink>}
        <BigLink tone="quiet" href="/ask">看不懂？問老師</BigLink>
      </div>

      <LessonAttachments contents={lesson.contents} />
      {(texts.length > 0 || images.length > 0 || (hasVideo && hasDecks)) && (
        <Fold title="這堂課的講義">
          {hasVideo && <Decks lesson={lesson} />}
          {texts.map((item) => (
            <div key={item.id}>
              <h3 className="text-lg font-black tracking-normal">{item.title}</h3>
              <p className="mt-1 whitespace-pre-line leading-relaxed">{item.body}</p>
            </div>
          ))}
          {images.map((item) => (
            <figure key={item.id}>
              <img src={resolveImageUrl(item.body)} alt={item.title} className="block h-auto w-full rounded-xl" />
              <figcaption className="mt-1">{item.title}</figcaption>
            </figure>
          ))}
        </Fold>
      )}
      {outline.length > 1 && (
        <Fold title="全部單元">
          <ol className="-m-4 divide-y-2 divide-border">
            {outline.map((item) => <OutlineRow key={item.id} item={item} current={item.id === lesson.id} />)}
          </ol>
        </Fold>
      )}
      {lesson.courseSlug && <CohortReplayLinks courseSlug={lesson.courseSlug} />}
    </div>
  );
}

function OutlineRow({ item, current }: { item: OutlineLesson; current: boolean }) {
  const row = "flex min-h-[3.4rem] items-center gap-3 px-4 py-2.5 text-lg font-bold leading-snug";
  const content = (
    <>
      <span className="w-8 shrink-0 text-center font-black tabular-nums">{item.lessonNumber}</span>
      <span className="min-w-0 flex-1 break-words">{item.title}</span>
      {item.completed ? <Check className="h-7 w-7 shrink-0 text-emerald-700" aria-label="上完了" />
        : !item.unlocked ? <Lock className="h-6 w-6 shrink-0" aria-label="還沒開放" /> : null}
    </>
  );
  return (
    <li>
      {item.unlocked
        ? <Link href={`/lessons/${item.slug}`} aria-current={current ? "page" : undefined} className={current ? `${row} bg-primary/10 text-primary` : row}>{content}</Link>
        : <span className={`${row} text-foreground/60`}>{content}</span>}
    </li>
  );
}

function Fold({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <EasyCard>
      <details className="group">
        <summary className="flex min-h-[3.6rem] cursor-pointer list-none items-center justify-between gap-3 px-4 text-xl font-black [&::-webkit-details-marker]:hidden">
          {title}<ChevronDown className="h-8 w-8 shrink-0 text-primary group-open:rotate-180" aria-hidden />
        </summary>
        <div className="space-y-5 border-t-2 border-border p-4">{children}</div>
      </details>
    </EasyCard>
  );
}

function Decks({ lesson }: { lesson: LessonDetail }) {
  return (
    <>
      {(lesson.slides?.length ?? 0) > 0 && <SlideViewer slides={lesson.slides} lessonTitle={lesson.title} />}
      {lesson.googleSlidesUrl && <iframe src={googleSlidesEmbed(lesson.googleSlidesUrl)} className="aspect-video w-full rounded-2xl border-2 border-border" allowFullScreen title={`${lesson.title} 簡報`} />}
      {lesson.gammaUrl && <iframe src={gammaEmbed(lesson.gammaUrl)} className="h-[70vh] w-full rounded-2xl border-2 border-border" allowFullScreen title={`${lesson.title} 簡報`} />}
    </>
  );
}
