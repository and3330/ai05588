import { starterCalendar } from "../lib/starterCalendar";
import { Router, type IRouter, type Request, type Response, type NextFunction } from "express";
import { and, desc, eq, gt, inArray, sql } from "drizzle-orm";
import { db } from "@workspace/db";
import { cohortRegistrationsTable as registrations, physicalCohortsTable as cohorts, coursesTable, usersTable } from "@workspace/db/schema";
import { requireSameOrigin } from "../lib/require-same-origin";
import { assertSafeCohortEdit, CANCELLED_COHORT_REVIEW_REASON, CohortInputError, csvCell, parseCohortInput, positiveInteger } from "../lib/cohortAdminPolicy";
import { transferCohort } from "../lib/cohortTransfer";
import { cancelCohortHold } from "../lib/cancelCohortHold";
import { CohortCheckoutError } from "../lib/cohortCommerce";
import { requireCourseOperations, assertUnchangedCohortPricing } from "../lib/courseOperationsAccess";

const router: IRouter = Router();
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Cohort = typeof cohorts.$inferSelect;
const run = (fn: (req: Request, res: Response) => Promise<unknown>) => async (req: Request, res: Response, next: NextFunction) => {
  try { await fn(req, res); } catch (error) {
    if (error instanceof CohortInputError || error instanceof CohortCheckoutError) { res.status(error instanceof CohortInputError ? error.statusCode : error.status).json({ message: error.message }); return; }
    next(error);
  }
};
const admin = requireCourseOperations;

function routeId(req: Request) { return positiveInteger(Number(req.params.id), "班次 ID"); }
async function lockCohort(tx: Tx, id: number): Promise<Cohort> {
  const [cohort] = await tx.select().from(cohorts).where(eq(cohorts.id, id)).for("update");
  if (!cohort) throw new CohortInputError("找不到班次", 404);
  return cohort;
}
async function expireHolds(tx: Tx, id: number) {
  await tx.update(registrations).set({ status: "expired", updatedAt: new Date() }).where(and(
    eq(registrations.cohortId, id), eq(registrations.status, "held"),
    eq(registrations.paymentStatus, "pending"), sql`${registrations.expiresAt} <= now()`,
  ));
}
export async function cancelCohortRegistrations(tx: Tx, id: number) {
  await tx.update(registrations).set({ status: "needs_review", needsReview: true, reviewReason: CANCELLED_COHORT_REVIEW_REASON, updatedAt: new Date() })
    .where(and(eq(registrations.cohortId, id), eq(registrations.paymentStatus, "paid"),
      eq(registrations.status, "confirmed"), eq(registrations.needsReview, false)));
  await tx.update(registrations).set({ status: "cancelled", updatedAt: new Date() })
    .where(and(eq(registrations.cohortId, id), eq(registrations.status, "held"), eq(registrations.paymentStatus, "pending")));
}
async function seatCounts(tx: Tx | typeof db, ids: number[]) {
  if (!ids.length) return new Map<number, { confirmedCount: number; heldCount: number; registrationCount: number }>();
  const counts = await tx.select({
    cohortId: registrations.cohortId,
    registrationCount: sql<number>`count(*)::int`,
    confirmedCount: sql<number>`count(*) filter (where ${registrations.status} = 'confirmed')::int`,
    heldCount: sql<number>`count(*) filter (where ${registrations.status} = 'held' and ${registrations.expiresAt} > now())::int`,
  }).from(registrations).where(inArray(registrations.cohortId, ids)).groupBy(registrations.cohortId);
  return new Map(counts.map(({ cohortId, ...count }) => [cohortId, count]));
}
async function listCohorts(adminView: boolean, courseSlug?: string) {
  return db.transaction(async (tx) => {
    // Same lock ordering as booking/finalization; read-time expiry cannot race a
    // payment transition or resurrect an expired hold.
    const rows = await tx.select({ cohort: cohorts, courseSlug: coursesTable.slug, courseTitle: coursesTable.title })
      .from(cohorts).innerJoin(coursesTable, eq(cohorts.courseId, coursesTable.id))
      .where(and(
        adminView ? undefined : and(eq(cohorts.status, "open"), eq(coursesTable.isActive, true)),
        courseSlug ? eq(coursesTable.slug, courseSlug) : undefined,
      )).orderBy(cohorts.id).for("update", { of: cohorts });
    for (const row of rows) await expireHolds(tx, row.cohort.id);
    const counts = await seatCounts(tx, rows.map((r) => r.cohort.id));
    return rows.map(({ cohort, ...course }) => {
      const count = counts.get(cohort.id) ?? { confirmedCount: 0, heldCount: 0, registrationCount: 0 };
      return { ...cohort, priceTwd: cohort.newStudentPriceTwd, ...course, ...count, timezone: "Asia/Taipei", remainingSeats: Math.max(0, cohort.capacity - count.confirmedCount - count.heldCount) };
    });
  });
}
router.get("/public/starter-calendar", async (_req, res) => {
  res.set("Cache-Control", "no-store");
  try {
    res.json({ classes: await starterCalendar() });
  } catch {
    res.status(503).json({ error: "講座場次暫時無法載入" });
  }
});
/**
 * The public class calendar on the home page: open classes before their signup deadline
 * whose sessions run from a month ago onwards. Read-only and lock-free, unlike /cohorts, because
 * every home page visit asks for it; seats left count confirmed and still-held bookings.
 */
