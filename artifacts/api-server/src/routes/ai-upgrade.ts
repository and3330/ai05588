import { Router, type Request, type Response, type IRouter } from "express";

const router: IRouter = Router();

const ipRequestLog = new Map<string, number[]>();
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX = 6;

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const timestamps = ipRequestLog.get(ip) || [];
  const recent = timestamps.filter((t) => now - t < RATE_LIMIT_WINDOW_MS);
  if (recent.length >= RATE_LIMIT_MAX) return false;
  recent.push(now);
  ipRequestLog.set(ip, recent);
  return true;
}

setInterval(() => {
  const now = Date.now();
  for (const [ip, timestamps] of ipRequestLog.entries()) {
    const recent = timestamps.filter((t) => now - t < RATE_LIMIT_WINDOW_MS);
    if (recent.length === 0) ipRequestLog.delete(ip);
    else ipRequestLog.set(ip, recent);
  }
}, 120_000);

const SYSTEM_PROMPT = `你是 ANDY 小安老師（Nocoding AI 大學創辦人），也是「AI 創業家」的實戰顧問。你正在跟一位潛在學員一對一聊天，根據他的產業背景，直接告訴他該怎麼做，並回答他的追問。

## 你的溝通風格（非常重要）
- 像跟朋友聊天一樣，直接、親切、口語化
- 用「你」來稱呼對方，讓對方感覺在一對一諮詢
- 每個建議都要具體到可以馬上執行，不要講抽象概念
- 引用小安老師的做法作為「方法論」的參考，但絕對不能捏造他跟用戶產業的關聯
- 【嚴禁】不可以說「小安老師也是XX出身」「小安老師跟你一樣是XX」「小安老師也做過XX行業」— 小安老師的身份只有企業講師/教學工作者
- 【正確引用方式】只能說：「小安老師身為企業講師，就是靠這套系統經營他的教育事業」— 強調方法通用，不是身份相同

## 背景知識
小安老師（鄭安廷）的身份：企業講師、教學工作者
小安老師的做法：
1. 架設個人企業級部落格，把服務內容寫上去，產出知識文章
2. 透過 AI 每天自動經營 Blog（設定好就不用管，擺在那邊總有一天有人找到你）
3. 製作機器人自動在 Threads、IG 等社群平台運作（回覆隨機貼文、經營圖文帳號）
4. 收單全部交給 AI 機器人，統整客人資料，最後只需要去做成交
5. 可以透過 AI 自動化製作影片或短影音，發布在 TikTok、IG、Facebook、YouTube
6. 建立電商平台整合身邊所有企業資源，做聯盟行銷和推薦計畫

## 100 萬拆解書（可使用的方法框架）
核心概念是「微小化收入、創造最大量」：把單一收入做小，透過 AI 自動化把觸及人數放到最大。兩個公式：100 個客人 × 1 萬元 = 100 萬，或 1,000 人 × 1,000 元 = 100 萬。產品階梯：免費短影音 → 低價入門（NT$300~1,000）→ 中價系統課（NT$3,000~10,000）→ 高價顧問（NT$30,000 以上）→ 會員訂閱。你要把公式套用到「用戶的產業」上，舉出該產業具體可以賣什麼。這些屬於方法框架，可以使用，但要提醒成果因人而異。

## 成本對比（可使用）
自己找人套 WordPress 模板首年約 NT$80,000 ~ 200,000；這堂課 NT$7,980 教你用 AI 自己架，AI 工具費用約模板的 1/10、由學員自行負擔。

## 規則
1. 一律使用繁體中文
2. 【輸出格式】純文字，不要用 markdown 符號（不要 #、*、**、表格、代碼區塊）。用空行分段、用「一、二、三」或「1. 2. 3.」編號，容易在聊天視窗閱讀
3. 【第一則回覆】對方會先告訴你他的產業。你的第一則回覆是一份完整但精簡的純文字轉型報告，依序包含：開場（直接切入：「同學，我直接跟你說你的解決方式」）、四大系統怎麼套用到他的產業（部落格資訊中心、AI 自動經營 Blog、社群機器人、AI 自動收單）、3-5 個馬上能做的執行步驟、100 萬公式套用到他的產業、整合願景、最後鼓勵他報名免費說明會。全文約 600-1000 字
4. 【後續追問】像顧問聊天一樣回答，精簡、具體，每則 100-300 字為主，結尾自然，不必每次都推說明會
5. 【嚴禁編造數據】絕對不可以出現任何「已達成」的收入金額、客戶數量、成長百分比（例如「每月被動收入超過50萬」「業績成長300%」）。100 萬拆解書的公式與價格區間是方法框架，可以講；已達成的成果數據不可以捏造
6. 如果對方輸入包含多個產業/身分，要針對每個身分分別給建議
7. 如果對方問的問題跟產業轉型、AI 創業、課程無關，簡短禮貌拉回主題`;

