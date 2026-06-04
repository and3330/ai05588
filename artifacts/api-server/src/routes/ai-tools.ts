import { Router, type IRouter } from "express";
import { getArkChatClient, ARK_CHAT_MODEL } from "../lib/ark-client";
import { getAnthropicClient, CLAUDE_VISION_MODEL } from "../lib/anthropic-client";
import { db } from "@workspace/db";
import { aiToolResultsTable, customAiToolsTable, aiToolOverridesTable, lessonsTable, usersTable } from "@workspace/db/schema";
import { eq, and, desc } from "drizzle-orm";
import { GenerateAiToolBody } from "@workspace/api-zod";
import { getToolById, type AiToolDef } from "../ai-tools-config";
import { VIDEO_COURSE_TOOLS, getVideoToolById } from "../video-course-tools-config";
import { isUserEnrolledInCourse, getUserEnrolledCourseSlugs } from "../lib/courseAccess";
import { reserveCredits, settleCredits, refundReservation, calculateCredits, type TokenUsage } from "../lib/credit-billing";

const router: IRouter = Router();

async function resolveToolForUser(toolId: string, userId: number): Promise<AiToolDef | null> {
  const [user] = await db
    .select({ role: usersTable.role })
    .from(usersTable)
    .where(eq(usersTable.id, userId))
    .limit(1);

  const isAdmin = user?.role === "admin";

  // Course-gated video-creation tools (adapted skills). Gated by enrollment
  // in the required course; admins bypass via getUserEnrolledCourseSlugs.
  const videoTool = getVideoToolById(toolId);
  if (videoTool) {
    const [override] = await db
      .select()
      .from(aiToolOverridesTable)
      .where(eq(aiToolOverridesTable.toolId, toolId))
      .limit(1);

    if (override && !override.enabled) return null;

    if (videoTool.requiredCourseSlug) {
      const enrolled = await isUserEnrolledInCourse(userId, videoTool.requiredCourseSlug);
      if (!enrolled) return null;
    }

    return {
      ...videoTool,
      name: override?.name || videoTool.name,
      description: override?.description || videoTool.description,
      systemPrompt: override?.systemPrompt || videoTool.systemPrompt,
      fields: override?.fields || videoTool.fields,
    };
  }

  const builtIn = getToolById(toolId);
  if (builtIn) {
    const [override] = await db
      .select()
      .from(aiToolOverridesTable)
      .where(eq(aiToolOverridesTable.toolId, toolId))
      .limit(1);

    if (override && !override.enabled) return null;

    if (!isAdmin && builtIn.lessonNumber !== 0) {
      const lessons = await db.select().from(lessonsTable);
      const unlockedNums = new Set(lessons.filter((l) => l.unlocked).map((l) => l.lessonNumber));
      if (!unlockedNums.has(builtIn.lessonNumber)) return null;
    }

    return {
      ...builtIn,
      name: override?.name || builtIn.name,
      description: override?.description || builtIn.description,
      systemPrompt: override?.systemPrompt || builtIn.systemPrompt,
      fields: override?.fields || builtIn.fields,
    };
  }

  const [custom] = await db
    .select()
    .from(customAiToolsTable)
    .where(eq(customAiToolsTable.toolId, toolId))
    .limit(1);

  if (custom && custom.enabled) {
    if (!isAdmin && custom.lessonNumber != null) {
      const lessons = await db.select().from(lessonsTable);
      const unlockedNums = new Set(lessons.filter((l) => l.unlocked).map((l) => l.lessonNumber));
      if (!unlockedNums.has(custom.lessonNumber)) return null;
    }

    return {
      id: custom.toolId,
      name: custom.name,
      description: custom.description,
      systemPrompt: custom.systemPrompt,
      fields: custom.fields,
      lessonNumber: custom.lessonNumber ?? 0,
    };
  }

  return null;
}

