import { Router, type Request, type Response, type NextFunction, type IRouter } from "express";
import { db } from "@workspace/db";
import { usersTable, lessonsTable, lessonContentsTable } from "@workspace/db/schema";
import { eq, asc } from "drizzle-orm";

const router: IRouter = Router();

async function requireAdmin(req: Request, res: Response, next: NextFunction) {
  const userId = req.session.userId;
  if (!userId) {
    res.status(401).json({ message: "未登入" });
    return;
  }

  try {
    const [user] = await db
      .select({ role: usersTable.role })
      .from(usersTable)
      .where(eq(usersTable.id, userId))
      .limit(1);

    if (!user || user.role !== "admin") {
      res.status(403).json({ message: "沒有管理員權限" });
      return;
    }

    next();
  } catch (err) {
    console.error("Admin check error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
}

router.get("/admin/lessons", requireAdmin, async (_req, res) => {
  try {
    const lessons = await db
      .select()
      .from(lessonsTable)
      .orderBy(asc(lessonsTable.lessonNumber));

    res.json(lessons);
  } catch (err) {
    console.error("Admin get lessons error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.get("/admin/lessons/:id", requireAdmin, async (req, res) => {
  try {
    const id = parseInt(req.params.id as string, 10);
    if (isNaN(id)) {
      res.status(400).json({ message: "無效的課程 ID" });
      return;
    }

    const [lesson] = await db
      .select()
      .from(lessonsTable)
      .where(eq(lessonsTable.id, id))
      .limit(1);

    if (!lesson) {
      res.status(404).json({ message: "找不到此課程" });
      return;
    }

    const contents = await db
      .select()
      .from(lessonContentsTable)
      .where(eq(lessonContentsTable.lessonId, id))
      .orderBy(asc(lessonContentsTable.orderIndex));

    res.json({ ...lesson, contents });
  } catch (err) {
    console.error("Admin get lesson error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.post("/admin/lessons", requireAdmin, async (req, res) => {
  try {
    const { slug, lessonNumber, title, summary, duration, unlocked, vimeoUrl } = req.body;

    if (!slug || !title || !summary || !duration || lessonNumber == null) {
      res.status(400).json({ message: "請填寫所有必填欄位" });
      return;
    }

    const [lesson] = await db
      .insert(lessonsTable)
      .values({
        slug,
        lessonNumber,
        title,
        summary,
        duration,
        unlocked: unlocked ?? false,
        vimeoUrl: vimeoUrl || null,
      })
      .returning();

    res.status(201).json(lesson);
  } catch (err: any) {
    if (err?.code === "23505") {
      res.status(409).json({ message: "課程代碼或編號已存在" });
      return;
    }
    console.error("Admin create lesson error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.put("/admin/lessons/:id", requireAdmin, async (req, res) => {
  try {
    const id = parseInt(req.params.id as string, 10);
    if (isNaN(id)) {
      res.status(400).json({ message: "無效的課程 ID" });
      return;
    }

    const { slug, lessonNumber, title, summary, duration, unlocked, vimeoUrl } = req.body;

    const [updated] = await db
      .update(lessonsTable)
      .set({
        ...(slug !== undefined && { slug }),
        ...(lessonNumber !== undefined && { lessonNumber }),
        ...(title !== undefined && { title }),
        ...(summary !== undefined && { summary }),
        ...(duration !== undefined && { duration }),
        ...(unlocked !== undefined && { unlocked }),
        ...(vimeoUrl !== undefined && { vimeoUrl: vimeoUrl || null }),
      })
      .where(eq(lessonsTable.id, id))
      .returning();

    if (!updated) {
      res.status(404).json({ message: "找不到此課程" });
      return;
    }

    res.json(updated);
  } catch (err: any) {
    if (err?.code === "23505") {
      res.status(409).json({ message: "課程代碼或編號已存在" });
      return;
    }
    console.error("Admin update lesson error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.delete("/admin/lessons/:id", requireAdmin, async (req, res) => {
  try {
    const id = parseInt(req.params.id as string, 10);
    if (isNaN(id)) {
      res.status(400).json({ message: "無效的課程 ID" });
      return;
    }

    const [deleted] = await db
      .delete(lessonsTable)
      .where(eq(lessonsTable.id, id))
      .returning();

    if (!deleted) {
      res.status(404).json({ message: "找不到此課程" });
      return;
    }

    res.json({ message: "課程已刪除" });
  } catch (err) {
    console.error("Admin delete lesson error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.post("/admin/lessons/:id/contents", requireAdmin, async (req, res) => {
  try {
    const lessonId = parseInt(req.params.id as string, 10);
    if (isNaN(lessonId)) {
      res.status(400).json({ message: "無效的課程 ID" });
      return;
    }

    const [lesson] = await db
      .select({ id: lessonsTable.id })
      .from(lessonsTable)
      .where(eq(lessonsTable.id, lessonId))
      .limit(1);

    if (!lesson) {
      res.status(404).json({ message: "找不到此課程" });
      return;
    }

    const { type, title, body, icon, orderIndex } = req.body;

    if (!type || !title || !body || orderIndex == null) {
      res.status(400).json({ message: "請填寫所有必填欄位" });
      return;
    }

    const [content] = await db
      .insert(lessonContentsTable)
      .values({
        lessonId,
        type,
        orderIndex,
        title,
        body,
        icon: icon || null,
      })
      .returning();

    res.status(201).json(content);
  } catch (err) {
    console.error("Admin create content error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.put("/admin/contents/:id", requireAdmin, async (req, res) => {
  try {
    const id = parseInt(req.params.id as string, 10);
    if (isNaN(id)) {
      res.status(400).json({ message: "無效的內容 ID" });
      return;
    }

    const { type, title, body, icon, orderIndex } = req.body;

    const [updated] = await db
      .update(lessonContentsTable)
      .set({
        ...(type !== undefined && { type }),
        ...(title !== undefined && { title }),
        ...(body !== undefined && { body }),
        ...(icon !== undefined && { icon: icon || null }),
        ...(orderIndex !== undefined && { orderIndex }),
      })
      .where(eq(lessonContentsTable.id, id))
      .returning();

    if (!updated) {
      res.status(404).json({ message: "找不到此內容" });
      return;
    }

    res.json(updated);
  } catch (err) {
    console.error("Admin update content error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.delete("/admin/contents/:id", requireAdmin, async (req, res) => {
  try {
    const id = parseInt(req.params.id as string, 10);
    if (isNaN(id)) {
      res.status(400).json({ message: "無效的內容 ID" });
      return;
    }

    const [deleted] = await db
      .delete(lessonContentsTable)
      .where(eq(lessonContentsTable.id, id))
      .returning();

    if (!deleted) {
      res.status(404).json({ message: "找不到此內容" });
      return;
    }

    res.json({ message: "內容已刪除" });
  } catch (err) {
    console.error("Admin delete content error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.put("/admin/lessons/:id/contents/reorder", requireAdmin, async (req, res) => {
  try {
    const lessonId = parseInt(req.params.id as string, 10);
    if (isNaN(lessonId)) {
      res.status(400).json({ message: "無效的課程 ID" });
      return;
    }

    const { orderedIds } = req.body;
    if (!Array.isArray(orderedIds) || orderedIds.length === 0) {
      res.status(400).json({ message: "請提供排序後的內容 ID 陣列" });
      return;
    }

    const existing = await db
      .select({ id: lessonContentsTable.id })
      .from(lessonContentsTable)
      .where(eq(lessonContentsTable.lessonId, lessonId));

    const existingIds = new Set(existing.map((c) => c.id));
    const allBelongToLesson = orderedIds.every((id: number) => existingIds.has(id));
    if (!allBelongToLesson) {
      res.status(400).json({ message: "部分內容 ID 不屬於此課程" });
      return;
    }

    for (let i = 0; i < orderedIds.length; i++) {
      await db
        .update(lessonContentsTable)
        .set({ orderIndex: i + 1 })
        .where(eq(lessonContentsTable.id, orderedIds[i]));
    }

    const contents = await db
      .select()
      .from(lessonContentsTable)
      .where(eq(lessonContentsTable.lessonId, lessonId))
      .orderBy(asc(lessonContentsTable.orderIndex));

    res.json(contents);
  } catch (err) {
    console.error("Admin reorder contents error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

export default router;
