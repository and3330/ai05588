import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import {
  lessonsTable,
  lessonContentsTable,
  lessonSlidesTable,
  lessonProgressTable,
  assignmentsTable,
  usersTable,
} from "@workspace/db/schema";
import { eq, asc, and } from "drizzle-orm";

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

router.get("/lessons", async (req, res) => {
  if (!req.session.userId) {
    res.status(401).json({ message: "未登入" });
    return;
  }

  try {
    const lessons = await db
      .select({
        id: lessonsTable.id,
        slug: lessonsTable.slug,
        lessonNumber: lessonsTable.lessonNumber,
        title: lessonsTable.title,
        summary: lessonsTable.summary,
        duration: lessonsTable.duration,
        unlocked: lessonsTable.unlocked,
        requireAssignment: lessonsTable.requireAssignment,
        tierRequired: lessonsTable.tierRequired,
        aiToolId: lessonsTable.aiToolId,
        releaseDate: lessonsTable.releaseDate,
        vimeoUrl: lessonsTable.vimeoUrl,
        googleSlidesUrl: lessonsTable.googleSlidesUrl,
        gammaUrl: lessonsTable.gammaUrl,
      })
      .from(lessonsTable)
      .orderBy(asc(lessonsTable.lessonNumber));

    const { completedSet, submittedSet } = await getUserProgress(req.session.userId);
    const userTier = await getUserCourseTier(req.session.userId);
    const now = new Date();

    const enriched = lessons.map((lesson) => {
      const completed = completedSet.has(lesson.id);
      const submitted = submittedSet.has(lesson.id);
      const tierLocked = !lessonAccessibleForTier(
        lesson.tierRequired as "starter" | "full",
        userTier,
      );

      const stripContent = <T extends { vimeoUrl: string | null; googleSlidesUrl: string | null; gammaUrl: string | null }>(l: T) =>
        tierLocked ? { ...l, vimeoUrl: null, googleSlidesUrl: null, gammaUrl: null } : l;

      const released = !lesson.releaseDate || lesson.releaseDate <= now;
      if (!released) {
        return { ...stripContent(lesson), completed, submitted, unlocked: false, tierLocked, releaseDate: lesson.releaseDate?.toISOString() || null };
      }

      const userUnlocked = !tierLocked && isLessonUnlocked(lesson, lessons, completedSet, submittedSet);
      return { ...stripContent(lesson), completed, submitted, unlocked: userUnlocked, tierLocked, releaseDate: lesson.releaseDate?.toISOString() || null };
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
    const allLessons = await db
      .select({
        id: lessonsTable.id,
        slug: lessonsTable.slug,
        lessonNumber: lessonsTable.lessonNumber,
        unlocked: lessonsTable.unlocked,
        requireAssignment: lessonsTable.requireAssignment,
        tierRequired: lessonsTable.tierRequired,
        releaseDate: lessonsTable.releaseDate,
      })
      .from(lessonsTable)
      .orderBy(asc(lessonsTable.lessonNumber));

    const lesson = allLessons.find((l) => l.slug === req.params.slug);

    if (!lesson) {
      res.status(404).json({ message: "找不到此課程" });
      return;
    }

    const userTier = await getUserCourseTier(req.session.userId);
    if (!lessonAccessibleForTier(lesson.tierRequired as "starter" | "full", userTier)) {
      res.status(403).json({
        message: "此課程需升級至完整版才能觀看 / Upgrade to Full to access this lesson",
        code: "TIER_LOCKED",
        requiresUpgrade: true,
      });
      return;
    }

    const now = new Date();
    const released = !lesson.releaseDate || lesson.releaseDate <= now;

    if (!released) {
      const dateStr = lesson.releaseDate!.toLocaleDateString("zh-TW", { timeZone: "Asia/Taipei", year: "numeric", month: "long", day: "numeric" });
      res.status(403).json({ message: `此課程將於 ${dateStr} 開放` });
      return;
    }

    const { completedSet, submittedSet } = await getUserProgress(req.session.userId);
    const userUnlocked = isLessonUnlocked(lesson, allLessons, completedSet, submittedSet);

    if (!userUnlocked) {
      const prevLesson = allLessons.find((l) => l.lessonNumber === lesson.lessonNumber - 1);
      const msg = prevLesson?.requireAssignment
        ? "請先完成上一堂課程並提交作業"
        : "請先完成上一堂課程";
      res.status(403).json({ message: msg });
      return;
    }

    const [fullLesson] = await db
      .select()
      .from(lessonsTable)
      .where(eq(lessonsTable.id, lesson.id))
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
      .where(eq(lessonContentsTable.lessonId, lesson.id))
      .orderBy(asc(lessonContentsTable.orderIndex));

    const slides = await db
      .select({
        id: lessonSlidesTable.id,
        orderIndex: lessonSlidesTable.orderIndex,
        imageUrl: lessonSlidesTable.imageUrl,
        caption: lessonSlidesTable.caption,
      })
      .from(lessonSlidesTable)
      .where(eq(lessonSlidesTable.lessonId, lesson.id))
      .orderBy(asc(lessonSlidesTable.orderIndex));

    const completed = completedSet.has(lesson.id);

    res.json({
      id: fullLesson.id,
      slug: fullLesson.slug,
      lessonNumber: fullLesson.lessonNumber,
      title: fullLesson.title,
      summary: fullLesson.summary,
      duration: fullLesson.duration,
      unlocked: true,
      completed,
      submitted: submittedSet.has(lesson.id),
      requireAssignment: fullLesson.requireAssignment,
      aiToolId: fullLesson.aiToolId,
      vimeoUrl: fullLesson.vimeoUrl,
      googleSlidesUrl: fullLesson.googleSlidesUrl,
      gammaUrl: fullLesson.gammaUrl,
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
    const allLessons = await db
      .select({
        id: lessonsTable.id,
        lessonNumber: lessonsTable.lessonNumber,
        unlocked: lessonsTable.unlocked,
        requireAssignment: lessonsTable.requireAssignment,
        releaseDate: lessonsTable.releaseDate,
      })
      .from(lessonsTable)
      .orderBy(asc(lessonsTable.lessonNumber));

    const lesson = allLessons.find((l) => l.id === lessonId);
    if (!lesson) {
      res.status(404).json({ message: "找不到此課程" });
      return;
    }

    const userTier = await getUserCourseTier(req.session.userId);
    const lessonTierRequired = ((lesson as { tierRequired?: string }).tierRequired ||
      (await db.select({ t: lessonsTable.tierRequired }).from(lessonsTable).where(eq(lessonsTable.id, lessonId)).limit(1))[0]?.t ||
      "starter") as "starter" | "full";
    if (!lessonAccessibleForTier(lessonTierRequired, userTier)) {
      res.status(403).json({
        message: "This lesson is only available on the Full plan.",
        code: "TIER_LOCKED",
        requiresUpgrade: true,
      });
      return;
    }

    const now = new Date();
    if (lesson.releaseDate && lesson.releaseDate > now) {
      res.status(403).json({ message: "此課程尚未開放" });
      return;
    }

    const { completedSet, submittedSet } = await getUserProgress(req.session.userId);
    const userUnlocked = isLessonUnlocked(lesson, allLessons, completedSet, submittedSet);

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
