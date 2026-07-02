import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { usersTable, creditTransactionsTable, generationHistoryTable } from "@workspace/db/schema";
import { eq, sql, and, gte } from "drizzle-orm";
import { GenerateArkVideoBody } from "@workspace/api-zod";
import { archiveResultUrl } from "../lib/generationArchive";

const ARK_VIDEO_API_URL =
  "https://ark.ap-southeast.bytepluses.com/api/v3/contents/generations/tasks";
const ARK_VIDEO_MODEL =
  process.env.ARK_VIDEO_MODEL || "ep-20260428161232-4znch";

const CREDITS_PER_SECOND: Record<string, number> = {
  "720p": 8,
};

async function refundVideoCredits(
  userId: number,
  creditsNeeded: number,
  generationId: number,
  resolution: string,
  errorMessage: string,
) {
  await db.transaction(async (tx) => {
    await tx
      .update(usersTable)
      .set({ credits: sql`${usersTable.credits} + ${creditsNeeded}` })
      .where(eq(usersTable.id, userId));
    await tx.insert(creditTransactionsTable).values({
      userId,
      amount: creditsNeeded,
      type: "refund",
      description: `AI 影片生成失敗退款 (${resolution})`,
    });
    await tx
      .update(generationHistoryTable)
      .set({ status: "failed", errorMessage, updatedAt: new Date() })
      .where(eq(generationHistoryTable.id, generationId));
  });
}

const router: IRouter = Router();

