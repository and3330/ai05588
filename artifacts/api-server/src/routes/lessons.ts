import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { lessonsTable, lessonContentsTable, lessonSlidesTable } from "@workspace/db/schema";
import { eq, asc } from "drizzle-orm";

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

    res.json(lessons);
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
    const [lesson] = await db
      .select()
      .from(lessonsTable)
      .where(eq(lessonsTable.slug, req.params.slug))
      .limit(1);

    if (!lesson) {
      res.status(404).json({ message: "找不到此課程" });
      return;
    }

    if (!lesson.unlocked) {
      res.status(403).json({ message: "此課程尚未開放" });
      return;
    }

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

    res.json({
      id: lesson.id,
      slug: lesson.slug,
      lessonNumber: lesson.lessonNumber,
      title: lesson.title,
      summary: lesson.summary,
      duration: lesson.duration,
      unlocked: lesson.unlocked,
      vimeoUrl: lesson.vimeoUrl,
      googleSlidesUrl: lesson.googleSlidesUrl,
      contents,
      slides,
    });
  } catch (err) {
    console.error("Get lesson error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

export default router;
