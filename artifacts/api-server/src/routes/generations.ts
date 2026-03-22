import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { generationHistoryTable } from "@workspace/db/schema";
import { eq, desc } from "drizzle-orm";

const router: IRouter = Router();

router.get("/generations", async (req, res) => {
  const userId = req.session.userId;
  if (!userId) {
    res.status(401).json({ message: "未登入" });
    return;
  }

  try {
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
