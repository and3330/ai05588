// Class recordings (課堂重播) of a cohort: types and API helpers.
import { type CohortSession, apiJson } from "@/lib/cohorts";

/** One recording as cohort management sees it. */
export interface AdminCohortReplay {
  id: number;
  cohortId: number;
  title: string;
  vimeoUrl: string;
  sortOrder: number;
  isPublished: boolean;
}

/** One recording as a learner with a confirmed seat sees it. */
export interface CohortReplay {
  id: number;
  title: string;
  vimeoUrl: string;
}

export interface MyReplayCohort {
  cohortId: number;
  cohortName: string;
  location: string;
  deliveryMode: "physical" | "live";
  sessions: CohortSession[];
  courseSlug: string;
  courseTitle: string;
  replays: CohortReplay[];
}

/** Cohorts whose recordings the signed-in learner may watch; empty when there are none. */
export function fetchMyReplayCohorts(courseSlug?: string | null): Promise<MyReplayCohort[]> {
  const query = courseSlug ? `?courseSlug=${encodeURIComponent(courseSlug)}` : "";
  return apiJson<{ cohorts: MyReplayCohort[] }>(`/api/cohort-replays/me${query}`).then((d) => d.cohorts || []);
}

export function cohortReplayHref(cohortId: number, replayId?: number): string {
  return `/cohort-replays/${cohortId}${replayId ? `?v=${replayId}` : ""}`;
}
