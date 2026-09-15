import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import {
  lessonsTable,
  lessonContentsTable,
  lessonSlidesTable,
  lessonProgressTable,
  assignmentsTable,
  usersTable,
  coursesTable,
} from "@workspace/db/schema";
import { eq, asc, and } from "drizzle-orm";
import { getUserEnrolledCourseSlugs, getUserCourseAccess, isLessonAllowedByCourseAccess, type UserCourseAccess } from "../lib/courseAccess";
import { isScopedLessonUnlocked } from "../lib/courseAccessPolicy";

async function getUserCourseTier(userId: number): Promise<"none" | "starter" | "full"> {
  const [u] = await db.select({ courseTier: usersTable.courseTier, role: usersTable.role }).from(usersTable).where(eq(usersTable.id, userId)).limit(1);
  if (u?.role === "admin" || u?.role === "sub_admin") return "full";
  return (u?.courseTier as "none" | "starter" | "full" | undefined) || "none";
}

function lessonAccessibleForTier(tierRequired: "starter" | "full", userTier: "none" | "starter" | "full"): boolean {
  if (userTier === "full") return true;
  if (userTier === "starter") return tierRequired === "starter";
  return false;
}

const router: IRouter = Router();

async function getUserProgress(userId: number) {
  const completedRows = await db
    .select({ lessonId: lessonProgressTable.lessonId })
    .from(lessonProgressTable)
    .where(eq(lessonProgressTable.userId, userId));

  const submittedRows = await db
    .select({ lessonId: assignmentsTable.lessonId })
    .from(assignmentsTable)
    .where(
      and(
        eq(assignmentsTable.userId, userId),
        eq(assignmentsTable.status, "submitted"),
      ),
    );

  return {
    completedSet: new Set(completedRows.map((r) => r.lessonId)),
    submittedSet: new Set(submittedRows.map((r) => r.lessonId)),
  };
}

function isLessonUnlocked(
  lesson: { id: number; lessonNumber: number },
  allLessons: { id: number; lessonNumber: number; requireAssignment?: boolean }[],
  completedSet: Set<number>,
  submittedSet: Set<number>,
): boolean {
  if (lesson.lessonNumber === 1) return true;

  const prevLesson = allLessons.find(
    (l) => l.lessonNumber === lesson.lessonNumber - 1,
  );
  if (!prevLesson) return false;

  if (!completedSet.has(prevLesson.id)) return false;

  if (prevLesson.requireAssignment && !submittedSet.has(prevLesson.id)) return false;

  return true;
}

// Scoped selections may intentionally omit an earlier numbered unit. Their
// sequence advances through the selected units, while legacy courses retain
// their historical strict n-1 prerequisite behavior.
export function isUnlockedForCourseAccess(
  lesson: { id: number; lessonNumber: number },
  siblings: { id: number; lessonNumber: number; requireAssignment?: boolean; tierRequired?: "starter" | "full" }[],
  completedSet: Set<number>,
  submittedSet: Set<number>,
  access: UserCourseAccess,
): boolean {
  // Snapshot-bearing legacy learners use their effective union (legacy tier
  // plus snapshot) for sequencing. Pure legacy remains strict n-1 unchanged.
  if (!access.lessonIds?.size) return isLessonUnlocked(lesson, siblings, completedSet, submittedSet);
  const effectiveAllowed = new Set(siblings
    .filter((candidate) => isLessonAllowedByCourseAccess(access, candidate.id, candidate.tierRequired ?? "full"))
    .map((candidate) => candidate.id));
  return isScopedLessonUnlocked(lesson, siblings, effectiveAllowed, completedSet, submittedSet);
}

