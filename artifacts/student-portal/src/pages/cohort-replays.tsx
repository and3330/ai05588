import React from "react";
import { Link, useParams, useSearch } from "wouter";
import { ArrowLeft, MapPin, PlayCircle, RefreshCw, Video } from "lucide-react";
import { VimeoPlayer } from "@/components/vimeo-player";
import { formatSession } from "@/lib/cohorts";
import { type MyReplayCohort, cohortReplayHref, fetchMyReplayCohorts } from "@/lib/cohort-replays";

/** Class recordings of one cohort, for learners holding a confirmed seat in it. */
export default function CohortReplays() {
  const { cohortId } = useParams<{ cohortId: string }>();
  const search = useSearch();
  const wantedId = Number(new URLSearchParams(search).get("v")) || null;
  const [cohorts, setCohorts] = React.useState<MyReplayCohort[] | null>(null);
  const [err, setErr] = React.useState<string | null>(null);

  const load = React.useCallback(() => {
    setErr(null); setCohorts(null);
    fetchMyReplayCohorts().then(setCohorts).catch((e: Error) => setErr(e.message));
  }, []);
  React.useEffect(load, [load]);

  if (err) {
    return (
      <div role="alert" className="flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
        <span>{err}</span>
        <button onClick={load} className="inline-flex items-center gap-1 font-bold underline"><RefreshCw className="h-3.5 w-3.5" />重試</button>
      </div>
    );
  }
  if (!cohorts) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-6 w-1/3 rounded bg-muted" />
        <div className="aspect-video w-full rounded-2xl bg-muted" />
      </div>
    );
  }

  const cohort = cohorts.find((c) => String(c.cohortId) === cohortId);
  if (!cohort) {
    return (
      <div className="flex flex-col items-center gap-3 py-16 text-center" data-testid="cohort-replays-unavailable">
        <Video className="h-10 w-10 text-muted-foreground" />
        <h1 className="text-xl font-display font-bold">看不到這個梯次的重播</h1>
        <p className="max-w-md text-sm text-muted-foreground">重播只開放給報名成功該梯次的學員，也可能是影片還沒上傳。可以到「選課與報名」確認你的報名狀態。</p>
        <Link href="/my-cohorts" className="mt-2 inline-flex items-center gap-1 rounded-lg bg-primary px-4 py-2 text-sm font-bold text-white hover:bg-primary/90">前往選課與報名</Link>
      </div>
    );
  }

  const current = cohort.replays.find((r) => r.id === wantedId) ?? cohort.replays[0];
  return (
    <div className="space-y-6" data-testid={`cohort-replays-${cohort.cohortId}`}>
      <div>
        <Link href={`/courses/${cohort.courseSlug}`} className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-primary">
          <ArrowLeft className="h-3.5 w-3.5" />返回 {cohort.courseTitle}
        </Link>
        <p className="mt-3 text-xs font-bold uppercase tracking-[0.16em] text-primary">梯次重播</p>
        <h1 className="mt-1 text-2xl font-display font-bold sm:text-3xl">{cohort.cohortName}</h1>
        <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{cohort.deliveryMode === "live" ? "直播課" : "實體課"} · {cohort.location}</span>
          {cohort.sessions.map((s, i) => <span key={i} className="tabular-nums">{formatSession(s)}</span>)}
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="min-w-0 space-y-3">
          <VimeoPlayer key={current.id} url={current.vimeoUrl} title={current.title} />
          <h2 className="text-lg font-bold">{current.title}</h2>
          <p className="text-xs text-muted-foreground">這是你報名梯次的課堂錄影，僅供該梯次學員觀看，請勿外流。</p>
        </div>
        <ol className="space-y-1 self-start rounded-2xl border border-border bg-card p-2" aria-label="本梯次重播列表">
          {cohort.replays.map((replay, index) => {
            const active = replay.id === current.id;
            return (
              <li key={replay.id}>
                <Link href={cohortReplayHref(cohort.cohortId, replay.id)} aria-current={active ? "true" : undefined}
                  className={`flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${active ? "bg-primary/10 text-primary ring-1 ring-primary/20" : "text-foreground hover:bg-muted"}`}>
                  <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${active ? "bg-primary text-primary-foreground" : "bg-primary/10 text-primary"}`}>
                    {active ? <PlayCircle className="h-4 w-4" /> : index + 1}
                  </span>
                  <span className="min-w-0 flex-1 break-words">{replay.title}</span>
                </Link>
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}
