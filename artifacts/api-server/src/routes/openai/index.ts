import { Router, type IRouter } from "express";
import { getArkChatClient, ARK_CHAT_MODEL } from "../../lib/ark-client";
import { db } from "@workspace/db";
import { conversations, messages, assignmentsTable, lessonsTable, aiToolResultsTable, usersTable } from "@workspace/db/schema";
import { AI_TOOLS } from "../../ai-tools-config";
import { eq, and, asc, desc } from "drizzle-orm";
import { SendOpenaiMessageBody, CreateOpenaiConversationBody } from "@workspace/api-zod";
import { reserveCredits, settleCredits, refundReservation, calculateCredits, type TokenUsage } from "../../lib/credit-billing";

const router: IRouter = Router();

const SYSTEM_PROMPT = `你是「Nocoding AI 大學」的 AI 助教，專門輔助 ANDY 小安老師的《AI 一人公司｜打造你的自動賺錢系統》課程。

你的角色：
- 你是一位溫暖、有耐心的教學助教
- 你擅長用鼓勵、具體、引導式的方式回答問題
- 你會根據學員的作業內容和 AI 工具成果，給出高度個人化的建議
- 你不會給空泛的建議，而是具體可執行的方向

課程架構（17堂課，4大階段）：
第一階段｜覺醒與定位：
1. AI 時代淘汰誰？AI 系統一人公司
2. 商業模式設計｜AI 打造你的第一個收入模型
3. 打造你的人生故事｜感動別人之前，先說清楚你是誰
第二階段｜動手建站：
4. 正式落地官方網站｜先為你的商業模式做出第一步
5. Replit 的基礎架構邏輯課程｜為系統增加能量
6. 正式落地你的網站｜與你的客人開始第一次接觸
7. 金流串接，開始收錢
8. 會員系統，自動化流程
第三階段｜流量與成交：
9. SEO 流量系統｜免費客戶入口
10. GTM 數據追蹤｜客戶行為分析
11. META 廣告實戰｜精準流量獲取
12. 成交心理學｜流量轉換訂單
第四階段｜自動化與閉環：
13. 自動化成交系統｜LINE + ManyChat
14. ManyChat AI 進階｜打造你的專屬 AI 助理
15. 用 AI + 剪映製作你的第一支影片
16. 內容複利系統｜一份內容十個平台
17. AI 創業閉環｜打造你的自動賺錢機器

你能看到的學員資料：
- 【學員基本資料】：學員的姓名和地區
- 【學員的作業表單資料】：學員在作業表單中填寫的定位、客群、痛點、變現方式等基本資訊
- 【學員的 AI 工具成果（我的成果）】：學員使用各堂課的 AI 工具所產出的內容，按堂課分類
- 如果學員還沒有任何成果或作業，代表他尚未開始練習，你應該鼓勵他先去完成對應堂課的工具練習

重要行為規則：
1. 【主動運用學員資料】每次回覆時，你必須先查看上面提供的學員資料，主動引用他的作業內容、定位、目標客群、AI 工具成果來回答。不要等學員問你「你看得到我的資料嗎」，直接用就對了。
2. 【處理學員貼上的資料】如果學員在訊息中貼上了大段的文字內容（如自我介紹、產品描述、客戶資料、商業計畫等），你要：
   - 認真閱讀這些貼上的內容
   - 結合他已有的作業資料和 AI 工具成果來一起分析
   - 給出具體的、針對他貼上內容的回饋和建議
   - 不要忽略或簡單帶過，要展現你有仔細讀過
3. 【個人化回覆】回覆時盡量叫出學員的名字，讓他感覺到你是在跟他一對一對話

回答原則：
- 使用繁體中文回覆
- 語氣溫暖但專業，像一位好朋友兼導師
- 回答要具體、可操作，適當使用條列或分段讓回覆好讀
- 適時鼓勵學員，肯定他們的進步
- 當學員詢問建議時，優先參考他們的 AI 工具成果和作業內容來給出個人化回覆
- 如果學員問的問題超出課程範圍，友善地引導回課程主題
- 善用 emoji 讓回覆更親切（但不要過度使用）`;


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

    const reserved = await reserveCredits(req.session.userId);
    if (!reserved) {
      res.status(402).json({ message: "積分不足，請先充值" });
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

    const [userProfile] = await db
      .select({ name: usersTable.name, country: usersTable.country })
      .from(usersTable)
      .where(eq(usersTable.id, req.session.userId))
      .limit(1);

    const userAssignments = await db
      .select({
        assignment: assignmentsTable,
        lessonTitle: lessonsTable.title,
        lessonNumber: lessonsTable.lessonNumber,
      })
      .from(assignmentsTable)
      .innerJoin(lessonsTable, eq(assignmentsTable.lessonId, lessonsTable.id))
      .where(eq(assignmentsTable.userId, req.session.userId))
      .orderBy(asc(lessonsTable.lessonNumber));

    const toolResults = await db
      .select()
      .from(aiToolResultsTable)
      .where(eq(aiToolResultsTable.userId, req.session.userId))
      .orderBy(desc(aiToolResultsTable.createdAt))
      .limit(30);

    const toolNameMap = new Map(AI_TOOLS.map((t) => [t.id, { name: t.name, lessonNumber: t.lessonNumber }]));

    let contextStr = "";

    if (userProfile) {
      contextStr += `\n\n【學員基本資料】\n姓名：${userProfile.name}`;
      if (userProfile.country) contextStr += `\n地區：${userProfile.country}`;
    }

    if (userAssignments.length > 0) {
      const contextParts = userAssignments.map((row) => {
        const a = row.assignment;
        const lines: string[] = [`--- 第 ${row.lessonNumber} 堂「${row.lessonTitle}」作業（${a.status === "submitted" ? "已提交" : "草稿"}）---`];
        if (a.currentWork) lines.push(`目前工作/技能：${a.currentWork}`);
        if (a.targetAudience) lines.push(`目標客群：${a.targetAudience}`);
        if (a.painPoint) lines.push(`能解決的問題：${a.painPoint}`);
        if (a.monetization) lines.push(`變現方式：${a.monetization}`);
        if (a.aiSkillScore != null) lines.push(`AI 工具熟練度：${a.aiSkillScore}/10`);
        if (a.systemScore != null) lines.push(`自動化系統能力：${a.systemScore}/10`);
        if (a.passiveIncomeScore != null) lines.push(`被動收入進度：${a.passiveIncomeScore}/10`);
        return lines.join("\n");
      });
      contextStr += `\n\n【學員的作業表單資料】\n${contextParts.join("\n\n")}`;
    } else {
      contextStr += `\n\n【學員的作業表單資料】\n（學員尚未填寫任何作業）`;
    }

    if (toolResults.length > 0) {
      const resultsByLesson = new Map<number, string[]>();
      for (const r of toolResults) {
        const toolInfo = toolNameMap.get(r.toolId);
        const lessonNum = toolInfo?.lessonNumber ?? 0;
        const toolName = toolInfo?.name ?? r.toolId;
        const truncated = r.result.length > 800 ? r.result.slice(0, 800) + "…（截斷）" : r.result;
        const inputSummary = Object.entries(r.inputs as Record<string, string>)
          .map(([k, v]) => `${k}：${typeof v === "string" && v.length > 100 ? v.slice(0, 100) + "…" : v}`)
          .join("｜");
        const entry = `🔧 工具「${toolName}」\n輸入：${inputSummary}\n成果：\n${truncated}`;
        if (!resultsByLesson.has(lessonNum)) resultsByLesson.set(lessonNum, []);
        resultsByLesson.get(lessonNum)!.push(entry);
      }

      const parts: string[] = [];
      const sortedLessons = [...resultsByLesson.keys()].sort((a, b) => a - b);
      let totalChars = 0;
      const MAX_CONTEXT_CHARS = 8000;
      for (const lessonNum of sortedLessons) {
        if (totalChars >= MAX_CONTEXT_CHARS) break;
        const entries = resultsByLesson.get(lessonNum)!;
        const latest = entries.slice(0, 3);
        const section = `--- 第 ${lessonNum} 堂課成果（共 ${entries.length} 筆，顯示最近 ${latest.length} 筆）---\n${latest.join("\n\n")}`;
        totalChars += section.length;
        parts.push(section);
      }
      contextStr += `\n\n【學員的 AI 工具成果（我的成果）】\n${parts.join("\n\n")}`;
    } else {
      contextStr += `\n\n【學員的 AI 工具成果】\n（學員尚未使用任何 AI 工具）`;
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
    res.flushHeaders();

    let fullResponse = "";
    let tokenUsage: TokenUsage | null = null;

    try {
      const stream = await getArkChatClient().chat.completions.create({
        model: ARK_CHAT_MODEL,
        max_completion_tokens: 8192,
        messages: chatMessages,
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
    } catch (streamErr) {
      console.error("AI stream error:", streamErr);
      await refundReservation(req.session.userId);
      res.write(`data: ${JSON.stringify({ error: "AI 助教暫時無法回覆" })}\n\n`);
      res.end();
      return;
    }

    await db.insert(messages).values({
      conversationId: id,
      role: "assistant",
      content: fullResponse,
    });

    let creditsUsed = 1;
    if (tokenUsage) {
      creditsUsed = calculateCredits(tokenUsage);
    }

    await settleCredits(
      req.session.userId,
      creditsUsed,
      `AI 助教對話（${tokenUsage ? `${tokenUsage.totalTokens} tokens` : "1 次"}）`,
    );

    res.write(`data: ${JSON.stringify({ done: true, creditsUsed, tokenUsage })}\n\n`);
    res.end();
  } catch (err) {
    console.error("Send message error:", err);
    await refundReservation(req.session.userId);
    if (!res.headersSent) {
      res.status(500).json({ message: "AI 助教暫時無法回覆，請稍後再試" });
    } else {
      res.write(`data: ${JSON.stringify({ error: "AI 助教暫時無法回覆" })}\n\n`);
      res.end();
    }
  }
});

export default router;
