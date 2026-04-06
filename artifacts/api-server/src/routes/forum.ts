import { Router, type Request, type Response } from "express";
import { db } from "@workspace/db";
import { forumPostsTable, forumRepliesTable, usersTable } from "@workspace/db/schema";
import { eq, desc, sql, asc } from "drizzle-orm";

const router = Router();

router.get("/forum/posts", async (req: Request, res: Response) => {
  if (!req.session.userId) {
    res.status(401).json({ message: "未登入" });
    return;
  }

  try {
    const posts = await db
      .select({
        id: forumPostsTable.id,
        userId: forumPostsTable.userId,
        title: forumPostsTable.title,
        content: forumPostsTable.content,
        pinned: forumPostsTable.pinned,
        replyCount: forumPostsTable.replyCount,
        createdAt: forumPostsTable.createdAt,
        updatedAt: forumPostsTable.updatedAt,
        authorName: usersTable.name,
        authorRole: usersTable.role,
      })
      .from(forumPostsTable)
      .leftJoin(usersTable, eq(forumPostsTable.userId, usersTable.id))
      .orderBy(desc(forumPostsTable.pinned), desc(forumPostsTable.createdAt));

    res.json(posts);
  } catch (err) {
    console.error("Forum list error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.get("/forum/posts/:id", async (req: Request, res: Response) => {
  if (!req.session.userId) {
    res.status(401).json({ message: "未登入" });
    return;
  }

  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) {
      res.status(400).json({ message: "無效的 ID" });
      return;
    }
    const [post] = await db
      .select({
        id: forumPostsTable.id,
        userId: forumPostsTable.userId,
        title: forumPostsTable.title,
        content: forumPostsTable.content,
        pinned: forumPostsTable.pinned,
        replyCount: forumPostsTable.replyCount,
        createdAt: forumPostsTable.createdAt,
        updatedAt: forumPostsTable.updatedAt,
        authorName: usersTable.name,
        authorRole: usersTable.role,
      })
      .from(forumPostsTable)
      .leftJoin(usersTable, eq(forumPostsTable.userId, usersTable.id))
      .where(eq(forumPostsTable.id, id))
      .limit(1);

    if (!post) {
      res.status(404).json({ message: "找不到此討論" });
      return;
    }

    const replies = await db
      .select({
        id: forumRepliesTable.id,
        postId: forumRepliesTable.postId,
        userId: forumRepliesTable.userId,
        content: forumRepliesTable.content,
        createdAt: forumRepliesTable.createdAt,
        authorName: usersTable.name,
        authorRole: usersTable.role,
      })
      .from(forumRepliesTable)
      .leftJoin(usersTable, eq(forumRepliesTable.userId, usersTable.id))
      .where(eq(forumRepliesTable.postId, id))
      .orderBy(asc(forumRepliesTable.createdAt));

    res.json({ post, replies });
  } catch (err) {
    console.error("Forum post detail error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.post("/forum/posts", async (req: Request, res: Response) => {
  const userId = req.session.userId;
  if (!userId) {
    res.status(401).json({ message: "未登入" });
    return;
  }

  try {
    const { title, content } = req.body as { title?: string; content?: string };
    if (!title?.trim() || !content?.trim()) {
      res.status(400).json({ message: "標題和內容為必填" });
      return;
    }

    const [post] = await db
      .insert(forumPostsTable)
      .values({
        userId,
        title: title.trim(),
        content: content.trim(),
      })
      .returning();

    res.json(post);
  } catch (err) {
    console.error("Forum create post error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.post("/forum/posts/:id/replies", async (req: Request, res: Response) => {
  const userId = req.session.userId;
  if (!userId) {
    res.status(401).json({ message: "未登入" });
    return;
  }

  try {
    const postId = parseInt(req.params.id);
    const { content } = req.body as { content?: string };
    if (!content?.trim()) {
      res.status(400).json({ message: "回覆內容為必填" });
      return;
    }

    const [post] = await db
      .select({ id: forumPostsTable.id })
      .from(forumPostsTable)
      .where(eq(forumPostsTable.id, postId))
      .limit(1);

    if (!post) {
      res.status(404).json({ message: "找不到此討論" });
      return;
    }

    const [reply] = await db
      .insert(forumRepliesTable)
      .values({
        postId,
        userId,
        content: content.trim(),
      })
      .returning();

    await db
      .update(forumPostsTable)
      .set({
        replyCount: sql`${forumPostsTable.replyCount} + 1`,
        updatedAt: new Date(),
      })
      .where(eq(forumPostsTable.id, postId));

    res.json(reply);
  } catch (err) {
    console.error("Forum create reply error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.put("/admin/forum/posts/:id/pin", async (req: Request, res: Response) => {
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
      res.status(403).json({ message: "無權限" });
      return;
    }

    const id = parseInt(req.params.id);
    const [post] = await db
      .select({ pinned: forumPostsTable.pinned })
      .from(forumPostsTable)
      .where(eq(forumPostsTable.id, id))
      .limit(1);

    if (!post) {
      res.status(404).json({ message: "找不到此討論" });
      return;
    }

    const [updated] = await db
      .update(forumPostsTable)
      .set({ pinned: !post.pinned, updatedAt: new Date() })
      .where(eq(forumPostsTable.id, id))
      .returning();

    res.json(updated);
  } catch (err) {
    console.error("Forum pin error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.delete("/admin/forum/posts/:id", async (req: Request, res: Response) => {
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
      res.status(403).json({ message: "無權限" });
      return;
    }

    const id = parseInt(req.params.id);
    await db.delete(forumPostsTable).where(eq(forumPostsTable.id, id));
    res.json({ success: true });
  } catch (err) {
    console.error("Forum delete post error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.delete("/admin/forum/replies/:id", async (req: Request, res: Response) => {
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
      res.status(403).json({ message: "無權限" });
      return;
    }

    const replyId = parseInt(req.params.id);
    const [deleted] = await db
      .delete(forumRepliesTable)
      .where(eq(forumRepliesTable.id, replyId))
      .returning();

    if (deleted) {
      await db
        .update(forumPostsTable)
        .set({
          replyCount: sql`GREATEST(${forumPostsTable.replyCount} - 1, 0)`,
        })
        .where(eq(forumPostsTable.id, deleted.postId));
    }

    res.json({ success: true });
  } catch (err) {
    console.error("Forum delete reply error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.delete("/forum/posts/:id", async (req: Request, res: Response) => {
  const userId = req.session.userId;
  if (!userId) {
    res.status(401).json({ message: "未登入" });
    return;
  }

  try {
    const id = parseInt(req.params.id);
    const [post] = await db
      .select({ userId: forumPostsTable.userId })
      .from(forumPostsTable)
      .where(eq(forumPostsTable.id, id))
      .limit(1);

    if (!post) {
      res.status(404).json({ message: "找不到此討論" });
      return;
    }

    const [user] = await db
      .select({ role: usersTable.role })
      .from(usersTable)
      .where(eq(usersTable.id, userId))
      .limit(1);

    if (post.userId !== userId && user?.role !== "admin") {
      res.status(403).json({ message: "無權限刪除" });
      return;
    }

    await db.delete(forumPostsTable).where(eq(forumPostsTable.id, id));
    res.json({ success: true });
  } catch (err) {
    console.error("Forum delete own post error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

export default router;