router.get("/public/class-calendar", run(async (_req, res) => {
  const rows = await db.select({ cohort: cohorts, courseSlug: coursesTable.slug, courseTitle: coursesTable.title })
    .from(cohorts).innerJoin(coursesTable, eq(cohorts.courseId, coursesTable.id))
    .where(and(eq(cohorts.status, "open"), gt(cohorts.signupDeadline, new Date()), eq(coursesTable.isActive, true)));
  const since = Date.now() - 31 * 24 * 3600 * 1000;
  const shown = rows.filter(({ cohort }) => cohort.sessions.some((session) => Date.parse(session.endsAt) >= since));
  const ids = shown.map(({ cohort }) => cohort.id);
  const taken = ids.length ? await db.select({
    cohortId: registrations.cohortId,
    count: sql<number>`count(*) filter (where ${registrations.status} = 'confirmed' or (${registrations.status} = 'held' and ${registrations.expiresAt} > now()))::int`,
  }).from(registrations).where(inArray(registrations.cohortId, ids)).groupBy(registrations.cohortId) : [];
  const takenBy = new Map(taken.map((row) => [row.cohortId, row.count]));
  res.set("Cache-Control", "no-store");
  res.json({ classes: shown.map(({ cohort, courseSlug, courseTitle }) => ({
    id: cohort.id, courseSlug, courseTitle, name: cohort.name, location: cohort.location, deliveryMode: cohort.deliveryMode,
    status: cohort.status, signupDeadline: cohort.signupDeadline, sessions: cohort.sessions,
    remainingSeats: Math.max(0, cohort.capacity - (takenBy.get(cohort.id) ?? 0)),
  })) });
}));
router.get("/cohorts", run(async (req, res) => {
  const slug = req.query.courseSlug;
  if (slug !== undefined && (typeof slug !== "string" || !slug || slug.length > 200)) throw new CohortInputError("課程代碼無效");
  res.json({ cohorts: await listCohorts(false, slug as string | undefined) });
}));
router.get("/admin/cohorts", admin, run(async (_req, res) => {
  res.json({ cohorts: await listCohorts(true) });
}));
router.post("/admin/cohorts", admin, requireSameOrigin, run(async (req, res) => {
  const result = await db.transaction(async (tx) => {
    let body = req.body;
    if (res.locals.courseOperatorRole === "sub_admin") {
      const templateId = positiveInteger(req.body?.templateCohortId, "價格參考梯次 ID");
      const template = await lockCohort(tx, templateId);
      assertUnchangedCohortPricing(req.body, template);
      if (req.body.status !== "draft") throw new CohortCheckoutError("子管理員新增或複製梯次須先儲存為草稿", 403);
      body = { ...req.body, courseId: template.courseId, deliveryMode: template.deliveryMode,
        newStudentPriceTwd: template.newStudentPriceTwd, alumniPriceTwd: template.alumniPriceTwd };
    }
    const input = parseCohortInput(body);
    const [course] = await tx.select().from(coursesTable).where(eq(coursesTable.id, input.courseId));
    if (!course) throw new CohortInputError("找不到課程", 404);
    if (input.status === "open" && !course.isActive) throw new CohortInputError("課程尚未開放");
    const [cohort] = await tx.insert(cohorts).values(input).returning();
    return { ...cohort, courseSlug: course.slug, courseTitle: course.title, confirmedCount: 0, heldCount: 0, registrationCount: 0, remainingSeats: cohort.capacity, timezone: "Asia/Taipei" };
  });
  res.status(201).json({ cohort: result });
}));
router.patch("/admin/cohorts/:id", admin, requireSameOrigin, run(async (req, res) => {
  const id = routeId(req);
  const version = positiveInteger(req.body.version, "版本");
  const result = await db.transaction(async (tx) => {
    const current = await lockCohort(tx, id);
    if (current.version !== version) throw new CohortInputError("班次已由其他管理員更新，請重新整理", 409);
    if (res.locals.courseOperatorRole === "sub_admin") assertUnchangedCohortPricing(req.body, current);
    const next = parseCohortInput({
      ...current, priceTwd: current.newStudentPriceTwd, signupDeadline: current.signupDeadline.toISOString(), ...req.body,
      // A legacy price-only PATCH must override the merged current new price.
      newStudentPriceTwd: req.body.newStudentPriceTwd !== undefined ? req.body.newStudentPriceTwd
        : req.body.priceTwd !== undefined ? req.body.priceTwd : current.newStudentPriceTwd,
    });
    await expireHolds(tx, id);
    const [count] = await tx.select({ total: sql<number>`count(*)::int` }).from(registrations).where(eq(registrations.cohortId, id));
    const seats = (await seatCounts(tx, [id])).get(id) ?? { confirmedCount: 0, heldCount: 0 };
    assertSafeCohortEdit({ ...current, priceTwd: current.newStudentPriceTwd }, next, count.total > 0, seats.confirmedCount + seats.heldCount);
    const [course] = await tx.select().from(coursesTable).where(eq(coursesTable.id, next.courseId));
    if (!course) throw new CohortInputError("找不到課程", 404);
    if (next.status === "open" && !course.isActive) throw new CohortInputError("課程尚未開放");
    if (next.status === "cancelled") {
      await cancelCohortRegistrations(tx, id);
    }
    const [cohort] = await tx.update(cohorts).set({ ...next, version: current.version + 1, updatedAt: new Date() }).where(eq(cohorts.id, id)).returning();
    const updatedSeats = (await seatCounts(tx, [id])).get(id) ?? { confirmedCount: 0, heldCount: 0, registrationCount: 0 };
    return { ...cohort, courseSlug: course.slug, courseTitle: course.title, ...updatedSeats, remainingSeats: Math.max(0, cohort.capacity - updatedSeats.confirmedCount - updatedSeats.heldCount), timezone: "Asia/Taipei" };
  });
  res.json({ cohort: result });
}));
router.delete("/admin/cohorts/:id", admin, requireSameOrigin, run(async (req, res) => {
  const id = routeId(req);
  const version = positiveInteger(req.body?.version ?? Number(req.query.version), "版本");
  await db.transaction(async (tx) => {
    const current = await lockCohort(tx, id);
    if (current.version !== version) throw new CohortInputError("班次已更新，請重新整理", 409);
    const [booking] = await tx.select({ id: registrations.id }).from(registrations).where(eq(registrations.cohortId, id)).limit(1);
    if (current.status !== "draft" || booking) throw new CohortInputError("只能刪除從未使用的草稿班次", 409);
    await tx.delete(cohorts).where(eq(cohorts.id, id));
  });
  res.status(204).end();
}));
async function adminRegistrations(id: number) {
  return db.transaction(async (tx) => {
    await lockCohort(tx, id);
    await expireHolds(tx, id);
    return tx.select({
      id: registrations.id, userId: registrations.userId, name: registrations.name, email: registrations.email,
      phone: registrations.phone, status: registrations.status, paymentStatus: registrations.paymentStatus,
      createdAt: registrations.createdAt, snapshot: registrations.snapshot, amountTwd: registrations.amountTwd,
      bundleId: sql<string | null>`${registrations.checkoutData}->>'bundleId'`,
      amountScope: sql<string>`CASE WHEN ${registrations.checkoutData}->>'bundleId' IS NOT NULL THEN 'parent_order_total_not_seat_charge' ELSE 'registration_total' END`,
      needsReview: registrations.needsReview, reviewReason: registrations.reviewReason, expiresAt: registrations.expiresAt,
      transfers: sql<unknown[]>`COALESCE(${registrations.checkoutData}->'cohortTransfers', '[]'::jsonb)`,
      holdCancellation: sql<unknown>`${registrations.checkoutData}->'holdCancellation'`,
    }).from(registrations).where(eq(registrations.cohortId, id)).orderBy(desc(registrations.createdAt));
  });
}
router.get("/admin/cohorts/:id/registrations", admin, run(async (req, res) => {
  res.json({ registrations: await adminRegistrations(routeId(req)) });
}));
router.post("/admin/cohorts/:id/registrations/:registrationId/cancel-hold", admin, requireSameOrigin, run(async (req, res) => {
  if (typeof req.body?.reason !== "string") throw new CohortInputError("請填寫取消原因");
  const row = await db.transaction(tx => cancelCohortHold(tx,{
    registrationId:String(req.params.registrationId),cohortId:routeId(req),actorId:req.session.userId!,reason:req.body.reason,
  }));
  res.json({registrationId:row.id,status:row.status});
}));
router.post("/admin/cohorts/:id/registrations/:registrationId/transfer", admin, requireSameOrigin, run(async (req, res) => {
  const count = req.body.transferCount;
  if (!Number.isSafeInteger(count) || count < 0 || typeof req.body.reason !== "string") throw new CohortInputError("換班資料無效");
  const row = await db.transaction(tx => transferCohort(tx, {
    fromCohortId: routeId(req), targetCohortId: positiveInteger(req.body.targetCohortId, "新梯次"),
    registrationId: String(req.params.registrationId), transferCount: count,
    actorId: req.session.userId!, reason: req.body.reason,
  }));
  res.json({ registrationId: row.id, cohortId: row.cohortId });
}));
router.get("/admin/cohorts/:id/registrations.csv", admin, run(async (req, res) => {
  const id = routeId(req);
  const rows = await adminRegistrations(id);
  const columns = ["id", "userId", "name", "email", "phone", "status", "paymentStatus", "createdAt", "bundleId", "amountTwd", "amountScope", "needsReview", "reviewReason", "snapshot"] as const;
  const csv = [columns.map(csvCell).join(","), ...rows.map((row) => columns.map((key) =>
    csvCell(key === "snapshot" ? JSON.stringify(row[key]) : row[key] instanceof Date ? row[key].toISOString() : row[key]),
  ).join(","))].join("\r\n");
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", `attachment; filename="cohort-${id}-registrations.csv"`);
  res.setHeader("Cache-Control", "no-store");
  res.send(`\uFEFF${csv}`);
}));

export default router;