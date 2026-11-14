import { Router, type IRouter, type Request, type Response } from "express";
import { db } from "@workspace/db";
import { announcementsTable, resourcesTable, usersTable, creditTransactionsTable, showcaseWebsitesTable, lessonsTable, resourceDownloadLogsTable } from "@workspace/db/schema";
import { eq, desc, sql, and, or } from "drizzle-orm";
import { analyzeSeo } from "../lib/seoCheck";
import { captureAndStoreScreenshot } from "../lib/screenshot";
import { isBunnyPublicUrl } from "../lib/bunnyStorage";
import { sanitizeArticleHtml, articleHtmlToText } from "../lib/articleHtml";
import { requirePaidMember } from "../lib/memberAccess";

const router: IRouter = Router();

async function captureShowcaseScreenshot(id: number, url: string): Promise<void> {
  try {
    const screenshotUrl = await captureAndStoreScreenshot(url);
    if (screenshotUrl) {
      await db
        .update(showcaseWebsitesTable)
        .set({ screenshotUrl, updatedAt: new Date() })
        .where(eq(showcaseWebsitesTable.id, id));
    }
  } catch (err) {
    console.error("Showcase screenshot capture failed:", err);
  }
}

export { captureShowcaseScreenshot };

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
    res.json(rows.map(row => row.contentFormat === "html" ? {...row, content: sanitizeArticleHtml(row.content)} : row));
  } catch (err) {
    console.error("Get announcements error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.get("/public/lesson-dates", async (_req: Request, res: Response) => {
  try {
    const rows = await db
      .select({
        lessonNumber: lessonsTable.lessonNumber,
        releaseDate: lessonsTable.releaseDate,
      })
      .from(lessonsTable)
      .orderBy(lessonsTable.lessonNumber);
    const result: Record<number, string | null> = {};
    for (const r of rows) {
      result[r.lessonNumber] = r.releaseDate ? r.releaseDate.toISOString() : null;
    }
    res.json(result);
  } catch (err) {
    console.error("Get public lesson dates error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

/** Newest published knowledge articles, as title, short excerpt and first picture, for the public site's home. */
router.get("/public/articles", async (req: Request, res: Response) => {
  try {
    const limit = Math.min(Math.max(Number(req.query.limit) || 3, 1), 12);
    const rows = await db
      .select({
        title: announcementsTable.title,
        slug: announcementsTable.slug,
        coverImageUrl: announcementsTable.coverImageUrl,
        content: announcementsTable.content,
        contentFormat: announcementsTable.contentFormat,
        createdAt: announcementsTable.createdAt,
      })
      .from(announcementsTable)
      .where(
        and(
          eq(announcementsTable.published, true),
          eq(announcementsTable.shareable, true),
          eq(announcementsTable.category, "knowledge"),
          sql`coalesce(trim(${announcementsTable.slug}), '') <> ''`,
        )
      )
      .orderBy(desc(announcementsTable.createdAt))
      .limit(limit);
    res.json(rows.map((row) => {
      const text = (row.contentFormat === "html" ? articleHtmlToText(row.content) : row.content).replace(/\s+/g, " ").trim();
      // The cover set in the editor; an article without one uses the first picture inside it.
      const firstPicture = row.contentFormat === "html" ? (/<img[^>]*?src=["'](https:\/\/[^"']+)["']/i.exec(row.content)?.[1] ?? null) : null;
      const image = row.coverImageUrl || firstPicture;
      return { title: row.title, slug: row.slug, excerpt: text.length > 90 ? `${text.slice(0, 90)}…` : text, image, createdAt: row.createdAt };
    }));
  } catch (err) {
    console.error("Get public articles error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.get("/public/articles/:slug", async (req: Request, res: Response) => {
  try {
    const slug = String(req.params.slug);
    const [article] = await db
      .select({
        id: announcementsTable.id,
        title: announcementsTable.title,
        content: announcementsTable.content,
        contentFormat: announcementsTable.contentFormat,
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

    // Legacy SPA consumes this endpoint as plain text; never expose raw HTML tags.
    res.json(article.contentFormat === "html" ? {...article, content:articleHtmlToText(article.content), contentFormat:"text"} : article);
  } catch (err) {
    console.error("Get public article error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.get("/resources", async (req: Request, res: Response) => {
  if ((await requirePaidMember(req, res)) === null) return;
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
  const userId = await requirePaidMember(req, res);
  if (userId === null) return;

  try {
    const id = parseInt(String(req.params.id));
    const [resource] = await db
      .select()
      .from(resourcesTable)
      .where(eq(resourcesTable.id, id))
      .limit(1);

    if (!resource || !resource.published) {
      res.status(404).json({ message: "找不到此資源" });
      return;
    }

    if (resource.category === "text") {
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
            description: `複製文字資源：${resource.title}`,
          });
        });
      }

      await db
        .update(resourcesTable)
        .set({ downloadCount: sql`${resourcesTable.downloadCount} + 1` })
        .where(eq(resourcesTable.id, id));

      db.insert(resourceDownloadLogsTable).values({
        userId,
        resourceId: id,
        resourceTitle: resource.title,
        ipAddress: (req.headers["x-forwarded-for"] as string)?.split(",")[0]?.trim() || req.ip || null,
      }).catch((err: unknown) => console.error("Download log insert error:", err));

      res.json({ success: true, textContent: resource.textContent, creditDeducted: resource.creditCost });
      return;
    }

    const downloadUrl = resource.category === "link"
      ? resource.externalUrl
      : resource.fileUrl;

    if (!downloadUrl) {
      res.json({ success: true, downloadUrl: null, creditDeducted: 0 });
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

    db.insert(resourceDownloadLogsTable).values({
      userId,
      resourceId: id,
      resourceTitle: resource.title,
      ipAddress: (req.headers["x-forwarded-for"] as string)?.split(",")[0]?.trim() || req.ip || null,
    }).catch((err) => console.error("Download log insert error:", err));

    res.json({ success: true, downloadUrl, creditDeducted: resource.creditCost });
  } catch (err) {
    console.error("Resource download error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.get("/showcase-websites", async (req: Request, res: Response) => {
  if (!req.session.userId) {
    res.status(401).json({ message: "未登入" });
    return;
  }
  try {
    const typeFilter = req.query.type as string | undefined;

    let condition;
    if (typeFilter === "official") {
      condition = and(
        eq(showcaseWebsitesTable.type, "official"),
        eq(showcaseWebsitesTable.approved, true),
      );
    } else if (typeFilter === "student") {
      condition = and(
        eq(showcaseWebsitesTable.type, "student"),
        eq(showcaseWebsitesTable.approved, true),
      );
    } else {
      condition = eq(showcaseWebsitesTable.approved, true);
    }

    const rows = await db
      .select()
      .from(showcaseWebsitesTable)
      .where(condition)
      .orderBy(desc(showcaseWebsitesTable.featured), desc(showcaseWebsitesTable.createdAt));
    res.json(rows);
  } catch (err) {
    console.error("Get showcase websites error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.post("/showcase-websites", async (req: Request, res: Response) => {
  const userId = await requirePaidMember(req, res);
  if (userId === null) return;
  try {
    const { url, title, description, screenshotUrl } = req.body;
    if (!url || typeof url !== "string" || !title || typeof title !== "string") {
      res.status(400).json({ message: "請填寫網址和標題" });
      return;
    }
    const trimmedUrl = url.trim();
    const trimmedTitle = title.trim().slice(0, 200);
    const trimmedDesc = typeof description === "string" ? description.trim().slice(0, 1000) : null;
    if (!/^https?:\/\/.+/i.test(trimmedUrl)) {
      res.status(400).json({ message: "請輸入有效的網址（需以 http:// 或 https:// 開頭）" });
      return;
    }
    const uploadedShot =
      typeof screenshotUrl === "string" && isBunnyPublicUrl(screenshotUrl.trim())
        ? screenshotUrl.trim()
        : null;

    const [user] = await db
      .select({ name: usersTable.name })
      .from(usersTable)
      .where(eq(usersTable.id, userId))
      .limit(1);

    const [row] = await db
      .insert(showcaseWebsitesTable)
      .values({
        url: trimmedUrl,
        title: trimmedTitle,
        description: trimmedDesc,
        screenshotUrl: uploadedShot,
        type: "student",
        userId,
        userName: user?.name || "學員",
        approved: false,
      })
      .returning();

    // Only fall back to the auto-screenshot service when no image was uploaded.
    if (row?.id && !uploadedShot) {
      void captureShowcaseScreenshot(row.id, trimmedUrl);
    }

    res.json({ message: "提交成功！等待管理員審核", website: row });
  } catch (err) {
    console.error("Submit showcase website error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.get("/showcase-websites/public", async (req: Request, res: Response) => {
  try {
    const typeFilter = req.query.type as string | undefined;
    let condition;
    if (typeFilter === "official") {
      condition = and(
        eq(showcaseWebsitesTable.type, "official"),
        eq(showcaseWebsitesTable.approved, true),
      );
    } else if (typeFilter === "student") {
      condition = and(
        eq(showcaseWebsitesTable.type, "student"),
        eq(showcaseWebsitesTable.approved, true),
      );
    } else {
      condition = eq(showcaseWebsitesTable.approved, true);
    }

    const rows = await db
      .select({
        id: showcaseWebsitesTable.id,
        url: showcaseWebsitesTable.url,
        title: showcaseWebsitesTable.title,
        description: showcaseWebsitesTable.description,
        screenshotUrl: showcaseWebsitesTable.screenshotUrl,
        type: showcaseWebsitesTable.type,
        userName: showcaseWebsitesTable.userName,
        featured: showcaseWebsitesTable.featured,
        createdAt: showcaseWebsitesTable.createdAt,
      })
      .from(showcaseWebsitesTable)
      .where(condition)
      .orderBy(desc(showcaseWebsitesTable.featured), desc(showcaseWebsitesTable.createdAt));
    res.json(rows);
  } catch (err) {
    console.error("Get public showcase websites error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.post("/showcase-websites/seo-check", async (req: Request, res: Response) => {
  if (!req.session.userId) {
    res.status(401).json({ message: "未登入" });
    return;
  }
  try {
    const { url } = req.body;
    if (!url || typeof url !== "string" || !url.trim()) {
      res.status(400).json({ message: "請提供要檢測的網址" });
      return;
    }
    const report = await analyzeSeo(url.trim());
    res.json(report);
  } catch (err) {
    console.error("SEO check error:", err);
    res.status(500).json({ message: "檢測時發生錯誤，請稍後再試" });
  }
});

router.get("/showcase-websites/my", async (req: Request, res: Response) => {
  const userId = req.session.userId;
  if (!userId) {
    res.status(401).json({ message: "未登入" });
    return;
  }
  try {
    const rows = await db
      .select()
      .from(showcaseWebsitesTable)
      .where(eq(showcaseWebsitesTable.userId, userId))
      .orderBy(desc(showcaseWebsitesTable.createdAt));
    res.json(rows);
  } catch (err) {
    console.error("Get my showcase websites error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

export default router;
