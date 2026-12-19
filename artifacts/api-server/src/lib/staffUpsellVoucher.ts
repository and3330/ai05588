import { eq } from "drizzle-orm";
import { db } from "@workspace/db";
import { coursesTable, courseSeatEntitlementsTable as seats } from "@workspace/db/schema";
import { grantCourse } from "./courseAccess";
import { lockCohortBuyer } from "./cohortCommerce";
import { nextAccessYear } from "./timedCourseAccess";

export const STAFF_UPSELL_COURSE = "ai-staff-gorkbot";
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** Invoke only after server eligibility (free) or verified successful payment.
 * One gift per student/course; callback retries never extend or reissue it. */
export async function grantStaffUpsellVoucher(userId:number, source:string, executor?:Tx) {
  const grant = async (tx:Tx) => {
    await lockCohortBuyer(tx,userId);
    const [course] = await tx.select().from(coursesTable).where(eq(coursesTable.slug,STAFF_UPSELL_COURSE));
    if (!course) throw new Error("Staff upsell course missing");
    await grantCourse({userId,courseSlug:course.slug,source,strictTarget:true},tx);
    const now = new Date();
    const [voucher] = await tx.insert(seats).values({
      id:`staff-upsell:${userId}`,source:"upsell",userId,courseId:course.id,
      courseSlug:course.slug,courseTitle:course.title,planCode:`cross-course-upsell:${course.slug}`,
      deliveryMode:"any",createdAt:now,expiresAt:nextAccessYear(now),requestKey:source,
      reason:"AI 超級員工跨課程加購附贈一張同課程通用選課券",
    }).onConflictDoNothing({target:seats.id}).returning();
    if (voucher) await (await import("./learnerNotifications")).queueVoucherNotice(tx, voucher);
  };
  if (executor) await grant(executor);
  else await db.transaction(grant);
}
