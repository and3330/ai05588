import { Router, type Request, type Response } from "express";
import { db } from "@workspace/db";
import { forumPostsTable, forumRepliesTable, forumReactionsTable, usersTable } from "@workspace/db/schema";
import { eq, desc, sql, asc, and, inArray } from "drizzle-orm";

const router = Router();

const REACTION_TYPES = ["like", "love", "haha", "wow", "sad"] as const;

async function getReactionsForTargets(
  targetType: string,
  targetIds: number[],
  currentUserId: number
) {
  if (targetIds.length === 0) return {};

  const reactions = await db
    .select({
      targetId: forumReactionsTable.targetId,
      reactionType: forumReactionsTable.reactionType,
      userId: forumReactionsTable.userId,
      userName: usersTable.name,
    })
    .from(forumReactionsTable)
    .leftJoin(usersTable, eq(forumReactionsTable.userId, usersTable.id))
    .where(
      and(
        eq(forumReactionsTable.targetType, targetType),
        inArray(forumReactionsTable.targetId, targetIds)
      )
    );

  const map: Record<number, {
    counts: Record<string, number>;
    userReaction: string | null;
    users: Record<string, string[]>;
  }> = {};

  for (const id of targetIds) {
    map[id] = { counts: {}, userReaction: null, users: {} };
  }

  for (const r of reactions) {
    const entry = map[r.targetId];
    if (!entry) continue;
    entry.counts[r.reactionType] = (entry.counts[r.reactionType] || 0) + 1;
    if (r.userId === currentUserId) {
      entry.userReaction = r.reactionType;
    }
    if (!entry.users[r.reactionType]) entry.users[r.reactionType] = [];
    if (r.userName) entry.users[r.reactionType].push(r.userName);
  }

  return map;
}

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
        likeCount: forumPostsTable.likeCount,
        createdAt: forumPostsTable.createdAt,
        updatedAt: forumPostsTable.updatedAt,
        authorName: usersTable.name,
        authorRole: usersTable.role,
      })
      .from(forumPostsTable)
      .leftJoin(usersTable, eq(forumPostsTable.userId, usersTable.id))
      .orderBy(desc(forumPostsTable.pinned), desc(forumPostsTable.createdAt));

    const postIds = posts.map((p) => p.id);

    const postReactions = await getReactionsForTargets("post", postIds, req.session.userId);

    const recentReplies = postIds.length > 0
      ? await db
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
          .where(inArray(forumRepliesTable.postId, postIds))
          .orderBy(asc(forumRepliesTable.createdAt))
      : [];

    const replyIds = recentReplies.map((r) => r.id);
    const replyReactions = await getReactionsForTargets("reply", replyIds, req.session.userId);

    const repliesByPost: Record<number, typeof recentReplies> = {};
    for (const r of recentReplies) {
      if (!repliesByPost[r.postId]) repliesByPost[r.postId] = [];
      repliesByPost[r.postId].push(r);
    }

    const enrichedPosts = posts.map((post) => ({
      ...post,
      reactions: postReactions[post.id] || { counts: {}, userReaction: null, users: {} },
      replies: (repliesByPost[post.id] || []).map((r) => ({
        ...r,
        reactions: replyReactions[r.id] || { counts: {}, userReaction: null, users: {} },
      })),
    }));

    res.json(enrichedPosts);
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
    const id = parseInt(String(req.params.id));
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
        likeCount: forumPostsTable.likeCount,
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

    const postReactions = await getReactionsForTargets("post", [id], req.session.userId);
    const replyIds = replies.map((r) => r.id);
    const replyReactions = await getReactionsForTargets("reply", replyIds, req.session.userId);

    res.json({
      post: {
        ...post,
        reactions: postReactions[id] || { counts: {}, userReaction: null, users: {} },
      },
      replies: replies.map((r) => ({
        ...r,
        reactions: replyReactions[r.id] || { counts: {}, userReaction: null, users: {} },
      })),
    });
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
    if (!content?.trim()) {
      res.status(400).json({ message: "請輸入內容" });
      return;
    }

    const [post] = await db
      .insert(forumPostsTable)
      .values({
        userId,
        title: title?.trim() || null,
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
    const postId = parseInt(String(req.params.id));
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

    const [enrichedReply] = await db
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
      .where(eq(forumRepliesTable.id, reply.id))
      .limit(1);

    res.json({
      ...enrichedReply,
      reactions: { counts: {}, userReaction: null, users: {} },
    });
  } catch (err) {
    console.error("Forum create reply error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.post("/forum/reactions", async (req: Request, res: Response) => {
  const userId = req.session.userId;
  if (!userId) {
    res.status(401).json({ message: "未登入" });
    return;
  }

  try {
    const { targetType, targetId, reactionType } = req.body as {
      targetType?: string;
      targetId?: number;
      reactionType?: string;
    };

    if (!targetType || !targetId || !reactionType) {
      res.status(400).json({ message: "缺少必要參數" });
      return;
    }

    if (!["post", "reply"].includes(targetType)) {
      res.status(400).json({ message: "無效的目標類型" });
      return;
    }

    if (!(REACTION_TYPES as readonly string[]).includes(reactionType)) {
      res.status(400).json({ message: "無效的反應類型" });
      return;
    }

    if (targetType === "post") {
      const [target] = await db.select({ id: forumPostsTable.id }).from(forumPostsTable).where(eq(forumPostsTable.id, targetId)).limit(1);
      if (!target) { res.status(404).json({ message: "找不到此貼文" }); return; }
    } else {
      const [target] = await db.select({ id: forumRepliesTable.id }).from(forumRepliesTable).where(eq(forumRepliesTable.id, targetId)).limit(1);
      if (!target) { res.status(404).json({ message: "找不到此留言" }); return; }
    }

    const [existing] = await db
      .select()
      .from(forumReactionsTable)
      .where(
        and(
          eq(forumReactionsTable.userId, userId),
          eq(forumReactionsTable.targetType, targetType),
          eq(forumReactionsTable.targetId, targetId)
        )
      )
      .limit(1);

    if (existing) {
      if (existing.reactionType === reactionType) {
        await db.delete(forumReactionsTable).where(eq(forumReactionsTable.id, existing.id));
        if (targetType === "post") {
          await db
            .update(forumPostsTable)
            .set({ likeCount: sql`GREATEST(${forumPostsTable.likeCount} - 1, 0)` })
            .where(eq(forumPostsTable.id, targetId));
        }
        res.json({ action: "removed", reactionType: null });
      } else {
        await db
          .update(forumReactionsTable)
          .set({ reactionType })
          .where(eq(forumReactionsTable.id, existing.id));
        res.json({ action: "changed", reactionType });
      }
    } else {
      await db.insert(forumReactionsTable).values({
        userId,
        targetType,
        targetId,
        reactionType,
      });
      if (targetType === "post") {
        await db
          .update(forumPostsTable)
          .set({ likeCount: sql`${forumPostsTable.likeCount} + 1` })
          .where(eq(forumPostsTable.id, targetId));
      }
      res.json({ action: "added", reactionType });
    }
  } catch (err) {
    console.error("Forum reaction error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.delete("/forum/reactions", async (req: Request, res: Response) => {
  const userId = req.session.userId;
  if (!userId) {
    res.status(401).json({ message: "未登入" });
    return;
  }

  try {
    const { targetType, targetId } = req.body as {
      targetType?: string;
      targetId?: number;
    };

    if (!targetType || !targetId) {
      res.status(400).json({ message: "缺少必要參數" });
      return;
    }

    const [existing] = await db
      .select()
      .from(forumReactionsTable)
      .where(
        and(
          eq(forumReactionsTable.userId, userId),
          eq(forumReactionsTable.targetType, targetType),
          eq(forumReactionsTable.targetId, targetId)
        )
      )
      .limit(1);

    if (existing) {
      await db.delete(forumReactionsTable).where(eq(forumReactionsTable.id, existing.id));
      if (targetType === "post") {
        await db
          .update(forumPostsTable)
          .set({ likeCount: sql`GREATEST(${forumPostsTable.likeCount} - 1, 0)` })
          .where(eq(forumPostsTable.id, targetId));
      }
    }

    res.json({ action: "removed" });
  } catch (err) {
    console.error("Forum delete reaction error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.delete("/forum/replies/:id", async (req: Request, res: Response) => {
  const userId = req.session.userId;
  if (!userId) {
    res.status(401).json({ message: "未登入" });
    return;
  }

  try {
    const replyId = parseInt(String(req.params.id));
    if (isNaN(replyId)) {
      res.status(400).json({ message: "無效的 ID" });
      return;
    }

    const [reply] = await db
      .select({ id: forumRepliesTable.id, userId: forumRepliesTable.userId, postId: forumRepliesTable.postId })
      .from(forumRepliesTable)
      .where(eq(forumRepliesTable.id, replyId))
      .limit(1);

    if (!reply) {
      res.status(404).json({ message: "找不到此留言" });
      return;
    }

    if (reply.userId !== userId) {
      res.status(403).json({ message: "無權限刪除" });
      return;
    }

    await db.delete(forumReactionsTable).where(
      and(eq(forumReactionsTable.targetType, "reply"), eq(forumReactionsTable.targetId, replyId))
    );
    await db.delete(forumRepliesTable).where(eq(forumRepliesTable.id, replyId));

    await db
      .update(forumPostsTable)
      .set({ replyCount: sql`GREATEST(${forumPostsTable.replyCount} - 1, 0)` })
      .where(eq(forumPostsTable.id, reply.postId));

    res.json({ success: true });
  } catch (err) {
    console.error("Forum delete own reply error:", err);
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

    const id = parseInt(String(req.params.id));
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

    const id = parseInt(String(req.params.id));
    const replyRows = await db.select({ id: forumRepliesTable.id }).from(forumRepliesTable).where(eq(forumRepliesTable.postId, id));
    const replyIds = replyRows.map((r) => r.id);
    if (replyIds.length > 0) {
      await db.delete(forumReactionsTable).where(
        and(eq(forumReactionsTable.targetType, "reply"), inArray(forumReactionsTable.targetId, replyIds))
      );
    }
    await db.delete(forumReactionsTable).where(
      and(eq(forumReactionsTable.targetType, "post"), eq(forumReactionsTable.targetId, id))
    );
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

    const replyId = parseInt(String(req.params.id));
    await db.delete(forumReactionsTable).where(
      and(eq(forumReactionsTable.targetType, "reply"), eq(forumReactionsTable.targetId, replyId))
    );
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
    const id = parseInt(String(req.params.id));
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

    const replyRows = await db.select({ id: forumRepliesTable.id }).from(forumRepliesTable).where(eq(forumRepliesTable.postId, id));
    const replyIds = replyRows.map((r) => r.id);
    if (replyIds.length > 0) {
      await db.delete(forumReactionsTable).where(
        and(eq(forumReactionsTable.targetType, "reply"), inArray(forumReactionsTable.targetId, replyIds))
      );
    }
    await db.delete(forumReactionsTable).where(
      and(eq(forumReactionsTable.targetType, "post"), eq(forumReactionsTable.targetId, id))
    );
    await db.delete(forumPostsTable).where(eq(forumPostsTable.id, id));
    res.json({ success: true });
  } catch (err) {
    console.error("Forum delete own post error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

export default router;
