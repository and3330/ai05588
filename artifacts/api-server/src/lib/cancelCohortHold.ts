import { eq } from "drizzle-orm";
import { db } from "@workspace/db";
import { cohortRegistrationsTable as registrations } from "@workspace/db/schema";
import { CohortCheckoutError, lockCohort, lockCohortBuyer } from "./cohortCommerce";
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

export async function cancelCohortHold(tx: Tx, input: {
  registrationId: string; cohortId: number; actorId: number; reason: string;
}) {
  if (!input.reason.trim() || input.reason.length > 500) throw new CohortCheckoutError("請填寫取消原因（最多 500 字）");
  const [found] = await tx.select().from(registrations).where(eq(registrations.id,input.registrationId));
  if (!found || found.cohortId !== input.cohortId) throw new CohortCheckoutError("找不到報名紀錄",404);
  await lockCohortBuyer(tx,found.userId);
  await lockCohort(tx,input.cohortId);
  const [row] = await tx.select().from(registrations).where(eq(registrations.id,input.registrationId)).for("update");
  if (row.cohortId !== input.cohortId || row.paymentStatus !== "pending") throw new CohortCheckoutError("報名或付款狀態已變更，請重新整理",409);
  if (row.status === "cancelled" && row.checkoutData.holdCancellation) return row;
  if (row.status !== "held") throw new CohortCheckoutError("此報名已無保留名額",409);
  const now = new Date();
  const [updated] = await tx.update(registrations).set({
    status:"cancelled", expiresAt:now, updatedAt:now,
    checkoutData:{...row.checkoutData,holdCancellation:{actorId:input.actorId,reason:input.reason.trim(),at:now.toISOString()}},
  }).where(eq(registrations.id,row.id)).returning();
  return updated;
}