router.post("/ark/videos", async (req, res) => {
  const userId = req.session.userId;
  if (!userId) {
    res.status(401).json({ message: "未登入" });
    return;
  }

  try {
    const parsed = GenerateArkVideoBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: "請求參數錯誤" });
      return;
    }

    const {
      prompt,
      referenceImages,
      referenceVideoUrl,
      generateAudio,
      resolution,
      durationSeconds,
      aspectRatio,
    } = parsed.data;

    const refImages = referenceImages ?? [];

    const rate = CREDITS_PER_SECOND[resolution] ?? 8;
    const creditsNeeded = Math.ceil(rate * durationSeconds * 10) / 10;

    const arkApiKey = process.env.ARK_API_KEY;
    if (!arkApiKey) {
      res.status(500).json({ message: "AI 影片服務尚未設定" });
      return;
    }

    const result = await db.transaction(async (tx) => {
      const updated = await tx
        .update(usersTable)
        .set({ credits: sql`${usersTable.credits} - ${creditsNeeded}` })
        .where(and(eq(usersTable.id, userId), gte(usersTable.credits, creditsNeeded)))
        .returning({ credits: usersTable.credits });

      if (updated.length === 0) {
        return { error: "insufficient_credits" as const };
      }

      await tx.insert(creditTransactionsTable).values({
        userId,
        amount: -creditsNeeded,
        type: "deduction",
        description: `AI 影片生成 (${resolution}, ${durationSeconds}秒)`,
      });

      const [generation] = await tx
        .insert(generationHistoryTable)
        .values({
          userId,
          toolType: "text-image-to-video",
          prompt,
          params: {
            resolution,
            durationSeconds,
            hasReferenceImage: refImages.length > 0,
            referenceImageCount: refImages.length,
            hasReferenceVideo: !!referenceVideoUrl,
            generateAudio: generateAudio !== false,
          },
          status: "pending",
          creditsUsed: creditsNeeded,
        })
        .returning();

      return { generation, remainingCredits: updated[0].credits };
    });

    if ("error" in result) {
      const [user] = await db
        .select({ credits: usersTable.credits })
        .from(usersTable)
        .where(eq(usersTable.id, userId))
        .limit(1);
      res.status(402).json({
        message: `積分不足，需要 ${creditsNeeded} 點積分，目前餘額 ${user?.credits ?? 0} 點`,
      });
      return;
    }

    const generationId = result.generation.id;

    try {
      const contentItems: Array<{
        type: string;
        text?: string;
        image_url?: { url: string };
        video_url?: { url: string };
        role?: string;
      }> = [{ type: "text", text: prompt }];

      for (const img of refImages) {
        contentItems.push({
          type: "image_url",
          image_url: { url: img },
          role: "reference_image",
        });
      }

      if (referenceVideoUrl) {
        contentItems.push({
          type: "video_url",
          video_url: { url: referenceVideoUrl },
          role: "reference_video",
        });
      }

      const arkRequestBody: Record<string, unknown> = {
        model: ARK_VIDEO_MODEL,
        content: contentItems,
        generate_audio: generateAudio !== false,
        watermark: false,
      };

      if (durationSeconds) {
        arkRequestBody.duration = durationSeconds;
      }
      if (aspectRatio) {
        arkRequestBody.ratio = aspectRatio;
      }

      const arkResponse = await fetch(ARK_VIDEO_API_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${arkApiKey}`,
        },
        body: JSON.stringify(arkRequestBody),
      });

      if (!arkResponse.ok) {
        const errText = await arkResponse.text();
        console.error("ARK Video API error:", arkResponse.status, errText);

        let friendlyMessage = "AI 影片生成失敗，請稍後再試";
        let logMessage = "ARK API 呼叫失敗";
        try {
          const errJson = JSON.parse(errText) as {
            error?: { code?: string; message?: string };
          };
          const code = errJson.error?.code ?? "";
          logMessage = code || logMessage;

          if (code.includes("SensitiveContentDetected.PrivacyInformation")) {
            friendlyMessage =
              "參考圖被偵測到含有真實人物的臉，基於 Seedance 隱私規範無法用來生成影片。請改用插畫、動漫、物品或風景照當參考圖。積分已退回。";
          } else if (code.includes("SensitiveContent")) {
            friendlyMessage =
              "您的文字描述或參考圖被 Seedance 內容審查擋下了，請修改後再試。積分已退回。";
          } else if (code.includes("InputImage") || code.includes("InputVideo")) {
            friendlyMessage =
              "參考圖或參考影片不符合規格（可能太大、格式不支援或網址無法存取），請更換後再試。積分已退回。";
          } else if (code.includes("RateLimit") || code.includes("Throttling")) {
            friendlyMessage =
              "目前生成的人太多，伺服器忙碌中，請過 1–2 分鐘再試一次。積分已退回。";
          } else if (errJson.error?.message) {
            friendlyMessage = `生成失敗：${errJson.error.message}（積分已退回）`;
          }
        } catch {
          // not JSON, fall back to default messages
        }

        await refundVideoCredits(userId, creditsNeeded, generationId, resolution, logMessage);
        res.status(400).json({ message: friendlyMessage });
        return;
      }

      const arkData = (await arkResponse.json()) as { id?: string };
      const taskId = arkData.id;

      if (!taskId) {
        await refundVideoCredits(userId, creditsNeeded, generationId, resolution, "未收到任務 ID");
        res.status(500).json({ message: "AI 影片生成失敗，未收到任務 ID" });
        return;
      }

      await db
        .update(generationHistoryTable)
        .set({ status: "processing", arkTaskId: taskId, updatedAt: new Date() })
        .where(eq(generationHistoryTable.id, generationId));

      res.json({
        generationId,
        taskId,
        creditsUsed: creditsNeeded,
      });
    } catch (arkErr) {
      console.error("ARK Video API call failed:", arkErr);
      try {
        await refundVideoCredits(userId, creditsNeeded, generationId, resolution, "伺服器內部錯誤");
      } catch (refundErr) {
        console.error("Failed to refund credits after ARK error:", refundErr);
      }
      res.status(500).json({ message: "AI 影片生成失敗，請稍後再試" });
    }
  } catch (err) {
    console.error("Generate ARK video error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.get("/ark/videos/:taskId", async (req, res) => {
  const userId = req.session.userId;
  if (!userId) {
    res.status(401).json({ message: "未登入" });
    return;
  }

  try {
    const { taskId } = req.params;

    const [generation] = await db
      .select()
      .from(generationHistoryTable)
      .where(eq(generationHistoryTable.arkTaskId, taskId))
      .limit(1);

    if (!generation || generation.userId !== userId) {
      res.status(404).json({ message: "找不到此任務" });
      return;
    }

    if (generation.status === "completed" || generation.status === "failed") {
      res.json({
        status: generation.status,
        videoUrl: generation.resultUrls?.[0] ?? null,
        errorMessage: generation.errorMessage ?? null,
      });
      return;
    }

    const arkApiKey = process.env.ARK_API_KEY;
    if (!arkApiKey) {
      res.status(500).json({ message: "AI 影片服務尚未設定" });
      return;
    }

    const arkResponse = await fetch(`${ARK_VIDEO_API_URL}/${taskId}`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${arkApiKey}`,
      },
    });

    if (!arkResponse.ok) {
      const errText = await arkResponse.text();
      console.error("ARK Video status API error:", arkResponse.status, errText);
      res.json({
        status: "processing" as const,
        videoUrl: null,
        errorMessage: null,
      });
      return;
    }

    const arkData = (await arkResponse.json()) as {
      status?: string;
      content?: { video_url?: string };
      error?: { message?: string };
    };

    if (arkData.status === "succeeded" || arkData.status === "completed") {
      const rawVideoUrl = arkData.content?.video_url ?? null;
      const videoUrl = rawVideoUrl ? await archiveResultUrl(rawVideoUrl, "video") : null;
      await db
        .update(generationHistoryTable)
        .set({
          status: "completed",
          resultUrls: videoUrl ? [videoUrl] : [],
          updatedAt: new Date(),
        })
        .where(eq(generationHistoryTable.id, generation.id));

      res.json({ status: "completed" as const, videoUrl, errorMessage: null });
    } else if (arkData.status === "failed") {
      const errorMessage = arkData.error?.message ?? "影片生成失敗";
      await db.transaction(async (tx) => {
        const updated = await tx
          .update(generationHistoryTable)
          .set({
            status: "failed",
            errorMessage,
            updatedAt: new Date(),
          })
          .where(
            and(
              eq(generationHistoryTable.id, generation.id),
              eq(generationHistoryTable.status, "processing"),
            ),
          )
          .returning({ id: generationHistoryTable.id });

        if (updated.length > 0) {
          await tx
            .update(usersTable)
            .set({ credits: sql`${usersTable.credits} + ${generation.creditsUsed}` })
            .where(eq(usersTable.id, userId));
          await tx.insert(creditTransactionsTable).values({
            userId,
            amount: generation.creditsUsed,
            type: "refund",
            description: `AI 影片生成失敗退款 (非同步)`,
          });
        }
      });

      res.json({ status: "failed" as const, videoUrl: null, errorMessage });
    } else {
      res.json({
        status: "processing" as const,
        videoUrl: null,
        errorMessage: null,
      });
    }
  } catch (err) {
    console.error("Get ARK video status error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

export default router;
