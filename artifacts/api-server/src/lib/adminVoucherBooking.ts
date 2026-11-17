import { eq } from "drizzle-orm";
import { db } from "@workspace/db";
import { AdminRedeemCourseVoucherBody } from "@workspace/api-zod";
import { cohortRegistrationsTable as registrations, courseSeatEntitlementsTable as seats } from "@workspace/db/schema";
import { requireCourseOperator } from "./courseOperationsAccess";
import { CohortCheckoutError, lockCohort, lockCohortBuyer } from "./cohortCommerce";
import { redeemCourseSeat } from "./courseSeats";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
// Orval represents OpenAPI integers as z.number(); enforce the integer boundary here too.
export const adminVoucherBookingInput = AdminRedeemCourseVoucherBody.extend({
  cohortId: AdminRedeemCourseVoucherBody.shape.cohortId.int().safe(),
  reason: AdminRedeemCourseVoucherBody.shape.reason.trim().min(1),
}).strict();

/** Reuse learner redemption, including its locks, policy, eligibility and capacity checks. */
export async function adminBookVoucher(tx: Tx, actorId: number, seatId: string, cohortId: number, reason: string) {
  await requireCourseOperator(tx, actorId);
  if (!Number.isSafeInteger(cohortId) || cohortId <= 0 || typeof reason !== "string" ||
    !reason.trim() || reason.length > 500) throw new CohortCheckoutError("請選擇實體梯次並填寫代選原因");
  const [owner] = await tx.select({ userId: seats.userId }).from(seats).where(eq(seats.id, seatId));
  if (!owner) throw new CohortCheckoutError("找不到選課券", 404);
  // Same lock order as learner redemption. Lock the owner before re-reading the
  // voucher so concurrent admin/student requests cannot overwrite the booking audit.
  await lockCohortBuyer(tx, owner.userId);
  const cohort = await lockCohort(tx, cohortId);
  if (cohort.deliveryMode !== "physical") throw new CohortCheckoutError("後台代選僅限實體課梯次");
  const [seat] = await tx.select().from(seats).where(eq(seats.id, seatId));
  const result = await redeemCourseSeat(tx, owner.userId, seatId, cohortId);
  if (!seat.registrationId) {
    const [registration] = await tx.select().from(registrations).where(eq(registrations.id, result.registrationId));
    await tx.update(registrations).set({
      checkoutData: {
        ...registration.checkoutData,
        adminVoucherBooking: { actorId, reason: reason.trim(), at: new Date().toISOString() },
      },
    }).where(eq(registrations.id, result.registrationId));
  }
  return result;
}
