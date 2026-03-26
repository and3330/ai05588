import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import {
  lessonsTable,
  lessonContentsTable,
  lessonSlidesTable,
  lessonProgressTable,
} from "@workspace/db/schema";
import { eq, asc, and, inArray } from "drizzle-orm";

const router: IRouter = Router();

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
        vimeoUrl: lessonsTable.vimeoUrl,
        googleSlidesUrl: lessonsTable.googleSlidesUrl,
      })
      .from(lessonsTable)
      .orderBy(asc(lessonsTable.lessonNumber));

    const completedRows = await db
      .select({ lessonId: lessonProgressTable.lessonId })
      .from(lessonProgressTable)
      .where(eq(lessonProgressTable.userId, req.session.userId));

    const completedSet = new Set(completedRows.map((r) => r.lessonId));

    const enriched = lessons.map((lesson) => {
      const completed = completedSet.has(lesson.id);

      let userUnlocked = lesson.unlocked;
      if (lesson.lessonNumber === 1) {
        userUnlocked = true;
      } else {
        const prevLesson = lessons.find(
          (l) => l.lessonNumber === lesson.lessonNumber - 1,
        );
        if (prevLesson && completedSet.has(prevLesson.id)) {
          userUnlocked = true;
        }
      }

      return { ...lesson, completed, unlocked: userUnlocked };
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
      })
      .from(lessonsTable)
      .orderBy(asc(lessonsTable.lessonNumber));

    const lesson = allLessons.find((l) => l.slug === req.params.slug);

    if (!lesson) {
      res.status(404).json({ message: "找不到此課程" });
      return;
    }

    const completedRows = await db
      .select({ lessonId: lessonProgressTable.lessonId })
      .from(lessonProgressTable)
      .where(eq(lessonProgressTable.userId, req.session.userId));

    const completedSet = new Set(completedRows.map((r) => r.lessonId));

    let userUnlocked = lesson.unlocked;
    if (lesson.lessonNumber === 1) {
      userUnlocked = true;
    } else {
      const prevLesson = allLessons.find(
        (l) => l.lessonNumber === lesson.lessonNumber - 1,
      );
      if (prevLesson && completedSet.has(prevLesson.id)) {
        userUnlocked = true;
      }
    }

    if (!userUnlocked) {
      res.status(403).json({ message: "此課程尚未開放" });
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
      vimeoUrl: fullLesson.vimeoUrl,
      googleSlidesUrl: fullLesson.googleSlidesUrl,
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
      })
      .from(lessonsTable)
      .orderBy(asc(lessonsTable.lessonNumber));

    const lesson = allLessons.find((l) => l.id === lessonId);
    if (!lesson) {
      res.status(404).json({ message: "找不到此課程" });
      return;
    }

    const completedRows = await db
      .select({ lessonId: lessonProgressTable.lessonId })
      .from(lessonProgressTable)
      .where(eq(lessonProgressTable.userId, req.session.userId));

    const completedSet = new Set(completedRows.map((r) => r.lessonId));

    let userUnlocked = lesson.unlocked;
    if (lesson.lessonNumber === 1) {
      userUnlocked = true;
    } else {
      const prevLesson = allLessons.find(
        (l) => l.lessonNumber === lesson.lessonNumber - 1,
      );
      if (prevLesson && completedSet.has(prevLesson.id)) {
        userUnlocked = true;
      }
    }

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
