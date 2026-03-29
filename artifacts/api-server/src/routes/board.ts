import { Router, type IRouter, type Request, type Response } from "express";
import { db } from "@workspace/db";
import { announcementsTable, resourcesTable, usersTable, creditTransactionsTable } from "@workspace/db/schema";
import { eq, desc, sql, and } from "drizzle-orm";

const router: IRouter = Router();

router.get("/announcements", async (req: Request, res: Response) => {
  if (!req.session.userId) {
    res.status(401).json({ message: "未登入" });
    return;
  }
  try {
    const rows = await db
      .select()
      .from(announcementsTable)
      .where(eq(announcementsTable.published, true))
      .orderBy(desc(announcementsTable.pinned), desc(announcementsTable.createdAt));
    res.json(rows);
  } catch (err) {
    console.error("Get announcements error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.get("/public/articles/:slug", async (req: Request, res: Response) => {
  try {
    const { slug } = req.params;
    const [article] = await db
      .select({
        id: announcementsTable.id,
        title: announcementsTable.title,
        content: announcementsTable.content,
        category: announcementsTable.category,
        createdAt: announcementsTable.createdAt,
      })
      .from(announcementsTable)
      .where(
        and(
          eq(announcementsTable.slug, slug),
          eq(announcementsTable.published, true),
          eq(announcementsTable.shareable, true),
        )
      )
      .limit(1);

    if (!article) {
      res.status(404).json({ message: "找不到此文章" });
      return;
    }

    res.json(article);
  } catch (err) {
    console.error("Get public article error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.get("/resources", async (req: Request, res: Response) => {
  if (!req.session.userId) {
    res.status(401).json({ message: "未登入" });
    return;
  }
  try {
    const rows = await db
      .select()
      .from(resourcesTable)
      .where(eq(resourcesTable.published, true))
      .orderBy(desc(resourcesTable.createdAt));
    res.json(rows);
  } catch (err) {
    console.error("Get resources error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.post("/resources/:id/download", async (req: Request, res: Response) => {
  const userId = req.session.userId;
  if (!userId) {
    res.status(401).json({ message: "未登入" });
    return;
  }

  try {
    const id = parseInt(req.params.id);
    const [resource] = await db
      .select()
      .from(resourcesTable)
      .where(eq(resourcesTable.id, id))
      .limit(1);

    if (!resource || !resource.published) {
      res.status(404).json({ message: "找不到此資源" });
      return;
    }

    if (resource.creditCost > 0) {
      const [user] = await db
        .select({ credits: usersTable.credits })
        .from(usersTable)
        .where(eq(usersTable.id, userId))
        .limit(1);

      if (!user || user.credits < resource.creditCost) {
        res.status(400).json({ message: "積分不足", required: resource.creditCost, current: user?.credits ?? 0 });
        return;
      }

      await db.transaction(async (tx) => {
        await tx
          .update(usersTable)
          .set({ credits: sql`${usersTable.credits} - ${resource.creditCost}` })
          .where(sql`${usersTable.id} = ${userId} AND ${usersTable.credits} >= ${resource.creditCost}`);

        await tx.insert(creditTransactionsTable).values({
          userId,
          amount: -resource.creditCost,
          type: "deduction",
          description: `下載資源：${resource.title}`,
        });
      });
    }

    await db
      .update(resourcesTable)
      .set({ downloadCount: sql`${resourcesTable.downloadCount} + 1` })
      .where(eq(resourcesTable.id, id));

    const downloadUrl = resource.category === "link"
      ? resource.externalUrl
      : resource.fileUrl;

    res.json({ success: true, downloadUrl, creditDeducted: resource.creditCost });
  } catch (err) {
    console.error("Resource download error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

export default router;
