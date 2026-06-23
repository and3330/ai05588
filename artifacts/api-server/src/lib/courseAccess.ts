import { db } from "@workspace/db";
import {
  coursesTable,
  courseEnrollmentsTable,
  courseEnrollmentEventsTable,
  usersTable,
  productPlansTable,
  COURSE_GRANT_SOURCES,
  type CourseGrantSource,
} from "@workspace/db/schema";
import { eq, inArray, and } from "drizzle-orm";
import { recordUserEvent, type DbExecutor } from "./userEvents";

export type CourseTier = "starter" | "full";

const GRANT_SOURCE_SET = new Set<string>(COURSE_GRANT_SOURCES);

// 會員有效期限基準（台灣時間 +08）：
// - 2026/07/01 之前的授權 → 有效到 2027/07/31
// - 2026/07/01 起的授權（含購買）→ 時效再加一年，有效到 2028/07/31
const MEMBERSHIP_EXTENSION_CUTOFF = new Date("2026-06-30T16:00:00.000Z"); // 2026-07-01 00:00:00 +08
const MEMBERSHIP_BASE_EXPIRY = new Date("2027-07-31T15:59:59.000Z"); // 2027-07-31 23:59:59 +08
const MEMBERSHIP_EXTENDED_EXPIRY = new Date("2028-07-31T15:59:59.000Z"); // 2028-07-31 23:59:59 +08

/**
 * 依授權時間推算學員的會員有效期限。
 */
export function computeMembershipExpiry(at: Date = new Date()): Date {
  return at >= MEMBERSHIP_EXTENSION_CUTOFF ? MEMBERSHIP_EXTENDED_EXPIRY : MEMBERSHIP_BASE_EXPIRY;
}

/**
 * 將學員的會員有效期限延展到目標基準日（只延長、不縮短）。
 * 任何課程授權（購買 / 後台手動授權等）都會呼叫，確保有課的學員一定有有效期限。
 */
async function extendMembershipExpiry(userId: number, reader: DbExecutor): Promise<void> {
  try {
    const target = computeMembershipExpiry();
    const [cur] = await reader
      .select({ exp: usersTable.membershipExpiresAt })
      .from(usersTable)
      .where(eq(usersTable.id, userId))
      .limit(1);
    if (!cur?.exp || cur.exp < target) {
      await reader
        .update(usersTable)
        .set({ membershipExpiresAt: target })
        .where(eq(usersTable.id, userId));
    }
  } catch (err) {
    console.error(`[courseAccess] extendMembershipExpiry failed user=${userId}`, err);
  }
}

/**
 * Parse a legacy free-form source string (e.g. "stripe:sess_xxx",
 * "airwallex_upsell:int_yyy", "admin_batch_grant") into a structured
 * {grantSource, grantReason}. Used so old call-sites keep working while
 * new call-sites can pass structured values directly.
 */
export function parseGrantSource(source: string | null | undefined): {
  grantSource: CourseGrantSource;
  grantReason: string;
} {
  const raw = (source ?? "").trim();
  if (!raw) return { grantSource: "system_backfill", grantReason: "" };

  const colonIdx = raw.indexOf(":");
  const prefix = colonIdx >= 0 ? raw.slice(0, colonIdx) : raw;
  const p = prefix.toLowerCase();

  if (p.startsWith("stripe")) return { grantSource: "stripe", grantReason: raw };
  if (p === "ecpay" || p.startsWith("ecpay")) return { grantSource: "ecpay", grantReason: raw };
  if (p.startsWith("airwallex")) return { grantSource: "airwallex", grantReason: raw };
  if (p.startsWith("free_upsell")) return { grantSource: "free_upsell", grantReason: raw };
  if (p === "pay4u" || p.startsWith("pay4u")) return { grantSource: "pay4u", grantReason: raw };
  if (p.startsWith("admin")) return { grantSource: "admin_manual", grantReason: raw };
  if (p === "seminar_walkin") return { grantSource: "seminar_walkin", grantReason: raw };
  if (p === "import") return { grantSource: "import", grantReason: raw };
  if (p === "system_backfill" || p === "backfill")
    return { grantSource: "system_backfill", grantReason: raw };

  // Default: treat as backfill so unknown legacy strings still carry the
  // original text in `grant_reason` for forensic lookup.
  return { grantSource: "system_backfill", grantReason: raw };
}

