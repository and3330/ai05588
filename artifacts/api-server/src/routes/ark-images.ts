import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { usersTable, creditTransactionsTable, generationHistoryTable } from "@workspace/db/schema";
import { eq, sql, and, gte } from "drizzle-orm";
import { GenerateArkImageBody } from "@workspace/api-zod";
import { archiveResultUrls } from "../lib/generationArchive";

const ARK_IMAGE_API_URL =
  "https://ark.ap-southeast.bytepluses.com/api/v3/images/generations";
const ARK_IMAGE_MODEL = "ep-20260309013817-zbhwl";
const CREDITS_PER_IMAGE = 3;

const TOOLS_REQUIRING_REFS = new Set([
  "ref-image-to-image",
  "image-expand-multi",
  "multi-image-fusion",
]);

const TOOLS_WITH_MULTI_COUNT = new Set([
  "text-to-multi-image",
  "image-expand-multi",
  "multi-image-fusion",
]);

async function refundCredits(
  userId: number,
  creditsNeeded: number,
  generationId: number,
  toolType: string,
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
      description: `AI 圖片生成失敗退款 (${toolType})`,
    });
    await tx
      .update(generationHistoryTable)
      .set({ status: "failed", errorMessage, updatedAt: new Date() })
      .where(eq(generationHistoryTable.id, generationId));
  });
}

const router: IRouter = Router();

router.post("/ark/images", async (req, res) => {
  const userId = req.session.userId;
  if (!userId) {
    res.status(401).json({ message: "未登入" });
    return;
  }

  try {
    const parsed = GenerateArkImageBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: "請求參數錯誤" });
      return;
    }

    const { toolType, prompt, imageCount, referenceImages, size } = parsed.data;

    if (TOOLS_REQUIRING_REFS.has(toolType) && (!referenceImages || referenceImages.length === 0)) {
      res.status(400).json({ message: "此工具需要上傳參考圖片" });
      return;
    }

    if (toolType === "multi-image-fusion" && (!referenceImages || referenceImages.length < 2)) {
      res.status(400).json({ message: "多圖融合需要至少上傳 2 張參考圖片" });
      return;
    }

    let numImages = 1;
    if (TOOLS_WITH_MULTI_COUNT.has(toolType)) {
      numImages = Math.min(Math.max(imageCount ?? 1, 1), 4);
    }

    const creditsNeeded = numImages * CREDITS_PER_IMAGE;

    const arkApiKey = process.env.ARK_API_KEY;
    if (!arkApiKey) {
      res.status(500).json({ message: "AI 圖片服務尚未設定" });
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
        description: `AI 圖片生成 (${toolType}) x${numImages}`,
      });

      const [generation] = await tx
        .insert(generationHistoryTable)
        .values({
          userId,
          toolType: toolType as "text-to-image" | "text-to-multi-image" | "ref-image-to-image" | "image-expand-multi" | "multi-image-fusion",
          prompt,
          params: { imageCount: numImages, referenceImages: referenceImages?.length ?? 0 },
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
      const imageSize = size || "2048x2048";
      const [w, h] = imageSize.split("x").map(Number);
      if (!w || !h || w * h < 3686400) {
        await refundCredits(userId, creditsNeeded, generationId, toolType, "圖片尺寸不符合要求");
        res.status(400).json({ message: `圖片解析度至少需要 3,686,400 像素（目前 ${w}×${h} = ${w * h}），請選擇較大的尺寸` });
        return;
      }
      const arkRequestBody: Record<string, unknown> = {
        model: ARK_IMAGE_MODEL,
        prompt,
        size: imageSize,
        n: numImages,
      };

      if (referenceImages && referenceImages.length > 0) {
        arkRequestBody.image_urls = referenceImages;
      }

      const arkResponse = await fetch(ARK_IMAGE_API_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${arkApiKey}`,
        },
        body: JSON.stringify(arkRequestBody),
      });

      if (!arkResponse.ok) {
        const errText = await arkResponse.text();
        console.error("ARK Image API error:", arkResponse.status, errText);
        await refundCredits(userId, creditsNeeded, generationId, toolType, "ARK API 呼叫失敗");
        res.status(500).json({ message: "AI 圖片生成失敗，請稍後再試" });
        return;
      }

      const arkData = (await arkResponse.json()) as {
        data?: Array<{ url?: string; b64_json?: string }>;
      };

      const imageUrls: string[] = [];
      if (arkData.data) {
        for (const img of arkData.data) {
          if (img.url) {
            imageUrls.push(img.url);
          } else if (img.b64_json) {
            imageUrls.push(`data:image/png;base64,${img.b64_json}`);
          }
        }
      }

      if (imageUrls.length === 0) {
        await refundCredits(userId, creditsNeeded, generationId, toolType, "未收到生成結果");
        res.status(500).json({ message: "AI 圖片生成失敗，未收到結果" });
        return;
      }

      const archivedUrls = await archiveResultUrls(imageUrls, "image");

      await db
        .update(generationHistoryTable)
        .set({ status: "completed", resultUrls: archivedUrls, updatedAt: new Date() })
        .where(eq(generationHistoryTable.id, generationId));

      res.json({
        generationId,
        images: archivedUrls,
        creditsUsed: creditsNeeded,
      });
    } catch (arkErr) {
      console.error("ARK Image API call failed:", arkErr);
      try {
        await refundCredits(userId, creditsNeeded, generationId, toolType, "伺服器內部錯誤");
      } catch (refundErr) {
        console.error("Failed to refund credits after ARK error:", refundErr);
      }
      res.status(500).json({ message: "AI 圖片生成失敗，請稍後再試" });
    }
  } catch (err) {
    console.error("Generate ARK image error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

export default router;
