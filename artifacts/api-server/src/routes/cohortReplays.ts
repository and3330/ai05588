import { Router, type IRouter, type Request, type Response, type NextFunction } from "express";
import { asc, eq, sql } from "drizzle-orm";
import { db } from "@workspace/db";
import { cohortReplaysTable as replays, physicalCohortsTable as cohorts } from "@workspace/db/schema";
import { requireSameOrigin } from "../lib/require-same-origin";
import { requireCourseOperations } from "../lib/courseOperationsAccess";
import { CohortInputError } from "../lib/cohortAdminPolicy";
import { MAX_REPLAYS_PER_COHORT, parseNewReplay, parseReplayOrder, parseReplayPatch, replaysForLearner } from "../lib/cohortReplays";

const router: IRouter = Router();
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
const run = (fn: (req: Request, res: Response) => Promise<unknown>) => async (req: Request, res: Response, next: NextFunction) => {
  try { await fn(req, res); } catch (error) {
    if (error instanceof CohortInputError) { res.status(error.statusCode).json({ message: error.message }); return; }
    next(error);
  }
};
const admin = requireCourseOperations;

function idParam(req: Request, name: string, label: string) {
  const raw = String(req.params[name] ?? "");
  if (!/^[1-9]\d{0,9}$/.test(raw) || Number(raw) > 2147483647) throw new CohortInputError(`${label}無效`);
  return Number(raw);
}
/** Locks the cohort row so two admins adding or reordering at once cannot interleave. */
async function lockCohort(tx: Tx, id: number) {
  const [cohort] = await tx.select({ id: cohorts.id }).from(cohorts).where(eq(cohorts.id, id)).for("update");
  if (!cohort) throw new CohortInputError("找不到梯次", 404);
}
const listOf = (tx: Tx | typeof db, cohortId: number) =>
  tx.select().from(replays).where(eq(replays.cohortId, cohortId)).orderBy(asc(replays.sortOrder), asc(replays.id));

// ---------- learner ----------
router.get("/cohort-replays/me", run(async (req, res) => {
  if (!req.session?.userId) { res.status(401).json({ message: "請先登入" }); return; }
  const slug = req.query.courseSlug;
  if (slug !== undefined && (typeof slug !== "string" || !slug || slug.length > 200)) throw new CohortInputError("課程代碼無效");
  res.setHeader("Cache-Control", "no-store");
  res.json({ cohorts: await replaysForLearner(req.session.userId, slug as string | undefined) });
}));

// ---------- cohort management ----------
router.get("/admin/cohort-replay-counts", admin, run(async (_req, res) => {
  const rows = await db.select({ cohortId: replays.cohortId, count: sql<number>`count(*)::int` }).from(replays).groupBy(replays.cohortId);
  res.json({ counts: Object.fromEntries(rows.map(row => [row.cohortId, row.count])) });
}));
router.get("/admin/cohorts/:id/replays", admin, run(async (req, res) => {
  const cohortId = idParam(req, "id", "梯次 ID");
  const [cohort] = await db.select({ id: cohorts.id }).from(cohorts).where(eq(cohorts.id, cohortId));
  if (!cohort) throw new CohortInputError("找不到梯次", 404);
  res.json({ replays: await listOf(db, cohortId) });
}));
router.post("/admin/cohorts/:id/replays", admin, requireSameOrigin, run(async (req, res) => {
  const cohortId = idParam(req, "id", "梯次 ID");
  const input = parseNewReplay(req.body);
  const replay = await db.transaction(async (tx) => {
    await lockCohort(tx, cohortId);
    const current = await listOf(tx, cohortId);
    if (current.length >= MAX_REPLAYS_PER_COHORT) throw new CohortInputError(`一個梯次最多 ${MAX_REPLAYS_PER_COHORT} 支重播影片`);
    if (current.some(row => row.vimeoUrl === input.vimeoUrl)) throw new CohortInputError("這個梯次已經有這支影片", 409);
    const next = current.reduce((max, row) => Math.max(max, row.sortOrder), 0) + 1;
    const [row] = await tx.insert(replays).values({ ...input, cohortId, sortOrder: next }).returning();
    return row;
  });
  res.status(201).json({ replay });
}));
router.post("/admin/cohorts/:id/replays/order", admin, requireSameOrigin, run(async (req, res) => {
  const cohortId = idParam(req, "id", "梯次 ID");
  const list = await db.transaction(async (tx) => {
    await lockCohort(tx, cohortId);
    const current = await listOf(tx, cohortId);
    const ids = parseReplayOrder(req.body, current.map(row => row.id));
    for (const [index, id] of ids.entries()) {
      await tx.update(replays).set({ sortOrder: index + 1, updatedAt: new Date() }).where(eq(replays.id, id));
    }
    return listOf(tx, cohortId);
  });
  res.json({ replays: list });
}));
router.patch("/admin/cohort-replays/:replayId", admin, requireSameOrigin, run(async (req, res) => {
  const replayId = idParam(req, "replayId", "影片 ID");
  const patch = parseReplayPatch(req.body);
  const replay = await db.transaction(async (tx) => {
    const [current] = await tx.select().from(replays).where(eq(replays.id, replayId));
    if (!current) throw new CohortInputError("找不到這支影片", 404);
    await lockCohort(tx, current.cohortId);
    if (patch.vimeoUrl && (await listOf(tx, current.cohortId)).some(row => row.id !== replayId && row.vimeoUrl === patch.vimeoUrl)) {
      throw new CohortInputError("這個梯次已經有這支影片", 409);
    }
    const [row] = await tx.update(replays).set({ ...patch, updatedAt: new Date() }).where(eq(replays.id, replayId)).returning();
    if (!row) throw new CohortInputError("找不到這支影片", 404);
    return row;
  });
  res.json({ replay });
}));
router.delete("/admin/cohort-replays/:replayId", admin, requireSameOrigin, run(async (req, res) => {
  const replayId = idParam(req, "replayId", "影片 ID");
  const [gone] = await db.delete(replays).where(eq(replays.id, replayId)).returning({ id: replays.id });
  if (!gone) throw new CohortInputError("找不到這支影片", 404);
  res.status(204).end();
}));

export default router;
