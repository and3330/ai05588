import { Router, type IRouter } from "express";
import { openai } from "@workspace/integrations-openai-ai-server";
import { db } from "@workspace/db";
import { conversations, messages, assignmentsTable, lessonsTable } from "@workspace/db/schema";
import { eq, and, asc, desc } from "drizzle-orm";
import { SendOpenaiMessageBody, CreateOpenaiConversationBody } from "@workspace/api-zod";

const router: IRouter = Router();

const SYSTEM_PROMPT = `你是「Nocoding AI 大學」的 AI 助教，專門輔助 ANDY 小安老師的《AI 一人公司｜打造你的自動賺錢系統》課程。

你的角色：
- 你是一位溫暖、有耐心的教學助教
- 你擅長用鼓勵、具體、引導式的方式回答問題
- 你會根據學員的作業內容，給出個人化的建議
- 你不會給空泛的建議，而是具體可執行的方向

課程架構（12堂課）：
1. AI 時代正在淘汰誰？你現在在哪個位置
2. 一人公司的 4 種商業模式
3. 你的利基市場在哪裡？
4. 用 AI 打造你的個人品牌
5. 打造你的第一個數位產品
6. AI 自動化銷售漏斗
7. AI 客服與社群經營
8. 被動收入系統設計
9. AI 內容行銷引擎
10. 自動化工作流設計
11. 數據驅動的成長策略
12. 你的 AI 一人公司啟動計畫

回答原則：
- 使用繁體中文回覆
- 語氣溫暖但專業，像一位好朋友兼導師
- 回答要具體、可操作，不要太長（控制在 300 字以內）
- 適時鼓勵學員，肯定他們的進步
- 如果學員問的問題超出課程範圍，友善地引導回課程主題
- 善用 emoji 讓回覆更親切（但不要過度使用）`;

function buildUserContext(assignment: {
  currentWork: string | null;
  targetAudience: string | null;
  painPoint: string | null;
  monetization: string | null;
  aiSkillScore: number | null;
  systemScore: number | null;
  passiveIncomeScore: number | null;
}) {
  const parts: string[] = [];
  if (assignment.currentWork) parts.push(`目前工作/技能：${assignment.currentWork}`);
  if (assignment.targetAudience) parts.push(`目標客群：${assignment.targetAudience}`);
  if (assignment.painPoint) parts.push(`能解決的問題：${assignment.painPoint}`);
  if (assignment.monetization) parts.push(`變現方式：${assignment.monetization}`);
  if (assignment.aiSkillScore != null) parts.push(`AI 工具熟練度：${assignment.aiSkillScore}/10`);
  if (assignment.systemScore != null) parts.push(`自動化系統能力：${assignment.systemScore}/10`);
  if (assignment.passiveIncomeScore != null) parts.push(`被動收入進度：${assignment.passiveIncomeScore}/10`);

  if (parts.length === 0) return "";
  return `\n\n【學員的作業資料】\n${parts.join("\n")}`;
}

