import { and, asc, eq, inArray } from "drizzle-orm";
import { db } from "@workspace/db";
import { cohortRegistrationsTable as registrations, cohortReplaysTable as replays, physicalCohortsTable as cohorts, coursesTable } from "@workspace/db/schema";
import { CohortInputError } from "./cohortAdminPolicy";

/**
 * Class recordings (課堂重播) of one cohort. Admins paste a Vimeo link in cohort management;
 * only learners holding a confirmed seat in that cohort get the link back.
 */

export const MAX_REPLAYS_PER_COHORT = 50;

/** Accepts the links Vimeo hands out (share, unlisted, player, manage page) and stores one canonical form. */
export function normalizeVimeoUrl(value: unknown): string {
  const fail = () => new CohortInputError("請貼上 Vimeo 影片網址，例如 https://vimeo.com/123456789");
  if (typeof value !== "string" || value.trim().length > 500) throw fail();
  let url: URL;
  try { url = new URL(value.trim()); } catch { throw fail(); }
  if (url.protocol !== "https:" || !/^(www\.|player\.)?vimeo\.com$/i.test(url.hostname)) throw fail();
  const match = url.pathname.match(/^\/(?:video\/|manage\/videos\/)?(\d{6,12})(?:\/([0-9a-f]{6,40}))?\/?$/i);
  if (!match) throw fail();
  const queryHash = url.searchParams.get("h");
  const hash = match[2] ?? (queryHash && /^[0-9a-f]{6,40}$/i.test(queryHash) ? queryHash : null);
  return `https://vimeo.com/${match[1]}${hash ? `/${hash.toLowerCase()}` : ""}`;
}

function title(value: unknown): string {
  if (typeof value !== "string" || !value.trim() || value.trim().length > 120) throw new CohortInputError("標題不可空白且不得超過 120 字");
  return value.trim();
}
function flag(value: unknown): boolean {
  if (typeof value !== "boolean") throw new CohortInputError("顯示設定無效");
  return value;
}

export function parseNewReplay(body: unknown) {
  const b = (body ?? {}) as Record<string, unknown>;
  return { title: title(b.title), vimeoUrl: normalizeVimeoUrl(b.vimeoUrl), isPublished: b.isPublished === undefined ? true : flag(b.isPublished) };
}
export function parseReplayPatch(body: unknown) {
  const b = (body ?? {}) as Record<string, unknown>;
  const patch: { title?: string; vimeoUrl?: string; isPublished?: boolean } = {};
  if (b.title !== undefined) patch.title = title(b.title);
  if (b.vimeoUrl !== undefined) patch.vimeoUrl = normalizeVimeoUrl(b.vimeoUrl);
  if (b.isPublished !== undefined) patch.isPublished = flag(b.isPublished);
  if (!Object.keys(patch).length) throw new CohortInputError("沒有要修改的內容");
  return patch;
}
/** The full new order of one cohort's recordings: every id exactly once. */
export function parseReplayOrder(body: unknown, currentIds: number[]): number[] {
  const ids = (body as { ids?: unknown } | null)?.ids;
  if (!Array.isArray(ids) || ids.length !== currentIds.length || new Set(ids).size !== ids.length
    || ids.some(id => !currentIds.includes(id as number))) throw new CohortInputError("排序資料與目前的影片不一致，請重新整理");
  return ids as number[];
}

/**
 * Recordings this learner may watch: published ones of cohorts where their seat is confirmed
 * and not waiting for manual review. A held, expired, cancelled or under-review booking sees
 * nothing, and a transferred booking follows its new cohort because the booking row moves.
 */
export async function replaysForLearner(userId: number, courseSlug?: string) {
  const seats = await db.selectDistinct({
    cohortId: cohorts.id, cohortName: cohorts.name, location: cohorts.location, deliveryMode: cohorts.deliveryMode,
    sessions: cohorts.sessions, courseSlug: coursesTable.slug, courseTitle: coursesTable.title,
  }).from(registrations)
    .innerJoin(cohorts, eq(registrations.cohortId, cohorts.id))
    .innerJoin(coursesTable, eq(cohorts.courseId, coursesTable.id))
    .where(and(
      eq(registrations.userId, userId), eq(registrations.status, "confirmed"), eq(registrations.needsReview, false),
      courseSlug ? eq(coursesTable.slug, courseSlug) : undefined,
    ));
  if (!seats.length) return [];
  const rows = await db.select({ id: replays.id, cohortId: replays.cohortId, title: replays.title, vimeoUrl: replays.vimeoUrl })
    .from(replays)
    .where(and(inArray(replays.cohortId, seats.map(seat => seat.cohortId)), eq(replays.isPublished, true)))
    .orderBy(asc(replays.sortOrder), asc(replays.id));
  const firstDay = (seat: typeof seats[number]) => Date.parse(seat.sessions[0]?.startsAt ?? "") || 0;
  return seats
    .map(seat => ({ ...seat, replays: rows.filter(row => row.cohortId === seat.cohortId).map(({ cohortId: _cohortId, ...replay }) => replay) }))
    .filter(seat => seat.replays.length > 0)
    .sort((a, b) => firstDay(b) - firstDay(a) || b.cohortId - a.cohortId);
}