export type GrantCourseInput = {
  userId: number;
  courseSlug: string;
  source: string;
  reason?: string | null;
  grantSource?: CourseGrantSource;
  actorId?: number | null;
  tier?: CourseTier;
};

export type RevokeCourseInput = {
  userId: number;
  courseSlug: string;
  source: string;
  reason?: string | null;
  grantSource?: CourseGrantSource;
  actorId?: number | null;
};

function resolveSource(
  source: string,
  explicitGrantSource: CourseGrantSource | undefined,
  explicitReason: string | null | undefined,
): { grantSource: CourseGrantSource; grantReason: string } {
  if (explicitGrantSource && GRANT_SOURCE_SET.has(explicitGrantSource)) {
    return {
      grantSource: explicitGrantSource,
      grantReason: (explicitReason ?? source ?? "").trim() || explicitGrantSource,
    };
  }
  const parsed = parseGrantSource(source);
  return {
    grantSource: parsed.grantSource,
    grantReason: (explicitReason ?? parsed.grantReason ?? "").trim() || source || "",
  };
}

/**
 * Single entry point for granting a user access to one course.
 * - Idempotent (unique on user_id + course_id)
 * - Writes the enrollment row (with grant_source / grant_reason / granted_by_actor_id)
 * - Always appends a `course_enrollment_events` row (grant) regardless of whether
 *   the enrollment was new — gives forensic history for "re-grant" attempts.
 * - Also writes a `course_granted` user_event for the legacy timeline.
 */
export async function grantCourse(
  input: GrantCourseInput,
  executor?: DbExecutor,
): Promise<{ inserted: boolean }> {
  const { userId, courseSlug, source, actorId, tier = "full" } = input;
  const reader = executor ?? db;
  const [c] = await reader
    .select({ id: coursesTable.id, slug: coursesTable.slug, title: coursesTable.title })
    .from(coursesTable)
    .where(eq(coursesTable.slug, courseSlug))
    .limit(1);

  if (!c) {
    console.warn(`[courseAccess] grantCourse: course slug "${courseSlug}" not found`);
    return { inserted: false };
  }

  const { grantSource, grantReason } = resolveSource(
    source,
    input.grantSource,
    input.reason,
  );

  // Enrollment + audit event must be atomic — either both land or neither
  // does. When the caller passes an `executor` (an outer transaction handle)
  // we run inline so the outer tx controls atomicity; otherwise we open our
  // own inner transaction.
  const doWork = async (tx: DbExecutor): Promise<boolean> => {
    const ret = await tx
      .insert(courseEnrollmentsTable)
      .values({
        userId,
        courseId: c.id,
        tier,
        source,
        grantSource,
        grantReason,
        grantedByActorId: actorId ?? null,
      })
      .onConflictDoNothing({
        target: [courseEnrollmentsTable.userId, courseEnrollmentsTable.courseId],
      })
      .returning({ id: courseEnrollmentsTable.id });
    const didInsert = ret.length > 0;

    await tx.insert(courseEnrollmentEventsTable).values({
      userId,
      courseId: c.id,
      courseSlug: c.slug,
      eventType: "grant",
      grantSource,
      grantReason,
      tier,
      actorUserId: actorId ?? null,
      payload: {
        courseTitle: c.title,
        rawSource: source,
        newEnrollment: didInsert,
      },
    });

    return didInsert;
  };

  let inserted = false;
  try {
    inserted = executor
      ? await doWork(executor)
      : await db.transaction(async (tx) => doWork(tx));
  } catch (err) {
    console.error(`[courseAccess] grantCourse tx failed user=${userId} slug=${courseSlug}`, err);
    throw err;
  }

  // 不論是否新建 enrollment（含重複購買 / 重新授權）都延展會員有效期限。
  await extendMembershipExpiry(userId, reader);

  if (inserted) {
    console.log(
      `[courseAccess] enrolled user=${userId} course=${c.slug} grantSource=${grantSource} reason=${grantReason}`,
    );
    await recordUserEvent(
      {
        userId,
        eventType: "course_granted",
        payload: {
          courseSlug: c.slug,
          courseTitle: c.title,
          tier,
          source,
          grantSource,
          grantReason,
        },
        actorUserId: actorId ?? null,
      },
      executor,
    );
  }

  return { inserted };
}

