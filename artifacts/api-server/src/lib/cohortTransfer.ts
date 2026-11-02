import { and, eq, sql } from "drizzle-orm";
import { db } from "@workspace/db";
import { cohortRegistrationsTable as registrations, courseSeatEntitlementsTable as seats } from "@workspace/db/schema";
import { CohortCheckoutError, lockCohortBuyer, lockCohort, occupied, sessionsOverlap } from "./cohortCommerce";
import { CANCELLED_COHORT_REVIEW_REASON } from "./cohortAdminPolicy";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
export async function transferCohort(tx: Tx, input: {
  registrationId: string; fromCohortId: number; targetCohortId: number;
  transferCount: number; actorId: number; reason: string;
}) {
  const fail = (message: string): never => { throw new CohortCheckoutError(message, 409); };
  if (!input.reason.trim() || input.reason.length > 500) fail("請填寫換班原因（最多 500 字）");
  if (input.fromCohortId === input.targetCohortId) fail("請選擇不同梯次");
  const [found] = await tx.select().from(registrations).where(eq(registrations.id, input.registrationId));
  if (!found) fail("找不到報名紀錄");
  await lockCohortBuyer(tx, found.userId);
  // Match reservation lock order: buyer -> cohorts (ascending) -> registration.
  const locked = [];
  for (const id of [input.fromCohortId, input.targetCohortId].sort((a, b) => a - b)) locked.push(await lockCohort(tx, id));
  const source = locked.find(c => c.id === input.fromCohortId)!;
  const target = locked.find(c => c.id === input.targetCohortId)!;
  const [row] = await tx.select().from(registrations).where(eq(registrations.id, input.registrationId)).for("update");
  const history = Array.isArray(row.checkoutData.cohortTransfers) ? row.checkoutData.cohortTransfers : [];
  if (row.cohortId !== source.id || history.length !== input.transferCount) fail("報名已被更新，請重新載入名單");
  const cancelledByClass = source.status === "cancelled" && row.status === "needs_review" &&
    row.needsReview && row.reviewReason === CANCELLED_COHORT_REVIEW_REASON;
  if (row.paymentStatus !== "paid" || (!cancelledByClass && (row.status !== "confirmed" || row.needsReview))) {
    fail("僅可更換已確認報名，或因班次取消而待安排的已付款報名；其他待處理事項須先確認");
  }
  if (source.courseId !== target.courseId || source.deliveryMode !== target.deliveryMode) fail("僅限同課程、同授課方式換班");
  const now = new Date();
  if (source.sessions.some(s => Date.parse(s.startsAt) <= now.getTime())) fail("原梯次已開始，無法換班");
  if (target.status !== "open" || target.signupDeadline <= now || !target.sessions.length ||
    target.sessions.some(s => !Number.isFinite(Date.parse(s.startsAt)) || !Number.isFinite(Date.parse(s.endsAt)) ||
      Date.parse(s.startsAt) <= now.getTime() || Date.parse(s.endsAt) <= Date.parse(s.startsAt))) fail("新梯次尚未開放、已截止或已開始");
  const [seat] = await tx.select().from(seats).where(eq(seats.registrationId, row.id));
  if (seat?.expiresAt && seat.expiresAt <= now) fail("選課券已到期，無法換班");
  if (await occupied(tx, target.id) >= target.capacity) fail("新梯次已額滿");
  const others = await tx.select().from(registrations).where(and(eq(registrations.userId, row.userId),
    sql`(${registrations.status} IN ('confirmed','needs_review') OR (${registrations.status} = 'held' AND ${registrations.expiresAt} > clock_timestamp()))`));
  if (others.some(r => r.id !== row.id && (r.cohortId === target.id || sessionsOverlap(r.snapshot.sessions, target.sessions)))) fail("與學員其他報名重複或時間衝突");
  const event = { fromCohortId: source.id, toCohortId: target.id, fromName: source.name, toName: target.name,
    actorId: input.actorId, reason: input.reason.trim(), at: now.toISOString(), previousSnapshot: row.snapshot,
    previousStatus: row.status, previousNeedsReview: row.needsReview, previousReviewReason: row.reviewReason };
  // Keep paid amounts, order/plan/grant snapshots and the same redeemed voucher.
  const [updated] = await tx.update(registrations).set({
    cohortId: target.id,
    ...(cancelledByClass ? { status: "confirmed" as const, needsReview: false, reviewReason: null } : {}),
    snapshot: { ...row.snapshot, cohortName: target.name, location: target.location, sessions: target.sessions,
      signupDeadline: target.signupDeadline.toISOString(), version: target.version },
    checkoutData: { ...row.checkoutData, cohortTransfers: [...history, event] },
    updatedAt: now,
  }).where(eq(registrations.id, row.id)).returning();
  return updated;
}
