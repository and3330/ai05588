import { db } from "@workspace/db";
import {
  coursesTable,
  courseEnrollmentsTable,
  usersTable,
  crowdfundingPlansTable,
} from "@workspace/db/schema";
import { eq, inArray, and } from "drizzle-orm";
import { recordUserEvent } from "./userEvents";

export type CourseTier = "starter" | "full";

/**
 * Grant the given user enrollment in one or more courses (by slug).
 * Idempotent — unique constraint on (user_id, course_id) prevents duplicates.
 * Emits a `course_granted` user_event for every NEW enrollment row.
 */
export async function grantCoursesToUser(
  userId: number,
  courseSlugs: string[],
  source: string,
  tier: CourseTier = "full",
  actorUserId?: number | null,
): Promise<void> {
  if (!courseSlugs || courseSlugs.length === 0) return;

  const courses = await db
    .select({ id: coursesTable.id, slug: coursesTable.slug, title: coursesTable.title })
    .from(coursesTable)
    .where(inArray(coursesTable.slug, courseSlugs));

  if (courses.length === 0) {
    console.warn(`[courseAccess] No courses found for slugs: ${courseSlugs.join(",")}`);
    return;
  }

  for (const c of courses) {
    try {
      const inserted = await db
        .insert(courseEnrollmentsTable)
        .values({
          userId,
          courseId: c.id,
          tier,
          source,
        })
        .onConflictDoNothing({
          target: [courseEnrollmentsTable.userId, courseEnrollmentsTable.courseId],
        })
        .returning({ id: courseEnrollmentsTable.id });

      if (inserted.length > 0) {
        console.log(`[courseAccess] enrolled user=${userId} course=${c.slug} source=${source}`);
        await recordUserEvent({
          userId,
          eventType: "course_granted",
          payload: { courseSlug: c.slug, courseTitle: c.title, tier, source },
          actorUserId: actorUserId ?? null,
        });
      }
    } catch (err) {
      console.error(`[courseAccess] failed to enroll user=${userId} course=${c.slug}`, err);
    }
  }
}

/**
 * Revoke (delete) the given user's enrollment in one or more courses (by slug).
 * Emits a `course_revoked` user_event for each enrollment actually deleted.
 */
export async function revokeCoursesFromUser(
  userId: number,
  courseSlugs: string[],
  source: string,
  actorUserId?: number | null,
): Promise<number> {
  if (!courseSlugs || courseSlugs.length === 0) return 0;

  const courses = await db
    .select({ id: coursesTable.id, slug: coursesTable.slug, title: coursesTable.title })
    .from(coursesTable)
    .where(inArray(coursesTable.slug, courseSlugs));

  if (courses.length === 0) return 0;

  let totalDeleted = 0;
  for (const c of courses) {
    const deleted = await db
      .delete(courseEnrollmentsTable)
      .where(
        and(
          eq(courseEnrollmentsTable.userId, userId),
          eq(courseEnrollmentsTable.courseId, c.id),
        ),
      )
      .returning({ id: courseEnrollmentsTable.id });

    if (deleted.length > 0) {
      totalDeleted += deleted.length;
      await recordUserEvent({
        userId,
        eventType: "course_revoked",
        payload: { courseSlug: c.slug, courseTitle: c.title, source },
        actorUserId: actorUserId ?? null,
      });
    }
  }
  return totalDeleted;
}

/**
 * Grant course access derived from a crowdfunding plan code.
 * Looks up the plan's grants_course_codes array.
 */
export async function grantCoursesByPlanCode(
  userId: number,
  planCode: string | null | undefined,
  source: string,
  actorUserId?: number | null,
): Promise<void> {
  if (!planCode) return;
  const [plan] = await db
    .select({ grantsCourseCodes: crowdfundingPlansTable.grantsCourseCodes })
    .from(crowdfundingPlansTable)
    .where(eq(crowdfundingPlansTable.code, planCode))
    .limit(1);
  if (!plan) {
    console.warn(`[courseAccess] plan code "${planCode}" not found`);
    return;
  }
  const slugs = Array.isArray(plan.grantsCourseCodes) ? plan.grantsCourseCodes : [];
  if (slugs.length === 0) {
    console.warn(`[courseAccess] plan "${planCode}" has no grants_course_codes configured`);
    return;
  }
  await grantCoursesToUser(userId, slugs, source, "full", actorUserId);
}

/**
 * Returns the set of course slugs the user is enrolled in.
 * Admins/sub-admins always have access to all active courses.
 */
export async function getUserEnrolledCourseSlugs(userId: number): Promise<Set<string>> {
  const [user] = await db
    .select({ role: usersTable.role, courseTier: usersTable.courseTier })
    .from(usersTable)
    .where(eq(usersTable.id, userId))
    .limit(1);

  if (!user) return new Set();

  if (user.role === "admin" || user.role === "sub_admin") {
    const all = await db.select({ slug: coursesTable.slug }).from(coursesTable);
    return new Set(all.map((c) => c.slug));
  }

  const rows = await db
    .select({ slug: coursesTable.slug })
    .from(courseEnrollmentsTable)
    .innerJoin(coursesTable, eq(courseEnrollmentsTable.courseId, coursesTable.id))
    .where(eq(courseEnrollmentsTable.userId, userId));

  return new Set(rows.map((r) => r.slug));
}

export async function isUserEnrolledInCourse(userId: number, courseSlug: string): Promise<boolean> {
  const slugs = await getUserEnrolledCourseSlugs(userId);
  return slugs.has(courseSlug);
}