/**
 * Single entry point for revoking a course enrollment.
 * Writes a `course_enrollment_events` row (revoke) regardless of whether a row was deleted,
 * so attempts to revoke non-existent enrollments are also auditable.
 */
export async function revokeCourse(input: RevokeCourseInput): Promise<{ removed: boolean }> {
  const { userId, courseSlug, source, actorId } = input;
  const [c] = await db
    .select({ id: coursesTable.id, slug: coursesTable.slug, title: coursesTable.title })
    .from(coursesTable)
    .where(eq(coursesTable.slug, courseSlug))
    .limit(1);

  if (!c) return { removed: false };

  const { grantSource, grantReason } = resolveSource(
    source,
    input.grantSource,
    input.reason,
  );

  let removed = false;
  try {
    removed = await db.transaction(async (tx) => {
      const deleted = await tx
        .delete(courseEnrollmentsTable)
        .where(
          and(
            eq(courseEnrollmentsTable.userId, userId),
            eq(courseEnrollmentsTable.courseId, c.id),
          ),
        )
        .returning({ id: courseEnrollmentsTable.id });
      const didRemove = deleted.length > 0;

      await tx.insert(courseEnrollmentEventsTable).values({
        userId,
        courseId: c.id,
        courseSlug: c.slug,
        eventType: "revoke",
        grantSource,
        grantReason,
        actorUserId: actorId ?? null,
        payload: {
          courseTitle: c.title,
          rawSource: source,
          removed: didRemove,
        },
      });

      return didRemove;
    });
  } catch (err) {
    console.error(`[courseAccess] revokeCourse tx failed user=${userId} slug=${courseSlug}`, err);
    throw err;
  }

  if (removed) {
    await recordUserEvent({
      userId,
      eventType: "course_revoked",
      payload: {
        courseSlug: c.slug,
        courseTitle: c.title,
        source,
        grantSource,
        grantReason,
      },
      actorUserId: actorId ?? null,
    });
  }

  return { removed };
}

/**
 * Legacy wrapper — kept for backward compatibility while call-sites migrate.
 * Internally delegates to `grantCourse` for each slug.
 */
export async function grantCoursesToUser(
  userId: number,
  courseSlugs: string[],
  source: string,
  tier: CourseTier = "full",
  actorUserId?: number | null,
): Promise<void> {
  if (!courseSlugs || courseSlugs.length === 0) return;
  for (const slug of courseSlugs) {
    await grantCourse({ userId, courseSlug: slug, source, tier, actorId: actorUserId ?? null });
  }
}

/**
 * Legacy wrapper. Returns the number of enrollments actually deleted.
 */
export async function revokeCoursesFromUser(
  userId: number,
  courseSlugs: string[],
  source: string,
  actorUserId?: number | null,
): Promise<number> {
  if (!courseSlugs || courseSlugs.length === 0) return 0;
  let removed = 0;
  for (const slug of courseSlugs) {
    const r = await revokeCourse({ userId, courseSlug: slug, source, actorId: actorUserId ?? null });
    if (r.removed) removed += 1;
  }
  return removed;
}

/**
 * Grant course access derived from a product plan code.
 */
export async function grantCoursesByPlanCode(
  userId: number,
  planCode: string | null | undefined,
  source: string,
  actorUserId?: number | null,
  executor?: DbExecutor,
): Promise<boolean> {
  if (!planCode) return false;
  const reader = executor ?? db;
  const [plan] = await reader
    .select({ grantsCourseCodes: productPlansTable.grantsCourseCodes })
    .from(productPlansTable)
    .where(eq(productPlansTable.code, planCode))
    .limit(1);
  if (!plan) {
    console.warn(`[courseAccess] plan code "${planCode}" not found`);
    return false;
  }
  const slugs = Array.isArray(plan.grantsCourseCodes) ? plan.grantsCourseCodes : [];
  if (slugs.length === 0) {
    console.warn(`[courseAccess] plan "${planCode}" has no grants_course_codes configured`);
    return false;
  }
  // Carry plan code in the reason so it's queryable later.
  const reason = `${source}|plan=${planCode}`;
  for (const slug of slugs) {
    await grantCourse(
      {
        userId,
        courseSlug: slug,
        source,
        reason,
        tier: "full",
        actorId: actorUserId ?? null,
      },
      executor,
    );
  }
  return true;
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