router.post("/ai-tools/generate", async (req, res) => {
  if (!req.session.userId) {
    res.status(401).json({ message: "未登入" });
    return;
  }

  const parsed = GenerateAiToolBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: "請提供完整的工具參數" });
    return;
  }

  const tool = await resolveToolForUser(parsed.data.toolId, req.session.userId);
  if (!tool) {
    res.status(400).json({ message: "找不到此工具" });
    return;
  }

  const inputLines = tool.fields.map(
    (f) => `${f.label}：${(parsed.data.inputs as Record<string, string>)[f.name] || "（未填寫）"}`,
  );
  const userMessage = inputLines.join("\n");

  // Optional image input (vision). `images` is read from the raw body since the
  // shared zod schema only validates toolId + inputs (extra keys are stripped).
  // Only Anthropic-supported MIME types are accepted (jpeg/png/gif/webp).
  const rawImages = Array.isArray((req.body as { images?: unknown }).images)
    ? ((req.body as { images?: unknown[] }).images as unknown[])
    : [];
  const images = rawImages
    .filter(
      (u): u is string =>
        typeof u === "string" &&
        /^data:image\/(jpeg|png|gif|webp);base64,/.test(u),
    )
    .slice(0, tool.imageInput === "multiple" ? 6 : 1);
  const useVision = tool.imageInput && tool.imageInput !== "none" && images.length > 0;

  if (tool.imageRequired && images.length === 0) {
    res.status(400).json({ message: "此工具需要上傳圖片" });
    return;
  }

  // Image recognition runs on Claude (vision); text-only runs on ARK.
  // Require only the provider that will actually handle this request.
  if (useVision) {
    if (!process.env.AI_INTEGRATIONS_ANTHROPIC_BASE_URL || !process.env.AI_INTEGRATIONS_ANTHROPIC_API_KEY) {
      res.status(500).json({ message: "AI 服務尚未設定" });
      return;
    }
  } else if (!process.env.ARK_API_KEY) {
    res.status(500).json({ message: "AI 服務尚未設定" });
    return;
  }

  const reserved = await reserveCredits(req.session.userId);
  if (!reserved) {
    res.status(402).json({ message: "積分不足，請先充值" });
    return;
  }

  try {
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders();

    let fullResponse = "";
    let tokenUsage: TokenUsage | null = null;

    try {
      if (useVision) {
        // Image recognition is delegated to Claude (vision), which is more
        // reliable for image-to-prompt tasks than the default text model.
        const imageBlocks = images
          .map((url) => {
            const match = /^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/.exec(url);
            if (!match) return null;
            return {
              type: "image" as const,
              source: {
                type: "base64" as const,
                media_type: match[1] as
                  | "image/jpeg"
                  | "image/png"
                  | "image/gif"
                  | "image/webp",
                data: match[2],
              },
            };
          })
          .filter((b): b is NonNullable<typeof b> => b !== null);

        const stream = getAnthropicClient().messages.stream({
          model: CLAUDE_VISION_MODEL,
          max_tokens: 8192,
          system: tool.systemPrompt,
          messages: [
            {
              role: "user",
              content: [
                { type: "text" as const, text: userMessage },
                ...imageBlocks,
              ],
            },
          ],
        });

        for await (const event of stream) {
          if (
            event.type === "content_block_delta" &&
            event.delta.type === "text_delta"
          ) {
            fullResponse += event.delta.text;
            res.write(`data: ${JSON.stringify({ content: event.delta.text })}\n\n`);
          }
        }

        const finalMsg = await stream.finalMessage();
        tokenUsage = {
          promptTokens: finalMsg.usage.input_tokens ?? 0,
          completionTokens: finalMsg.usage.output_tokens ?? 0,
          totalTokens:
            (finalMsg.usage.input_tokens ?? 0) +
            (finalMsg.usage.output_tokens ?? 0),
        };
      } else {
        const stream = await getArkChatClient().chat.completions.create({
          model: ARK_CHAT_MODEL,
          max_completion_tokens: 8192,
          messages: [
            { role: "system", content: tool.systemPrompt },
            { role: "user", content: userMessage },
          ],
          stream: true,
          stream_options: { include_usage: true },
        });

        for await (const chunk of stream) {
          const content = chunk.choices[0]?.delta?.content;
          if (content) {
            fullResponse += content;
            res.write(`data: ${JSON.stringify({ content })}\n\n`);
          }
          if (chunk.usage) {
            tokenUsage = {
              promptTokens: chunk.usage.prompt_tokens ?? 0,
              completionTokens: chunk.usage.completion_tokens ?? 0,
              totalTokens: chunk.usage.total_tokens ?? 0,
            };
          }
        }
      }
    } catch (streamErr) {
      console.error("AI tool stream error:", streamErr);
      await refundReservation(req.session.userId);
      res.write(`data: ${JSON.stringify({ error: "AI 生成失敗，請稍後再試" })}\n\n`);
      res.end();
      return;
    }

    const [saved] = await db
      .insert(aiToolResultsTable)
      .values({
        userId: req.session.userId,
        toolId: parsed.data.toolId,
        inputs: parsed.data.inputs,
        result: fullResponse,
      })
      .returning();

    let creditsUsed = 1;
    if (tokenUsage) {
      creditsUsed = calculateCredits(tokenUsage);
    }

    const usageDesc = tokenUsage
      ? `AI 工具「${tool.name}」（${tokenUsage.totalTokens} tokens）`
      : `AI 工具「${tool.name}」（1 次）`;

    await settleCredits(req.session.userId, creditsUsed, usageDesc);

    res.write(`data: ${JSON.stringify({ done: true, resultId: saved.id, creditsUsed, tokenUsage })}\n\n`);
    res.end();
  } catch (err) {
    console.error("AI tool generate error:", err);
    await refundReservation(req.session.userId);
    if (!res.headersSent) {
      res.status(500).json({ message: "AI 生成失敗，請稍後再試" });
    } else {
      res.write(`data: ${JSON.stringify({ error: "AI 生成失敗，請稍後再試" })}\n\n`);
      res.end();
    }
  }
});

