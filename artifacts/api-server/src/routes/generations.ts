import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { generationHistoryTable } from "@workspace/db/schema";
import { eq, desc, and, like, lt } from "drizzle-orm";
import { settleImageGeneration } from "../lib/cmaiImageJobs";

const router: IRouter = Router();

router.get("/generations", async (req, res) => {
  const userId = req.session.userId;
  if (!userId) {
    res.status(401).json({ message: "未登入" });
    return;
  }

  try {
    // Image jobs sent to 創意工坊 are normally closed by the page or the server watcher.
    // After a restart neither may be running, so opening the history closes the stragglers.
    const waiting = await db
      .select()
      .from(generationHistoryTable)
      .where(and(
        eq(generationHistoryTable.userId, userId),
        eq(generationHistoryTable.status, "processing"),
        like(generationHistoryTable.arkTaskId, "cmai:%"),
        lt(generationHistoryTable.createdAt, new Date(Date.now() - 30_000)),
      ))
      .limit(5);
    await Promise.allSettled(waiting.map(settleImageGeneration));

    const records = await db
      .select({
        id: generationHistoryTable.id,
        toolType: generationHistoryTable.toolType,
        prompt: generationHistoryTable.prompt,
        status: generationHistoryTable.status,
        resultUrls: generationHistoryTable.resultUrls,
        creditsUsed: generationHistoryTable.creditsUsed,
        createdAt: generationHistoryTable.createdAt,
      })
      .from(generationHistoryTable)
      .where(eq(generationHistoryTable.userId, userId))
      .orderBy(desc(generationHistoryTable.createdAt))
      .limit(100);

    res.json(
      records.map((r) => ({
        ...r,
        createdAt: r.createdAt.toISOString(),
      }))
    );
  } catch (err) {
    console.error("Get generations error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

export default router;
