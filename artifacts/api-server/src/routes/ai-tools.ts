import { Router, type IRouter } from "express";
import { ARK_TOOLS_MODEL, ARK_RESPONSES_URL } from "../lib/ark-client";
import { db } from "@workspace/db";
import { aiToolResultsTable, customAiToolsTable, aiToolOverridesTable, lessonsTable, usersTable } from "@workspace/db/schema";
import { eq, and, desc } from "drizzle-orm";
import { GenerateAiToolBody } from "@workspace/api-zod";
import { getToolById, type AiToolDef } from "../ai-tools-config";
import { reserveCredits, settleCredits, refundReservation, calculateCredits, type TokenUsage } from "../lib/credit-billing";

const router: IRouter = Router();

async function resolveToolForUser(toolId: string, userId: number): Promise<AiToolDef | null> {
  const [user] = await db
    .select({ role: usersTable.role })
    .from(usersTable)
    .where(eq(usersTable.id, userId))
    .limit(1);

  const isAdmin = user?.role === "admin";

  const builtIn = getToolById(toolId);
  if (builtIn) {
    const [override] = await db
      .select()
      .from(aiToolOverridesTable)
      .where(eq(aiToolOverridesTable.toolId, toolId))
      .limit(1);

    if (override && !override.enabled) return null;

    if (!isAdmin) {
      const lessons = await db.select().from(lessonsTable);
      const unlockedNums = new Set(lessons.filter((l) => l.unlocked).map((l) => l.lessonNumber));
      if (!unlockedNums.has(builtIn.lessonNumber)) return null;
    }

    return builtIn;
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

  const arkApiKey = process.env.ARK_API_KEY;
  if (!arkApiKey) {
    res.status(500).json({ message: "AI 服務尚未設定" });
    return;
  }

  const reserved = await reserveCredits(req.session.userId);
  if (!reserved) {
    res.status(402).json({ message: "積分不足，請先充值" });
    return;
  }

  const inputLines = tool.fields.map(
    (f) => `${f.label}：${(parsed.data.inputs as Record<string, string>)[f.name] || "（未填寫）"}`,
  );
  const userMessage = inputLines.join("\n");

  try {
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");

    let fullResponse = "";
    const usageRef: { value: TokenUsage | null } = { value: null };

    const arkResponse = await fetch(ARK_RESPONSES_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${arkApiKey}`,
      },
      body: JSON.stringify({
        model: ARK_TOOLS_MODEL,
        stream: true,
        input: [
          {
            role: "system",
            content: [{ type: "input_text", text: tool.systemPrompt }],
          },
          {
            role: "user",
            content: [{ type: "input_text", text: userMessage }],
          },
        ],
      }),
    });

    if (!arkResponse.ok) {
      const errText = await arkResponse.text();
      console.error("ARK Responses API error:", arkResponse.status, errText);
      await refundReservation(req.session.userId);
      res.status(500).json({ message: "AI 生成失敗，請稍後再試" });
      return;
    }

    const reader = arkResponse.body?.getReader();
    if (!reader) {
      await refundReservation(req.session.userId);
      res.status(500).json({ message: "AI 生成失敗" });
      return;
    }

    function processLine(line: string) {
      if (!line.startsWith("data: ")) return;
      const data = line.slice(6).trim();
      if (data === "[DONE]") return;

      try {
        const parsed2 = JSON.parse(data);
        if (parsed2.type === "response.output_text.delta" && parsed2.delta) {
          fullResponse += parsed2.delta;
          res.write(`data: ${JSON.stringify({ content: parsed2.delta })}\n\n`);
        }
        if (parsed2.type === "response.completed" && parsed2.response?.usage) {
          const u = parsed2.response.usage;
          usageRef.value = {
            promptTokens: u.input_tokens ?? u.prompt_tokens ?? 0,
            completionTokens: u.output_tokens ?? u.completion_tokens ?? 0,
            totalTokens: (u.input_tokens ?? u.prompt_tokens ?? 0) + (u.output_tokens ?? u.completion_tokens ?? 0),
          };
        }
      } catch {
        // skip unparseable lines
      }
    }

    const decoder = new TextDecoder();
    let buffer = "";

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";

      for (const line of lines) {
        processLine(line);
      }
    }

    if (buffer.trim()) {
      processLine(buffer.trim());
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
    const tokenUsage = usageRef.value;
    if (tokenUsage) {
      creditsUsed = calculateCredits(tokenUsage);
    }

    const desc = tokenUsage
      ? `AI 工具「${tool.name}」（${tokenUsage.totalTokens} tokens）`
      : `AI 工具「${tool.name}」（1 次）`;

    await settleCredits(req.session.userId, creditsUsed, desc);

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
    const overrideMap = new Map(overrides.map((o) => [o.toolId, o.enabled]));

    const customTools = await db
      .select()
      .from(customAiToolsTable)
      .where(eq(customAiToolsTable.enabled, true))
      .orderBy(customAiToolsTable.sortOrder);

    const { AI_TOOLS } = await import("../ai-tools-config");

    const builtInFiltered = AI_TOOLS.filter((t) => {
      const enabledOverride = overrideMap.has(t.id) ? overrideMap.get(t.id)! : true;
      if (!enabledOverride) return false;
      if (isAdmin) return true;
      return unlockedLessonNumbers.has(t.lessonNumber);
    });

    const customFiltered = customTools.filter((t) => {
      if (isAdmin) return true;
      if (t.lessonNumber == null) return true;
      return unlockedLessonNumbers.has(t.lessonNumber);
    });

    const allTools = [
      ...builtInFiltered.map((t) => ({
        id: t.id,
        name: t.name,
        description: t.description,
        lessonNumber: t.lessonNumber,
        fields: t.fields,
        isCustom: false,
      })),
      ...customFiltered.map((t) => ({
        id: t.toolId,
        name: t.name,
        description: t.description,
        lessonNumber: t.lessonNumber,
        fields: t.fields,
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
