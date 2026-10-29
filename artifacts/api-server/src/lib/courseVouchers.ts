import crypto from "node:crypto";
import { and, eq, sql } from "drizzle-orm";
import { db } from "@workspace/db";
import { courseSeatEntitlementsTable as seats, coursesTable, usersTable } from "@workspace/db/schema";
import { CohortCheckoutError } from "./cohortCommerce";
import { nextAccessYear } from "./timedCourseAccess";
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
export const voucherStatus = (seat: typeof seats.$inferSelect, now = new Date()) =>
  seat.registrationId ? "redeemed" : seat.expiresAt && seat.expiresAt <= now ? "expired" : "available";

export async function issueCourseVoucher(tx: Tx, actorId: number, input: {
  courseId: number; userEmail: string; deliveryMode: "physical" | "live"; reason: string; requestKey: string;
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