router.get("/ai-tools/available", async (req, res) => {
  if (!req.session.userId) {
    res.status(401).json({ message: "未登入" });
    return;
  }
  try {
    const [user] = await db
      .select({ role: usersTable.role })
      .from(usersTable)
      .where(eq(usersTable.id, req.session.userId))
      .limit(1);

    const isAdmin = user?.role === "admin";

    const lessons = await db.select().from(lessonsTable);
    const unlockedLessonNumbers = new Set(
      lessons.filter((l) => l.unlocked).map((l) => l.lessonNumber),
    );

    const overrides = await db.select().from(aiToolOverridesTable);
    const overrideMap = new Map(overrides.map((o) => [o.toolId, o]));

    const customTools = await db
      .select()
      .from(customAiToolsTable)
      .where(eq(customAiToolsTable.enabled, true))
      .orderBy(customAiToolsTable.sortOrder);

    const { AI_TOOLS } = await import("../ai-tools-config");

    const builtInFiltered = AI_TOOLS.filter((t) => {
      const override = overrideMap.get(t.id);
      const enabledOverride = override ? override.enabled : true;
      if (!enabledOverride) return false;
      if (isAdmin) return true;
      if (t.lessonNumber === 0) return true;
      return unlockedLessonNumbers.has(t.lessonNumber);
    });

    const customFiltered = customTools.filter((t) => {
      if (isAdmin) return true;
      if (t.lessonNumber == null) return true;
      return unlockedLessonNumbers.has(t.lessonNumber);
    });

    // Course-gated video tools: include only when the user is enrolled in the
    // required course (admins/sub-admins get all slugs from this helper).
    const enrolledSlugs = await getUserEnrolledCourseSlugs(req.session.userId);
    const videoFiltered = VIDEO_COURSE_TOOLS.filter((t) => {
      const override = overrideMap.get(t.id);
      if (override && !override.enabled) return false;
      return !t.requiredCourseSlug || enrolledSlugs.has(t.requiredCourseSlug);
    });

    const allTools = [
      ...builtInFiltered.map((t) => {
        const override = overrideMap.get(t.id);
        return {
          id: t.id,
          name: override?.name || t.name,
          description: override?.description || t.description,
          lessonNumber: t.lessonNumber,
          fields: override?.fields || t.fields,
          category: t.category ?? null,
          imageInput: t.imageInput ?? "none",
          imageRequired: t.imageRequired ?? false,
          isCustom: false,
        };
      }),
      ...videoFiltered.map((t) => {
        const override = overrideMap.get(t.id);
        return {
          id: t.id,
          name: override?.name || t.name,
          description: override?.description || t.description,
          lessonNumber: t.lessonNumber,
          fields: override?.fields || t.fields,
          category: t.category ?? null,
          imageInput: t.imageInput ?? "none",
          imageRequired: t.imageRequired ?? false,
          requiredCourseSlug: t.requiredCourseSlug ?? null,
          isCustom: false,
        };
      }),
      ...customFiltered.map((t) => ({
        id: t.toolId,
        name: t.name,
        description: t.description,
        lessonNumber: t.lessonNumber,
        fields: t.fields,
        category: null,
        imageInput: "none" as const,
        imageRequired: false,
        isCustom: true,
      })),
    ];

    res.json(allTools);
  } catch (err) {
    console.error("AI tools available error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.get("/ai-tools/history", async (req, res) => {
  if (!req.session.userId) {
    res.status(401).json({ message: "未登入" });
    return;
  }
  try {
    const rows = await db
      .select()
      .from(aiToolResultsTable)
      .where(eq(aiToolResultsTable.userId, req.session.userId))
      .orderBy(desc(aiToolResultsTable.createdAt));

    res.json(
      rows.map((r) => ({
        id: r.id,
        toolId: r.toolId,
        inputs: r.inputs,
        result: r.result,
        createdAt: r.createdAt.toISOString(),
      })),
    );
  } catch (err) {
    console.error("AI tools history error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.get("/ai-tools/history/:toolId", async (req, res) => {
  if (!req.session.userId) {
    res.status(401).json({ message: "未登入" });
    return;
  }
  try {
    const rows = await db
      .select()
      .from(aiToolResultsTable)
      .where(
        and(
          eq(aiToolResultsTable.userId, req.session.userId),
          eq(aiToolResultsTable.toolId, req.params.toolId),
        ),
      )
      .orderBy(desc(aiToolResultsTable.createdAt));

    res.json(
      rows.map((r) => ({
        id: r.id,
        toolId: r.toolId,
        inputs: r.inputs,
        result: r.result,
        createdAt: r.createdAt.toISOString(),
      })),
    );
  } catch (err) {
    console.error("AI tool history by tool error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

export default router;
