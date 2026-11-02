import crypto from "node:crypto";
import { and, eq, sql } from "drizzle-orm";
import { db } from "@workspace/db";
import { courseSeatEntitlementsTable as seats, coursesTable, usersTable } from "@workspace/db/schema";
import { CohortCheckoutError } from "./cohortCommerce";
import { nextAccessYear } from "./timedCourseAccess";
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
export const voucherStatus = (seat: typeof seats.$inferSelect, now = new Date()) =>
  seat.revokedAt ? "revoked" : seat.registrationId ? "redeemed" : seat.expiresAt && seat.expiresAt <= now ? "expired" : "available";

export async function revokeCourseVoucher(tx: Tx, actorId: number, seatId: string, reason: string) {
  const [actor] = await tx.select({ role: usersTable.role }).from(usersTable).where(eq(usersTable.id, actorId));
  if (actor?.role !== "admin") throw new CohortCheckoutError("需要管理員權限", 403);
  if (!reason.trim() || reason.length > 500) throw new CohortCheckoutError("請填寫收回原因");
  // Serialize with redemption on the same entitlement. No seat or payment mutation.
  await tx.execute(sql`SELECT id FROM course_seat_entitlements WHERE id = ${seatId} FOR UPDATE`);
  const [seat] = await tx.select().from(seats).where(eq(seats.id, seatId));
  if (!seat) throw new CohortCheckoutError("找不到選課券", 404);
  if (seat.registrationId) throw new CohortCheckoutError("選課券已兌換，請至梯次名單處理報名，不能直接收回", 409);
  if (seat.revokedAt) return seat;
  const [updated] = await tx.update(seats).set({revokedAt:new Date(),revokedByActorId:actorId,revokeReason:reason.trim()})
    .where(eq(seats.id,seatId)).returning();
  return updated;
}

export async function issueCourseVoucher(tx: Tx, actorId: number, input: {
  courseId: number; userEmail: string; deliveryMode: "physical" | "live" | "any"; reason: string; requestKey: string;
}) {
  const [actor] = await tx.select({ role: usersTable.role }).from(usersTable).where(eq(usersTable.id, actorId));
  if (actor?.role !== "admin") throw new CohortCheckoutError("需要管理員權限", 403);
  await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${`voucher:${actorId}:${input.requestKey}`}))`);
  const [user] = await tx.select({ id: usersTable.id }).from(usersTable)
    .where(sql`lower(${usersTable.email}) = ${input.userEmail.trim().toLowerCase()}`).limit(1);
  if (!user) throw new CohortCheckoutError("找不到學員，請確認登入 Email", 404);
  const [old] = await tx.select().from(seats).where(and(eq(seats.issuedByActorId, actorId), eq(seats.requestKey, input.requestKey)));
  if (old) {
    if (old.userId !== user.id || old.courseId !== input.courseId || old.deliveryMode !== input.deliveryMode || old.reason !== input.reason.trim()) {
      throw new CohortCheckoutError("此發券請求已使用，請重新發起", 409);
    }
    return old;
  }
  const [course] = await tx.select().from(coursesTable).where(eq(coursesTable.id, input.courseId)).limit(1);
  if (!course) throw new CohortCheckoutError("找不到課程", 404);
  const now = new Date();
  const [voucher] = await tx.insert(seats).values({
    id: crypto.randomUUID(), source: "admin", bundleId: null, planCode: `admin-voucher:${course.slug}`,
    userId: user.id, courseId: course.id, courseSlug: course.slug, courseTitle: course.title,
    deliveryMode: input.deliveryMode, createdAt: now, expiresAt: nextAccessYear(now),
    issuedByActorId: actorId, reason: input.reason.trim(), requestKey: input.requestKey,
  }).returning();
  return voucher;
}
