import crypto from "node:crypto";
import { lockVoucherPolicy, voucherRedemptionEnabled } from "./voucher-redemption-policy";
import { and, eq, sql } from "drizzle-orm";
import { db } from "@workspace/db";
import { courseSeatEntitlementsTable as seats, courseBundlesTable as bundles,
  cohortRegistrationsTable as registrations, usersTable } from "@workspace/db/schema";
import { CohortCheckoutError, lockCohortBuyer, lockCohort, expireCohortHolds, occupied, sessionsOverlap } from "./cohortCommerce";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
export async function redeemCourseSeat(tx: Tx, userId: number, seatId: string, cohortId: number) {
  if (!Number.isSafeInteger(cohortId) || cohortId <= 0) throw new CohortCheckoutError("請選擇有效梯次");
  await lockCohortBuyer(tx, userId);
  // Read ownership first; lock cohort before entitlement, matching checkout's lock order.
  const [found] = await tx.select().from(seats).where(and(eq(seats.id, seatId), eq(seats.userId, userId)));
  if (!found) throw new CohortCheckoutError("找不到選班資格", 404);
  const cohort = await lockCohort(tx, cohortId);
  await tx.execute(sql`SELECT id FROM course_seat_entitlements WHERE id = ${seatId} FOR UPDATE`);
  const [seat] = await tx.select().from(seats).where(eq(seats.id, seatId));
  if (seat.revokedAt) throw new CohortCheckoutError("選課券已收回，無法使用，請聯繫客服", 409);
  if (seat.registrationId) {
    const [existing] = await tx.select().from(registrations).where(eq(registrations.id, seat.registrationId));
    if (existing?.cohortId === cohortId) return { registrationId: existing.id };
    throw new CohortCheckoutError("此套裝已選過梯次；如需更改請聯繫客服", 409);
  }
  await lockVoucherPolicy(tx,seat.courseId);
  if(!await voucherRedemptionEnabled(seat.courseId,tx)) {
    throw new CohortCheckoutError("本課程已暫停選課券兌換，券仍保留，請聯繫客服或稍後再試。",409);
  }
  if (seat.expiresAt && seat.expiresAt <= new Date()) throw new CohortCheckoutError("選課券已到期，請聯繫客服", 409);
  // The order's buyer, or a companion it named (a party plan), may redeem its seat.
  const [ordered] = seat.bundleId ? await tx.select().from(bundles).where(eq(bundles.id, seat.bundleId)) : [];
  const bundle = ordered && (ordered.userId === userId ||
    ((ordered.checkoutData.partyMembers ?? []) as { userId: number }[]).some(member => member.userId === userId)) ? ordered : undefined;
  const item = bundle?.items.find(i => i.planCode === seat.planCode && i.seatDeliveryMode === seat.deliveryMode && i.courseSlug === seat.courseSlug);
  if (seat.source === "upsell") {
    if (seat.bundleId || !seat.requestKey || seat.courseSlug !== "ai-staff-gorkbot" ||
      seat.planCode !== `cross-course-upsell:${seat.courseSlug}`) throw new CohortCheckoutError("加購發券紀錄不完整",409);
  } else if (seat.source === "admin") {
    if (seat.bundleId || !seat.issuedByActorId || !seat.reason) throw new CohortCheckoutError("管理員發券紀錄不完整", 409);
  } else {
    if (!bundle || bundle.paymentStatus !== "paid") throw new CohortCheckoutError("套裝尚未付款完成", 409);
    if (!item || !item.includesPhysicalClass) throw new CohortCheckoutError("選班資格與原訂單不符", 409);
  }
  // A purchased universal voucher must match the paid middle offer snapshot above.
  const universal = seat.deliveryMode === "any" && (["admin","upsell"].includes(seat.source) ||
    (bundle?.checkoutData.seminarOffer === "middle" && item?.courseSlug === "ai-staff-gorkbot"));
  if (cohort.courseId !== seat.courseId || (!universal && cohort.deliveryMode !== seat.deliveryMode)) throw new CohortCheckoutError("請選擇套裝對應的課程與授課方式");
  const now = new Date();
  if (cohort.status !== "open" || cohort.signupDeadline <= now || !cohort.sessions.length ||
    cohort.sessions.some(s => !Number.isFinite(Date.parse(s.startsAt)) || !Number.isFinite(Date.parse(s.endsAt)) ||
      Date.parse(s.startsAt) <= now.getTime() || Date.parse(s.endsAt) <= Date.parse(s.startsAt))) throw new CohortCheckoutError("梯次尚未開放或已截止", 409);
  await expireCohortHolds(tx, cohort.id);
  if (await occupied(tx, cohort.id) >= cohort.capacity) throw new CohortCheckoutError("梯次已額滿，請選擇其他日期", 409);
  const existing = await tx.select().from(registrations).where(and(eq(registrations.userId, userId),
    sql`(${registrations.status} IN ('confirmed','needs_review') OR (${registrations.status} = 'held' AND ${registrations.expiresAt} > clock_timestamp()))`));
  if (existing.some(r => r.cohortId === cohort.id || sessionsOverlap(r.snapshot.sessions, cohort.sessions))) throw new CohortCheckoutError("與已報名的課程時間衝突", 409);
  const [user] = await tx.select().from(usersTable).where(eq(usersTable.id, userId));
  const id = crypto.randomUUID();
  await tx.insert(registrations).values({
    id, cohortId: cohort.id, userId, mode: "bundle", gateway: bundle?.gateway ?? "admin",
    reference: `COH${crypto.randomBytes(8).toString("hex")}`, amountTwd: bundle?.amountTwd ?? 0,
    status: "confirmed", paymentStatus: "paid", paidAt: bundle?.paidAt ?? null, expiresAt: now,
    orderId: bundle?.orderId ?? null, planCode: seat.planCode, name: user.name, email: user.email, phone: user.phone,
    checkoutData: { bundleId: bundle?.id ?? null, entitlementId: seat.id, parentPaymentAmountTwd: bundle?.amountTwd ?? 0,
      ...(bundle?.checkoutData.attendanceConsent ? { attendanceConsent: bundle.checkoutData.attendanceConsent } : {}),
      ...(seat.source === "admin" ? { adminVoucher: true, paymentExempt: true } : {}),
      ...(seat.source === "upsell" ? { upsellVoucher:true, paymentExempt:true, upsellReference:seat.requestKey } : {}) },
    snapshot: { courseId: seat.courseId, courseSlug: seat.courseSlug, courseTitle: seat.courseTitle,
      cohortName: cohort.name, deliveryMode: cohort.deliveryMode, location: cohort.location, sessions: cohort.sessions,
      timezone: "Asia/Taipei", priceTwd: cohort.newStudentPriceTwd, newStudentPriceTwd: cohort.newStudentPriceTwd,
      alumniPriceTwd: cohort.alumniPriceTwd, isAlumni: item?.isAlumni ?? false, includesPhysicalClass: true,
      signupDeadline: cohort.signupDeadline.toISOString(), version: cohort.version },
  });
  await tx.update(seats).set({ registrationId: id, redeemedAt: now }).where(eq(seats.id, seat.id));
  await (await import("./learnerNotifications")).queueBookingNotice(tx, id);
  return { registrationId: id };
}
