import { Router, type IRouter } from "express";
import { openai } from "@workspace/integrations-openai-ai-server";
import { db } from "@workspace/db";
import { aiToolResultsTable } from "@workspace/db/schema";
import { eq, and, desc } from "drizzle-orm";
import { GenerateAiToolBody } from "@workspace/api-zod";
import { getToolById } from "../ai-tools-config";

const router: IRouter = Router();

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

  const tool = getToolById(parsed.data.toolId);
  if (!tool) {
    res.status(400).json({ message: "找不到此工具" });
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

    const stream = await openai.chat.completions.create({
      model: "gpt-4o",
      max_completion_tokens: 8192,
      messages: [
        { role: "system", content: tool.systemPrompt },
        { role: "user", content: userMessage },
      ],
      stream: true,
    });

    for await (const chunk of stream) {
      const content = chunk.choices[0]?.delta?.content;
      if (content) {
        fullResponse += content;
        res.write(`data: ${JSON.stringify({ content })}\n\n`);
      }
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

    res.write(`data: ${JSON.stringify({ done: true, resultId: saved.id })}\n\n`);
    res.end();
  } catch (err) {
    console.error("AI tool generate error:", err);
    if (!res.headersSent) {
      res.status(500).json({ message: "AI 生成失敗，請稍後再試" });
    } else {
      res.write(`data: ${JSON.stringify({ error: "AI 生成失敗，請稍後再試" })}\n\n`);
      res.end();
    }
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
