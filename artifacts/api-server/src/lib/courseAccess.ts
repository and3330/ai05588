import { db } from "@workspace/db";
import {
  coursesTable,
  courseEnrollmentsTable,
  courseEnrollmentEventsTable,
  usersTable,
  productPlansTable,
  productsTable,
  productPlanCourseAccessLevelsTable,
  courseAccessLevelsTable,
  courseAccessEntitlementsTable,
  COURSE_GRANT_SOURCES,
  type CourseGrantSource,
  timedCourseAccessTable,
  lessonsTable,
} from "@workspace/db/schema";
import { eq, inArray, and, sql } from "drizzle-orm";
import { recordUserEvent, type DbExecutor } from "./userEvents";
import { fulfillTimedContent, type TimedContentSnapshot } from "./timedCourseAccess";
import { ensureStudentMonthlyGift } from "./studentMonthlyGift";

export type CourseTier = "starter" | "full";
export type CourseAccessMode = "legacy" | "scoped";

export type CourseGrantSnapshot =
  | TimedContentSnapshot
  | { version: 1; mode: "legacy"; planCode: string; courseSlugs: string[] }
  | {
    version: 1; mode: "scoped"; planCode: string;
    courses: { courseId: number; courseSlug: string; accessLevelId: number; levelCode: string; levelTitle: string; lessonIds: number[] }[];
  };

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
  accessMode?: CourseAccessMode;
  /** Paid immutable snapshots must fail rather than silently skip a missing course. */
  strictTarget?: boolean;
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
  const { userId, courseSlug, source, actorId, tier = "full", accessMode = "legacy" } = input;
  const reader = executor ?? db;
  const [c] = await reader
    .select({ id: coursesTable.id, slug: coursesTable.slug, title: coursesTable.title })
    .from(coursesTable)
    .where(eq(coursesTable.slug, courseSlug))
    .limit(1);

  if (!c) {
    console.warn(`[courseAccess] grantCourse: course slug "${courseSlug}" not found`);
    if (input.strictTarget) throw new Error(`course grant target is missing: ${courseSlug}`);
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
        accessMode,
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
    // A later legacy/manual/full grant must dominate a prior scoped enrollment.
    // We retain immutable scoped snapshots (additive history), but restore the
    // historical global-tier read path rather than leaving the learner scoped.
    if (!didInsert && accessMode === "legacy") {
      await tx.update(courseEnrollmentsTable).set({
        accessMode: "legacy",
        tier: sql`CASE WHEN ${courseEnrollmentsTable.tier} = 'full' OR ${tier} = 'full' THEN 'full' ELSE 'starter' END`,
      }).where(and(
        eq(courseEnrollmentsTable.userId, userId),
        eq(courseEnrollmentsTable.courseId, c.id),
      ));
    }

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

    await ensureStudentMonthlyGift(tx, userId);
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
    .select({ id: productPlansTable.id, grantsCourseCodes: productPlansTable.grantsCourseCodes })
    .from(productPlansTable)
    .where(eq(productPlansTable.code, planCode))
    .limit(1);
  if (!plan) {
    console.warn(`[courseAccess] plan code "${planCode}" not found`);
    return false;
  }
  // A gateway retry for an already-sold scoped snapshot must be harmless even
  // if the admin archived the level after that sale. Never reinterpret it as a
  // fresh legacy grant.
  const existingReplay = await reader.select({ id: courseAccessEntitlementsTable.id })
    .from(courseAccessEntitlementsTable)
    .where(and(eq(courseAccessEntitlementsTable.userId, userId), eq(courseAccessEntitlementsTable.sourceKey, source)))
    .limit(1);
  if (existingReplay.length) return true;
  const mappings: {
    courseId: number; accessLevelId: number; courseSlug: string; levelCode: string;
    levelTitle: string; lessonIds: number[]; levelIsActive: boolean; archivedAt: Date | null; levelCourseId: number;
  }[] = await reader
    .select({
      courseId: productPlanCourseAccessLevelsTable.courseId,
      accessLevelId: productPlanCourseAccessLevelsTable.accessLevelId,
      courseSlug: coursesTable.slug,
      levelCode: courseAccessLevelsTable.code,
      levelTitle: courseAccessLevelsTable.title,
      lessonIds: courseAccessLevelsTable.lessonIds,
      levelIsActive: courseAccessLevelsTable.isActive,
      archivedAt: courseAccessLevelsTable.archivedAt,
      levelCourseId: courseAccessLevelsTable.courseId,
    })
    .from(productPlanCourseAccessLevelsTable)
    .innerJoin(coursesTable, eq(productPlanCourseAccessLevelsTable.courseId, coursesTable.id))
    .innerJoin(courseAccessLevelsTable, eq(productPlanCourseAccessLevelsTable.accessLevelId, courseAccessLevelsTable.id))
    .where(eq(productPlanCourseAccessLevelsTable.productPlanId, plan.id));

  // An unmapped plan is intentionally the old route. A mapped plan is all or
  // nothing: never silently fall through to the legacy full-course grant.
  if (planCode === "vibecoding-starter-six" &&
    (mappings.length !== 1 || mappings[0].courseSlug !== "vibecoding" || mappings[0].lessonIds.length !== 6)) {
    throw new Error("入門版前六堂權限設定不完整，不授予完整版");
  }
  if (mappings.length > 0) {
    const grants: string[] = Array.isArray(plan.grantsCourseCodes) ? plan.grantsCourseCodes as string[] : [];
    const invalid = mappings.some((m) =>
      !m.levelIsActive ||
      m.archivedAt !== null ||
      m.levelCourseId !== m.courseId ||
      !Array.isArray(m.lessonIds) ||
      m.lessonIds.length === 0 ||
      !grants.includes(m.courseSlug),
    );
    if (invalid) {
      throw new Error(`[courseAccess] invalid scoped configuration for plan "${planCode}"`);
    }
    const uniqueCourses = new Set(mappings.map((m) => m.courseId));
    if (uniqueCourses.size !== mappings.length || new Set(grants).size !== grants.length || grants.length !== mappings.length || grants.some((slug) => !mappings.some((mapping) => mapping.courseSlug === slug))) {
      throw new Error(`[courseAccess] scoped mappings must exactly cover every granted course for plan "${planCode}"`);
    }

    const work = async (tx: DbExecutor) => {
      for (const m of mappings) {
        // Snapshot level data at purchase time. Future level edits/archive
        // never reduce prior entitlements.
        await tx.insert(courseAccessEntitlementsTable).values({
          userId,
          courseId: m.courseId,
          accessLevelId: m.accessLevelId,
          levelCode: m.levelCode,
          levelTitle: m.levelTitle,
          lessonIds: m.lessonIds,
          planCode,
          sourceKey: source,
        }).onConflictDoNothing({
          target: [courseAccessEntitlementsTable.userId, courseAccessEntitlementsTable.courseId, courseAccessEntitlementsTable.sourceKey],
        });
        const inserted = await tx.insert(courseEnrollmentsTable).values({
          userId,
          courseId: m.courseId,
          tier: "starter",
          accessMode: "scoped",
          source,
          grantSource: resolveSource(source, undefined, null).grantSource,
          grantReason: `${source}|plan=${planCode}`,
          grantedByActorId: actorUserId ?? null,
        }).onConflictDoNothing({
          target: [courseEnrollmentsTable.userId, courseEnrollmentsTable.courseId],
        }).returning({ id: courseEnrollmentsTable.id });
        if (inserted.length) {
          await tx.insert(courseEnrollmentEventsTable).values({
            userId, courseId: m.courseId, courseSlug: m.courseSlug, eventType: "grant",
            grantSource: resolveSource(source, undefined, null).grantSource,
            grantReason: `${source}|plan=${planCode}`, tier: "starter",
            actorUserId: actorUserId ?? null,
            payload: { scoped: true, planCode, accessLevelId: m.accessLevelId, levelCode: m.levelCode },
          });
        }
      }
    };
    if (executor) await work(executor);
    else await db.transaction(work);
    await extendMembershipExpiry(userId, reader);
    return true;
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
 * Fulfil an immutable plan snapshot made before payment. Unlike
 * grantCoursesByPlanCode this deliberately never reads today's plan mapping,
 * level status, or lesson list after checkout has opened.
 */
export async function grantCoursesFromSnapshot(
  userId: number,
  snapshot: CourseGrantSnapshot,
  source: string,
  actorUserId?: number | null,
  executor?: DbExecutor,
): Promise<boolean> {
  const reader = executor ?? db;
  if (snapshot.version !== 1 || !snapshot.planCode) throw new Error("invalid course grant snapshot");
  if (snapshot.mode === "timed") {
    if (!executor) return db.transaction(tx => grantCoursesFromSnapshot(userId, snapshot, source, actorUserId, tx));
    await fulfillTimedContent(reader, userId, snapshot, `${source}|${snapshot.planCode}`);
    return true;
  }
  if (snapshot.mode === "legacy") {
    if (!Array.isArray(snapshot.courseSlugs) || !snapshot.courseSlugs.length) throw new Error("empty legacy course grant snapshot");
    for (const courseSlug of snapshot.courseSlugs) {
      // `grantCourse` is deliberately tolerant for legacy/admin callers. A
      // paid immutable checkout snapshot is stricter: its target must still
      // exist or fulfillment must abort atomically rather than mark it paid.
      const [course] = await reader.select({ id: coursesTable.id }).from(coursesTable)
        .where(eq(coursesTable.slug, courseSlug)).limit(1);
      if (!course) throw new Error(`course grant snapshot target is missing: ${courseSlug}`);
      await grantCourse({
        userId, courseSlug, source, reason: `${source}|plan=${snapshot.planCode}`, tier: "full",
        accessMode: "legacy", actorId: actorUserId ?? null, strictTarget: true,
      }, executor);
      // A new guest may have global courseTier=none. Persist full rights only
      // on this purchased course, without widening unrelated scoped/legacy
      // enrollments or rewriting the historical account tier.
      await reader.update(courseEnrollmentsTable).set({ snapshotTier: "full" }).where(and(
        eq(courseEnrollmentsTable.userId, userId), eq(courseEnrollmentsTable.courseId, course.id),
      ));
    }
    return true;
  }
  if (!Array.isArray(snapshot.courses) || !snapshot.courses.length) throw new Error("empty scoped course grant snapshot");
  for (const course of snapshot.courses) {
    if (!Number.isInteger(course.courseId) || !Number.isInteger(course.accessLevelId) ||
        !course.courseSlug || !course.levelCode || !course.levelTitle || !Array.isArray(course.lessonIds) || !course.lessonIds.length) {
      throw new Error("invalid scoped course grant snapshot");
    }
    const [target] = await reader.select({ id: coursesTable.id }).from(coursesTable).where(and(
      eq(coursesTable.id, course.courseId),
      eq(coursesTable.slug, course.courseSlug),
    )).limit(1);
    if (!target) throw new Error(`course grant snapshot target is missing: ${course.courseSlug}`);
    await reader.insert(courseAccessEntitlementsTable).values({
      userId, courseId: course.courseId, accessLevelId: course.accessLevelId,
      levelCode: course.levelCode, levelTitle: course.levelTitle, lessonIds: course.lessonIds,
      planCode: snapshot.planCode, sourceKey: source,
    }).onConflictDoNothing({
      target: [courseAccessEntitlementsTable.userId, courseAccessEntitlementsTable.courseId, courseAccessEntitlementsTable.sourceKey],
    });
    await grantCourse({
      userId, courseSlug: course.courseSlug, source, reason: `${source}|plan=${snapshot.planCode}`,
      tier: "starter", accessMode: "scoped", actorId: actorUserId ?? null, strictTarget: true,
    }, executor);
  }
  return true;
}

export async function planHasScopedAccessLevels(planCode: string | null | undefined): Promise<boolean> {
  if (!planCode) return false;
  const [row] = await db
    .select({ id: productPlanCourseAccessLevelsTable.id })
    .from(productPlanCourseAccessLevelsTable)
    .innerJoin(productPlansTable, eq(productPlanCourseAccessLevelsTable.productPlanId, productPlansTable.id))
    .where(eq(productPlansTable.code, planCode))
    .limit(1);
  return !!row;
}

export class PhysicalClassCheckoutRequiredError extends Error {
  constructor() { super("此方案已包含實體課，請先選擇對應班次後結帳"); }
}

export function assertOnlineOnlyCheckoutAllowed(plan: { includesPhysicalClass: boolean }): void {
  if (plan.includesPhysicalClass) throw new PhysicalClassCheckoutRequiredError();
}

/** Validate optional generic checkout context server-side; never trust a URL
 * product slug to choose a plan, price, label, or post-payment destination. */
export async function resolveActiveCheckoutPlan(
  productSlug: string | null | undefined,
  planCode: string | null | undefined,
  executor?: DbExecutor,
): Promise<{ productSlug: string; productTitle: string; planCode: string; planTitle: string } | null> {
  if (planCode === "ai-staff-monthly-live-year") throw new Error("每月直播年費請從專用報名頁購買");
  const legacyAliases = new Set(["seminar", "ai-video", "global-starter", "global-full", "direct"]);
  if (planCode === "ai-staff-monthly-live-year") throw new Error("每月直播為學員贈品，不開放單獨購買");
  if (!planCode) {
    if (productSlug) throw new Error("產品結帳缺少方案");
    return null;
  }
  const reader = executor ?? db;
  const [row] = await reader.select({
    productSlug: productsTable.slug, productTitle: productsTable.title,
    planCode: productPlansTable.code, planTitle: productPlansTable.title,
    productActive: productsTable.isActive, planActive: productPlansTable.isActive,
    includesPhysicalClass: productPlansTable.includesPhysicalClass,
  }).from(productPlansTable).innerJoin(productsTable, eq(productPlansTable.productId, productsTable.id))
    .where(eq(productPlansTable.code, planCode)).limit(1);
  if (!row) {
    if (productSlug) throw new Error("方案不屬於指定產品或已下架");
    // This is an intentionally preserved legacy alias, not a DB plan.
    if (legacyAliases.has(planCode)) return null;
    return null;
  }
  if (!row.productActive || !row.planActive || (productSlug && row.productSlug !== productSlug)) {
    throw new Error("方案不屬於指定產品或已下架");
  }
  assertOnlineOnlyCheckoutAllowed(row);
  await assertScopedPlanConfiguration(planCode, reader);
  return { productSlug: row.productSlug, productTitle: row.productTitle, planCode: row.planCode, planTitle: row.planTitle };
}

/** Returns false for a legacy/unmapped plan; throws before charging for any
 * incomplete scoped configuration. */
export async function assertScopedPlanConfiguration(planCode: string, executor?: DbExecutor): Promise<boolean> {
  const reader = executor ?? db;
  const [plan] = await reader.select({ id: productPlansTable.id, grants: productPlansTable.grantsCourseCodes })
    .from(productPlansTable).where(eq(productPlansTable.code, planCode)).limit(1);
  if (!plan) return false;
  const mappings: { courseId: number; courseSlug: string; levelCourseId: number; active: boolean; archivedAt: Date | null; lessonIds: number[] }[] = await reader.select({
    courseId: productPlanCourseAccessLevelsTable.courseId, courseSlug: coursesTable.slug,
    levelCourseId: courseAccessLevelsTable.courseId, active: courseAccessLevelsTable.isActive,
    archivedAt: courseAccessLevelsTable.archivedAt, lessonIds: courseAccessLevelsTable.lessonIds,
  }).from(productPlanCourseAccessLevelsTable)
    .innerJoin(coursesTable, eq(productPlanCourseAccessLevelsTable.courseId, coursesTable.id))
    .innerJoin(courseAccessLevelsTable, eq(productPlanCourseAccessLevelsTable.accessLevelId, courseAccessLevelsTable.id))
    .where(eq(productPlanCourseAccessLevelsTable.productPlanId, plan.id));
  if (planCode === "vibecoding-starter-six" &&
    (mappings.length !== 1 || mappings[0].courseSlug !== "vibecoding" || mappings[0].lessonIds.length !== 6)) {
    throw new Error("入門版前六堂權限設定不完整，不開放付款");
  }
  if (!mappings.length) return false;
  const grants: string[] = Array.isArray(plan.grants) ? plan.grants as string[] : [];
  const mappedSlugs = new Set(mappings.map((mapping) => mapping.courseSlug));
  const invalid = mappings.some((mapping) => !mapping.active || mapping.archivedAt !== null || mapping.levelCourseId !== mapping.courseId || !mapping.lessonIds?.length)
    || new Set(grants).size !== grants.length
    || grants.length !== mappedSlugs.size
    || grants.some((slug) => !mappedSlugs.has(slug));
  if (invalid) throw new Error("範圍權限方案設定無效或已封存");
  return true;
}

/**
 * Owner's rule (2026-12-17): whoever has bought a course is a full member by default.
 * Only an account still at "none" is raised, and never one that holds an entry-level
 * (starter) edition of a course, because the full account tier would open the rest of it.
 * Scoped enrollments are unaffected either way: they never read the account tier.
 */
export async function promoteBuyerToFull(userId: number, executor?: DbExecutor): Promise<void> {
  await (executor ?? db).update(usersTable).set({ courseTier: "full" }).where(and(
    eq(usersTable.id, userId), eq(usersTable.courseTier, "none"),
    sql`NOT EXISTS (SELECT 1 FROM course_enrollments e WHERE e.user_id = ${userId} AND (e.tier = 'starter' OR e.snapshot_tier = 'starter'))`,
  ));
}

export type UserCourseAccess = {
  enrolled: boolean;
  mode: CourseAccessMode | null;
  lessonIds: Set<number> | null;
  legacyTier: "none" | "starter" | "full";
  accessLevel: { id: number | null; code: string; title: string } | null;
};

export function isLessonAllowedByCourseAccess(
  access: UserCourseAccess,
  lessonId: number,
  tierRequired: "starter" | "full",
): boolean {
  if (!access.enrolled) return false;
  const snapshotAllowed = access.lessonIds?.has(lessonId) ?? false;
  if (access.mode === "scoped") return snapshotAllowed;
  if (snapshotAllowed) return true;
  return access.legacyTier === "full" || (access.legacyTier === "starter" && tierRequired === "starter");
}

/**
 * The sole read-side authority for course access. Scoped enrollments never
 * inherit global full rights. Legacy snapshot purchases add a course-local
 * tier while historical rows retain the account-tier behavior unchanged.
 */
export async function getUserCourseAccess(userId: number, courseId: number, executor?: DbExecutor): Promise<UserCourseAccess> {
  const reader = executor ?? db;
  const [user] = await reader.select({ role: usersTable.role, courseTier: usersTable.courseTier }).from(usersTable).where(eq(usersTable.id, userId)).limit(1);
  if (user?.role === "admin" || user?.role === "sub_admin") {
    return { enrolled: true, mode: "legacy", lessonIds: null, legacyTier: "full", accessLevel: null };
  }
  const [enrollment] = await reader.select({ accessMode: courseEnrollmentsTable.accessMode, snapshotTier: courseEnrollmentsTable.snapshotTier })
    .from(courseEnrollmentsTable)
    .where(and(eq(courseEnrollmentsTable.userId, userId), eq(courseEnrollmentsTable.courseId, courseId))).limit(1);
  const accountTier = (user?.courseTier as "none" | "starter" | "full" | undefined) ?? "none";
  const legacyTier = enrollment?.accessMode === "legacy" && enrollment.snapshotTier === "full" ? "full" :
    enrollment?.accessMode === "legacy" && enrollment.snapshotTier === "starter" && accountTier === "none" ? "starter" : accountTier;
  const timed = await reader.select().from(timedCourseAccessTable).where(and(
    eq(timedCourseAccessTable.userId, userId), eq(timedCourseAccessTable.courseId, courseId),
    sql`${timedCourseAccessTable.startsAt} <= clock_timestamp()`, sql`${timedCourseAccessTable.expiresAt} > clock_timestamp()`,
  ));
  if (!enrollment && !timed.length) return { enrolled: false, mode: null, lessonIds: new Set(), legacyTier, accessLevel: null };
  const rows = await reader.select({
    id: courseAccessEntitlementsTable.id,
    levelId: courseAccessEntitlementsTable.accessLevelId,
    levelCode: courseAccessEntitlementsTable.levelCode,
    levelTitle: courseAccessEntitlementsTable.levelTitle,
    lessonIds: courseAccessEntitlementsTable.lessonIds,
  }).from(courseAccessEntitlementsTable).where(and(
    eq(courseAccessEntitlementsTable.userId, userId),
    eq(courseAccessEntitlementsTable.courseId, courseId),
  ));
  const ids = new Set<number>();
  for (const row of rows) for (const id of row.lessonIds ?? []) ids.add(id);
  if (timed.length) {
    const lessons = await reader.select({ id: lessonsTable.id, kind: lessonsTable.contentKind }).from(lessonsTable).where(eq(lessonsTable.courseId, courseId));
    for (const right of timed) for (const lesson of lessons) {
      const correctKind = right.kind === "monthly_live" ? lesson.kind === "monthly_live" : lesson.kind === "recording";
      if (correctKind && (right.lessonIds === null || right.lessonIds.includes(lesson.id))) ids.add(lesson.id);
    }
  }
  const selected = [...rows].sort((a, b) =>
    ((b.lessonIds?.length ?? 0) - (a.lessonIds?.length ?? 0)) || (a.id - b.id),
  )[0];
  return {
    enrolled: true, mode: (enrollment?.accessMode ?? "scoped") as CourseAccessMode, lessonIds: rows.length || timed.length ? ids : null, legacyTier: enrollment ? legacyTier : "none",
    accessLevel: selected ? { id: selected.levelId, code: selected.levelCode, title: selected.levelTitle } : null,
  };
}

/**
 * Returns the set of course slugs the user is enrolled in.
 * Admins/sub-admins always have access to all active courses.
 */
export async function getUserEnrolledCourseSlugs(userId: number, excludeMonthlyGift = false, reader: DbExecutor = db): Promise<Set<string>> {
  const [user] = await reader
    .select({ role: usersTable.role, courseTier: usersTable.courseTier })
    .from(usersTable)
    .where(eq(usersTable.id, userId))
    .limit(1);

  if (!user) return new Set();

  if (user.role === "admin" || user.role === "sub_admin") {
    const all: {slug:string}[] = await reader.select({ slug: coursesTable.slug }).from(coursesTable);
    return new Set(all.map((c) => c.slug));
  }

  const rows: {slug:string}[] = await reader
    .select({ slug: coursesTable.slug })
    .from(courseEnrollmentsTable)
    .innerJoin(coursesTable, eq(courseEnrollmentsTable.courseId, coursesTable.id))
    .where(eq(courseEnrollmentsTable.userId, userId));

  const timed: {slug:string}[] = await reader.select({ slug: coursesTable.slug }).from(timedCourseAccessTable)
    .innerJoin(coursesTable, eq(coursesTable.id, timedCourseAccessTable.courseId)).where(and(
      eq(timedCourseAccessTable.userId, userId), sql`${timedCourseAccessTable.startsAt} <= clock_timestamp()`,
      sql`${timedCourseAccessTable.expiresAt} > clock_timestamp()`,
      ...(excludeMonthlyGift ? [eq(timedCourseAccessTable.kind, "recordings")] : []),
    ));
  return new Set([...rows, ...timed].map((r) => r.slug));
}

/** Sale ownership excludes monthly-only gifts; learning access remains unchanged. */
export function getUserOwnedCourseSlugs(userId: number, reader: DbExecutor = db) {
  return getUserEnrolledCourseSlugs(userId, true, reader);
}

export async function isUserEnrolledInCourse(userId: number, courseSlug: string): Promise<boolean> {
  const slugs = await getUserEnrolledCourseSlugs(userId);
  return slugs.has(courseSlug);
}