router.get("/lessons", async (req, res) => {
  if (!req.session.userId) {
    res.status(401).json({ message: "未登入" });
    return;
  }

  try {
    const courseSlugQuery = typeof req.query.courseSlug === "string" ? req.query.courseSlug : null;

    // Determine the course filter, if any.
    let courseFilterId: number | null = null;
    let courseSlugForAccess: string | null = courseSlugQuery;
    if (courseSlugQuery) {
      const [c] = await db
        .select({ id: coursesTable.id })
        .from(coursesTable)
        .where(eq(coursesTable.slug, courseSlugQuery))
        .limit(1);
      if (!c) {
        res.status(404).json({ message: "找不到此課程" });
        return;
      }
      courseFilterId = c.id;
    }

    const baseQuery = db
      .select({
        id: lessonsTable.id,
        courseId: lessonsTable.courseId,
        slug: lessonsTable.slug,
        lessonNumber: lessonsTable.lessonNumber,
        title: lessonsTable.title,
        summary: lessonsTable.summary,
        duration: lessonsTable.duration,
        unlocked: lessonsTable.unlocked,
        requireAssignment: lessonsTable.requireAssignment,
        tierRequired: lessonsTable.tierRequired,
        isPublic: lessonsTable.isPublic,
        aiToolId: lessonsTable.aiToolId,
        releaseDate: lessonsTable.releaseDate,
        vimeoUrl: lessonsTable.vimeoUrl,
        googleSlidesUrl: lessonsTable.googleSlidesUrl,
        gammaUrl: lessonsTable.gammaUrl,
      })
      .from(lessonsTable);

    const lessons = courseFilterId
      ? await baseQuery
          .where(eq(lessonsTable.courseId, courseFilterId))
          .orderBy(asc(lessonsTable.lessonNumber))
      : await baseQuery.orderBy(asc(lessonsTable.lessonNumber));

    const [{ completedSet, submittedSet }, userTier, enrolledSlugs] = await Promise.all([
      getUserProgress(req.session.userId),
      getUserCourseTier(req.session.userId),
      getUserEnrolledCourseSlugs(req.session.userId),
    ]);
    const now = new Date();

    const courseIds = [...new Set(lessons.map((l) => l.courseId).filter((id): id is number => id != null))];
    const accessByCourse = new Map<number, UserCourseAccess>();
    await Promise.all(courseIds.map(async (courseId) => {
      accessByCourse.set(courseId, await getUserCourseAccess(req.session.userId!, courseId));
    }));
    // Keep legacy enrollment filtering behavior, but never let an unfiltered
    // sequential endpoint expose non-public lessons from another course.
    const visibleLessons = lessons.filter((l) => l.isPublic || !l.courseId || accessByCourse.get(l.courseId)?.enrolled);

    const enriched = visibleLessons.map((lesson) => {
      const completed = completedSet.has(lesson.id);
      const submitted = submittedSet.has(lesson.id);
      const courseAccess = lesson.courseId ? accessByCourse.get(lesson.courseId) : undefined;
      const accessForLesson = courseAccess ?? { enrolled: false, mode: null, lessonIds: new Set<number>(), legacyTier: userTier, accessLevel: null };
      const scopedLocked = !isLessonAllowedByCourseAccess(accessForLesson, lesson.id, lesson.tierRequired as "starter" | "full");
      // A scoped snapshot is its own authority. In particular, a new scoped
      // buyer starts with legacy courseTier=none and must still see included
      // units; conversely global full must not reveal excluded units.
      const tierLocked = !lesson.isPublic && scopedLocked;

      const released = !lesson.releaseDate || lesson.releaseDate <= now;
      if (!released && !lesson.isPublic) {
        const accessibleLessons = courseAccess
          ? lessons.filter((candidate) => candidate.courseId === lesson.courseId && (candidate.isPublic || isLessonAllowedByCourseAccess(courseAccess, candidate.id, candidate.tierRequired as "starter" | "full"))).length
          : null;
        return { ...lesson, vimeoUrl: null, googleSlidesUrl: null, gammaUrl: null, completed, submitted, unlocked: false, tierLocked, accessLevel: courseAccess?.accessLevel ?? null, accessibleLessons, releaseDate: lesson.releaseDate?.toISOString() || null };
      }

      // Unlock must be computed within the same course series, otherwise a
      // lesson's "previous lesson" could resolve to a different course that
      // happens to share a lessonNumber.
      // Public-preview lessons are always unlocked regardless of enrollment,
      // release date, or prior-lesson completion.
      const userUnlocked = lesson.isPublic
        ? true
        : !tierLocked && isUnlockedForCourseAccess(lesson, lessons.filter((l) => l.courseId === lesson.courseId), completedSet, submittedSet, accessForLesson);
      const contentLocked = tierLocked || (!released && !lesson.isPublic) || !userUnlocked;
      const accessibleLessons = courseAccess
        ? lessons.filter((candidate) => candidate.courseId === lesson.courseId && (candidate.isPublic || isLessonAllowedByCourseAccess(courseAccess, candidate.id, candidate.tierRequired as "starter" | "full"))).length
        : null;
      const safeLesson = contentLocked ? { ...lesson, vimeoUrl: null, googleSlidesUrl: null, gammaUrl: null } : lesson;
      return { ...safeLesson, completed, submitted, unlocked: userUnlocked, tierLocked, accessLevel: courseAccess?.accessLevel ?? null, accessibleLessons, releaseDate: lesson.releaseDate?.toISOString() || null };
    });

    res.json(enriched);
  } catch (err) {
    console.error("Get lessons error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.get("/lessons/:slug", async (req, res) => {
  if (!req.session.userId) {
    res.status(401).json({ message: "未登入" });
    return;
  }

  try {
    const [target] = await db
      .select({
        id: lessonsTable.id,
        courseId: lessonsTable.courseId,
        slug: lessonsTable.slug,
        lessonNumber: lessonsTable.lessonNumber,
        requireAssignment: lessonsTable.requireAssignment,
        tierRequired: lessonsTable.tierRequired,
        isPublic: lessonsTable.isPublic,
        releaseDate: lessonsTable.releaseDate,
      })
      .from(lessonsTable)
      .where(eq(lessonsTable.slug, req.params.slug))
      .limit(1);

    if (!target) {
      res.status(404).json({ message: "找不到此課程" });
      return;
    }

    // Course-scoped sibling lessons for ordering / unlock logic.
    const siblings = target.courseId
      ? await db
          .select({
            id: lessonsTable.id,
            slug: lessonsTable.slug,
            lessonNumber: lessonsTable.lessonNumber,
            requireAssignment: lessonsTable.requireAssignment,
            isPublic: lessonsTable.isPublic,
            tierRequired: lessonsTable.tierRequired,
            releaseDate: lessonsTable.releaseDate,
          })
          .from(lessonsTable)
          .where(eq(lessonsTable.courseId, target.courseId))
          .orderBy(asc(lessonsTable.lessonNumber))
      : [target];

    // Course meta (for the response so the client knows which series this
    // lesson belongs to — used for course-scoped "next lesson" navigation).
    const [course] = target.courseId
      ? await db
          .select({ slug: coursesTable.slug, title: coursesTable.title })
          .from(coursesTable)
          .where(eq(coursesTable.id, target.courseId))
          .limit(1)
      : [undefined];

    // Course enrollment gate. Public-preview lessons bypass this so any
    // logged-in user can watch the free試看 lesson.
    const courseAccess = target.courseId
      ? await getUserCourseAccess(req.session.userId, target.courseId)
      : { enrolled: true, mode: "legacy" as const, lessonIds: null, legacyTier: "full" as const, accessLevel: null };
    if (target.courseId && !target.isPublic) {
      if (!courseAccess.enrolled) {
        res.status(403).json({
          message: "您尚未購買此課程",
          code: "NOT_ENROLLED",
          courseSlug: course?.slug ?? null,
        });
        return;
      }
    }

    const userTier = await getUserCourseTier(req.session.userId);
    const scopedLocked = !isLessonAllowedByCourseAccess(courseAccess, target.id, target.tierRequired as "starter" | "full");
    if (!target.isPublic && scopedLocked) {
      res.status(403).json({
        message: scopedLocked ? "此單元不在您購買的課程權限內" : "此課程需升級至完整版才能觀看 / Upgrade to Full to access this lesson",
        code: scopedLocked ? "ACCESS_LEVEL_LOCKED" : "TIER_LOCKED",
        requiresUpgrade: !scopedLocked,
      });
      return;
    }

    const now = new Date();
    const released = !target.releaseDate || target.releaseDate <= now;

    if (!released && !target.isPublic) {
      const dateStr = target.releaseDate!.toLocaleDateString("zh-TW", { timeZone: "Asia/Taipei", year: "numeric", month: "long", day: "numeric" });
      res.status(403).json({ message: `此課程將於 ${dateStr} 開放` });
      return;
    }

    const { completedSet, submittedSet } = await getUserProgress(req.session.userId);
    // Public-preview lessons skip the prior-lesson completion gate.
    const userUnlocked = target.isPublic || isUnlockedForCourseAccess(target, siblings, completedSet, submittedSet, courseAccess);

    if (!userUnlocked) {
      const prevLesson = siblings.find((l) => l.lessonNumber === target.lessonNumber - 1);
      const msg = prevLesson?.requireAssignment
        ? "請先完成上一堂課程並提交作業"
        : "請先完成上一堂課程";
      res.status(403).json({ message: msg });
      return;
    }

    const [fullLesson] = await db
      .select()
      .from(lessonsTable)
      .where(eq(lessonsTable.id, target.id))
      .limit(1);

    const contents = await db
      .select({
        id: lessonContentsTable.id,
        type: lessonContentsTable.type,
        orderIndex: lessonContentsTable.orderIndex,
        title: lessonContentsTable.title,
        body: lessonContentsTable.body,
        icon: lessonContentsTable.icon,
      })
      .from(lessonContentsTable)
      .where(eq(lessonContentsTable.lessonId, target.id))
      .orderBy(asc(lessonContentsTable.orderIndex));

    const slides = await db
      .select({
        id: lessonSlidesTable.id,
        orderIndex: lessonSlidesTable.orderIndex,
        imageUrl: lessonSlidesTable.imageUrl,
        caption: lessonSlidesTable.caption,
      })
      .from(lessonSlidesTable)
      .where(eq(lessonSlidesTable.lessonId, target.id))
      .orderBy(asc(lessonSlidesTable.orderIndex));

    const completed = completedSet.has(target.id);

    res.json({
      id: fullLesson.id,
      courseId: fullLesson.courseId,
      courseSlug: course?.slug ?? null,
      courseTitle: course?.title ?? null,
      slug: fullLesson.slug,
      lessonNumber: fullLesson.lessonNumber,
      title: fullLesson.title,
      summary: fullLesson.summary,
      duration: fullLesson.duration,
      unlocked: true,
      completed,
      submitted: submittedSet.has(target.id),
      requireAssignment: fullLesson.requireAssignment,
      aiToolId: fullLesson.aiToolId,
      vimeoUrl: fullLesson.vimeoUrl,
      googleSlidesUrl: fullLesson.googleSlidesUrl,
      gammaUrl: fullLesson.gammaUrl,
      accessLevel: courseAccess.accessLevel,
      accessibleLessons: siblings.filter((lesson) => lesson.isPublic || isLessonAllowedByCourseAccess(courseAccess, lesson.id, lesson.tierRequired as "starter" | "full")).length,
      contents,
      slides,
    });
  } catch (err) {
    console.error("Get lesson error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.post("/lessons/:id/complete", async (req, res) => {
  if (!req.session.userId) {
    res.status(401).json({ message: "未登入" });
    return;
  }

  const lessonId = parseInt(req.params.id, 10);
  if (isNaN(lessonId)) {
    res.status(400).json({ message: "無效的課程 ID" });
    return;
  }

  try {
    const [target] = await db
      .select({
        id: lessonsTable.id,
        courseId: lessonsTable.courseId,
        lessonNumber: lessonsTable.lessonNumber,
        requireAssignment: lessonsTable.requireAssignment,
        releaseDate: lessonsTable.releaseDate,
        tierRequired: lessonsTable.tierRequired,
        isPublic: lessonsTable.isPublic,
      })
      .from(lessonsTable)
      .where(eq(lessonsTable.id, lessonId))
      .limit(1);
    if (!target) {
      res.status(404).json({ message: "找不到此課程" });
      return;
    }

    const siblings = target.courseId
      ? await db
          .select({
            id: lessonsTable.id,
            lessonNumber: lessonsTable.lessonNumber,
            requireAssignment: lessonsTable.requireAssignment,
            releaseDate: lessonsTable.releaseDate,
          })
          .from(lessonsTable)
          .where(eq(lessonsTable.courseId, target.courseId))
          .orderBy(asc(lessonsTable.lessonNumber))
      : [target];

    const courseAccess = target.courseId
      ? await getUserCourseAccess(req.session.userId, target.courseId)
      : { enrolled: true, mode: "legacy" as const, lessonIds: null, legacyTier: "full" as const, accessLevel: null };
    if (target.courseId && !target.isPublic) {
      const [course] = await db
        .select({ slug: coursesTable.slug })
        .from(coursesTable)
        .where(eq(coursesTable.id, target.courseId))
        .limit(1);
      if (course && !courseAccess.enrolled) {
        res.status(403).json({ message: "您尚未購買此課程", code: "NOT_ENROLLED" });
        return;
      }
    }

    const userTier = await getUserCourseTier(req.session.userId);
    const scopedLocked = !isLessonAllowedByCourseAccess(courseAccess, target.id, target.tierRequired as "starter" | "full");
    if (!target.isPublic && scopedLocked) {
      res.status(403).json({
        message: "This lesson is only available on the Full plan.",
        code: scopedLocked ? "ACCESS_LEVEL_LOCKED" : "TIER_LOCKED",
        requiresUpgrade: !scopedLocked,
      });
      return;
    }

    const now = new Date();
    if (!target.isPublic && target.releaseDate && target.releaseDate > now) {
      res.status(403).json({ message: "此課程尚未開放" });
      return;
    }

    const { completedSet, submittedSet } = await getUserProgress(req.session.userId);
    const userUnlocked = target.isPublic || isUnlockedForCourseAccess(target, siblings, completedSet, submittedSet, courseAccess);

    if (!userUnlocked) {
      res.status(403).json({ message: "此課程尚未解鎖，無法標記完成" });
      return;
    }

    await db
      .insert(lessonProgressTable)
      .values({
        userId: req.session.userId,
        lessonId,
      })
      .onConflictDoNothing();

    res.json({ message: "課程已完成", lessonId });
  } catch (err) {
    console.error("Complete lesson error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

export default router;