router.get("/openai/conversations", async (req, res) => {
  if (!req.session.userId) {
    res.status(401).json({ message: "未登入" });
    return;
  }
  try {
    const rows = await db
      .select()
      .from(conversations)
      .where(eq(conversations.userId, req.session.userId))
      .orderBy(desc(conversations.createdAt));
    res.json(rows.map((r) => ({ id: r.id, title: r.title, createdAt: r.createdAt.toISOString() })));
  } catch (err) {
    console.error("List conversations error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.post("/openai/conversations", async (req, res) => {
  if (!req.session.userId) {
    res.status(401).json({ message: "未登入" });
    return;
  }
  const parsed = CreateOpenaiConversationBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: "請提供對話標題" });
    return;
  }
  try {
    const [conv] = await db
      .insert(conversations)
      .values({ userId: req.session.userId, title: parsed.data.title })
      .returning();
    res.status(201).json({ id: conv.id, title: conv.title, createdAt: conv.createdAt.toISOString() });
  } catch (err) {
    console.error("Create conversation error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.get("/openai/conversations/:id", async (req, res) => {
  if (!req.session.userId) {
    res.status(401).json({ message: "未登入" });
    return;
  }
  const id = Number(req.params.id);
  if (Number.isNaN(id)) {
    res.status(400).json({ message: "無效的對話 ID" });
    return;
  }
  try {
    const [conv] = await db
      .select()
      .from(conversations)
      .where(and(eq(conversations.id, id), eq(conversations.userId, req.session.userId)))
      .limit(1);
    if (!conv) {
      res.status(404).json({ message: "找不到此對話" });
      return;
    }
    const msgs = await db
      .select()
      .from(messages)
      .where(eq(messages.conversationId, id))
      .orderBy(asc(messages.createdAt));
    res.json({
      id: conv.id,
      title: conv.title,
      createdAt: conv.createdAt.toISOString(),
      messages: msgs.map((m) => ({
        id: m.id,
        conversationId: m.conversationId,
        role: m.role,
        content: m.content,
        createdAt: m.createdAt.toISOString(),
      })),
    });
  } catch (err) {
    console.error("Get conversation error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.delete("/openai/conversations/:id", async (req, res) => {
  if (!req.session.userId) {
    res.status(401).json({ message: "未登入" });
    return;
  }
  const id = Number(req.params.id);
  if (Number.isNaN(id)) {
    res.status(400).json({ message: "無效的對話 ID" });
    return;
  }
  try {
    const [conv] = await db
      .select()
      .from(conversations)
      .where(and(eq(conversations.id, id), eq(conversations.userId, req.session.userId)))
      .limit(1);
    if (!conv) {
      res.status(404).json({ message: "找不到此對話" });
      return;
    }
    await db.delete(conversations).where(eq(conversations.id, id));
    res.status(204).end();
  } catch (err) {
    console.error("Delete conversation error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.get("/openai/conversations/:id/messages", async (req, res) => {
  if (!req.session.userId) {
    res.status(401).json({ message: "未登入" });
    return;
  }
  const id = Number(req.params.id);
  if (Number.isNaN(id)) {
    res.status(400).json({ message: "無效的對話 ID" });
    return;
  }
  try {
    const [conv] = await db
      .select()
      .from(conversations)
      .where(and(eq(conversations.id, id), eq(conversations.userId, req.session.userId)))
      .limit(1);
    if (!conv) {
      res.status(404).json({ message: "找不到此對話" });
      return;
    }
    const msgs = await db
      .select()
      .from(messages)
      .where(eq(messages.conversationId, id))
      .orderBy(asc(messages.createdAt));
    res.json(
      msgs.map((m) => ({
        id: m.id,
        conversationId: m.conversationId,
        role: m.role,
        content: m.content,
        createdAt: m.createdAt.toISOString(),
      })),
    );
  } catch (err) {
    console.error("List messages error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.post("/openai/conversations/:id/messages", async (req, res) => {
  if (!req.session.userId) {
    res.status(401).json({ message: "未登入" });
    return;
  }
  const id = Number(req.params.id);
  if (Number.isNaN(id)) {
    res.status(400).json({ message: "無效的對話 ID" });
    return;
  }

  const parsed = SendOpenaiMessageBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: "請輸入訊息" });
    return;
  }

  try {
    const [conv] = await db
      .select()
      .from(conversations)
      .where(and(eq(conversations.id, id), eq(conversations.userId, req.session.userId)))
      .limit(1);
    if (!conv) {
      res.status(404).json({ message: "找不到此對話" });
      return;
    }

    await db.insert(messages).values({
      conversationId: id,
      role: "user",
      content: parsed.data.content,
    });

    const priorMessages = await db
      .select()
      .from(messages)
      .where(eq(messages.conversationId, id))
      .orderBy(asc(messages.createdAt));

    const userAssignments = await db
      .select({ assignment: assignmentsTable })
      .from(assignmentsTable)
      .where(eq(assignmentsTable.userId, req.session.userId))
      .orderBy(asc(assignmentsTable.lessonId));

    let contextStr = "";
    if (userAssignments.length > 0) {
      contextStr = buildUserContext(userAssignments[0].assignment);
    }

    const chatMessages: Array<{ role: "system" | "user" | "assistant"; content: string }> = [
      { role: "system", content: SYSTEM_PROMPT + contextStr },
      ...priorMessages.map((m) => ({
        role: m.role as "user" | "assistant",
        content: m.content,
      })),
    ];

    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");

    let fullResponse = "";

    const stream = await openai.chat.completions.create({
      model: "gpt-4o",
      max_completion_tokens: 8192,
      messages: chatMessages,
      stream: true,
    });

    for await (const chunk of stream) {
      const content = chunk.choices[0]?.delta?.content;
      if (content) {
        fullResponse += content;
        res.write(`data: ${JSON.stringify({ content })}\n\n`);
      }
    }

    await db.insert(messages).values({
      conversationId: id,
      role: "assistant",
      content: fullResponse,
    });

    res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
    res.end();
  } catch (err) {
    console.error("Send message error:", err);
    if (!res.headersSent) {
      res.status(500).json({ message: "AI 助教暫時無法回覆，請稍後再試" });
    } else {
      res.write(`data: ${JSON.stringify({ error: "AI 助教暫時無法回覆" })}\n\n`);
      res.end();
    }
  }
});

export default router;
