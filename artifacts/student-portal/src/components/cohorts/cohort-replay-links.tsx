import React from "react";
import { Link } from "wouter";
import { PlayCircle, Video } from "lucide-react";
import { cn } from "@/lib/utils";
import { type MyReplayCohort, cohortReplayHref, fetchMyReplayCohorts } from "@/lib/cohort-replays";

/**
 * Inside a course: the class recordings of the cohorts this learner attended.
 * Renders nothing for learners without a confirmed seat, or when nothing is uploaded yet.
 */
export function CohortReplayLinks({ courseSlug, className, onNavigate }: { courseSlug: string; className?: string; onNavigate?: () => void }) {
  const [cohorts, setCohorts] = React.useState<MyReplayCohort[]>([]);
  React.useEffect(() => {
    let active = true;
    setCohorts([]);
    // An optional extra on the page: a failed load simply shows nothing.
    fetchMyReplayCohorts(courseSlug).then((list) => { if (active) setCohorts(list); }).catch(() => undefined);
    return () => { active = false; };
  }, [courseSlug]);

  if (cohorts.length === 0) return null;
  return (
    <section data-testid="cohort-replay-links" aria-label="我的梯次重播" className={cn("rounded-2xl border border-primary/20 bg-primary/5 p-3", className)}>
      <p className="flex items-center gap-1.5 px-1 text-xs font-bold text-primary"><Video className="h-3.5 w-3.5" />我的梯次重播</p>
      <div className="mt-2 space-y-3">
        {cohorts.map((cohort) => (
          <div key={cohort.cohortId}>
            <p className="px-1 text-xs font-semibold text-muted-foreground">{cohort.cohortName}</p>
            <ul className="mt-1 space-y-1">
              {cohort.replays.map((replay) => (
                <li key={replay.id}>
                  <Link href={cohortReplayHref(cohort.cohortId, replay.id)} onClick={onNavigate}
                    className="flex items-center gap-2 rounded-xl px-2 py-2 text-sm font-semibold text-foreground transition-colors hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                    <PlayCircle className="h-4 w-4 shrink-0 text-primary" />
                    <span className="min-w-0 flex-1 truncate">{replay.title}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