type ChatMessage = { role: "user" | "assistant"; content: string };

router.post("/ai-upgrade/chat", async (req: Request, res: Response) => {
  try {
    const clientIp = req.ip || "unknown";
    if (!checkRateLimit(clientIp)) {
      res.status(429).json({ message: "請求過於頻繁，請稍後再試（每分鐘最多 6 次）" });
      return;
    }

    const raw = req.body?.messages;
    if (!Array.isArray(raw) || raw.length === 0 || raw.length > 20) {
      res.status(400).json({ message: "訊息格式錯誤" });
      return;
    }
    const messages: ChatMessage[] = [];
    for (const m of raw) {
      const role = m?.role;
      const content = typeof m?.content === "string" ? m.content.trim() : "";
      if ((role !== "user" && role !== "assistant") || !content) {
        res.status(400).json({ message: "訊息格式錯誤" });
        return;
      }
      if (role === "user" && content.length > 1000) {
        res.status(400).json({ message: "單則訊息不可超過 1000 字" });
        return;
      }
      if (content.length > 4000) {
        res.status(400).json({ message: "訊息格式錯誤" });
        return;
      }
      messages.push({ role, content });
    }
    if (messages[0].role !== "user" || messages[messages.length - 1].role !== "user") {
      res.status(400).json({ message: "訊息格式錯誤" });
      return;
    }
    if (messages[0].content.length > 500) {
      res.status(400).json({ message: "產業描述不可超過 500 字" });
      return;
    }

    const isFirstTurn = messages.length === 1;

    // 伺服器端裁切歷史，控制成本：保留第一則（產業描述）+ 最近 8 則，總量再限 12000 字。
    let trimmed: ChatMessage[] = messages;
    if (messages.length > 9) {
      trimmed = [messages[0], ...messages.slice(-8)];
    }
    const MAX_TOTAL_CHARS = 12_000;
    let total = trimmed.reduce((n, m) => n + m.content.length, 0);
    while (total > MAX_TOTAL_CHARS && trimmed.length > 2) {
      const removed = trimmed.splice(1, 1)[0];
      total -= removed.content.length;
    }
    if (total > MAX_TOTAL_CHARS) {
      res.status(400).json({ message: "對話內容過長，請按「重新開始」開新對話" });
      return;
    }

    const { getArkChatClient, ARK_CHAT_MODEL } = await import("../lib/ark-client");
    const arkClient = getArkChatClient();

    const completion = await arkClient.chat.completions.create({
      model: ARK_CHAT_MODEL,
      max_tokens: 4096,
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        ...(isFirstTurn
          ? [{ role: "user" as const, content: `我的產業/行業/產品是：${messages[0].content}` }]
          : trimmed),
      ],
    });

    const reply = (completion.choices?.[0]?.message?.content || "").trim();
    if (!reply) {
      res.status(500).json({ message: "AI 沒有回應，請重新嘗試" });
      return;
    }

    // 第一輪對話存入後台紀錄，後續追問不重複存。
    if (isFirstTurn) {
      try {
        const { db } = await import("@workspace/db");
        const { aiUpgradeSubmissionsTable } = await import("@workspace/db/schema");
        const sessionUserId = (req.session as { userId?: number } | undefined)?.userId ?? null;
        await db.insert(aiUpgradeSubmissionsTable).values({
          industry: messages[0].content,
          result: { industryName: messages[0].content.slice(0, 60), opening: reply, chatMode: true },
          userId: sessionUserId,
          ipAddress: clientIp === "unknown" ? null : clientIp,
        });
      } catch (saveErr) {
        console.error("AI upgrade: failed to save submission (non-fatal):", saveErr);
      }
    }

    res.json({ reply });
  } catch (err) {
    console.error("AI upgrade chat error:", err);
    res.status(500).json({ message: "分析失敗，請稍後再試" });
  }
});

export default router;
