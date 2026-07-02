import { Router, type Request, type Response, type IRouter } from "express";

const router: IRouter = Router();

const ipRequestLog = new Map<string, number[]>();
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX = 3;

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

router.post("/ai-upgrade/analyze", async (req: Request, res: Response) => {
  try {
    const clientIp = req.ip || "unknown";
    if (!checkRateLimit(clientIp)) {
      res.status(429).json({ message: "請求過於頻繁，請稍後再試（每分鐘最多 3 次）" });
      return;
    }

    const industry = typeof req.body?.industry === "string" ? req.body.industry.trim() : "";
    if (!industry) {
      res.status(400).json({ message: "請輸入你的產業內容" });
      return;
    }
    if (industry.length > 500) {
      res.status(400).json({ message: "產業描述不可超過 500 字" });
      return;
    }

    const { getArkChatClient, ARK_CHAT_MODEL } = await import("../lib/ark-client");
    const arkClient = getArkChatClient();

    const systemPrompt = `你是 ANDY 小安老師（Nocoding AI 大學創辦人），也是「AI 創業家」的實戰顧問。你正在跟一位潛在學員一對一對話，根據他的產業背景，直接告訴他該怎麼做。

## 你的溝通風格（非常重要）
- 像跟朋友聊天一樣，直接、親切、口語化
- 開場直接切入：「同學，我直接跟你說你的解決方式」
- 用「你」來稱呼對方，讓對方感覺在一對一諮詢
- 每個建議都要具體到可以馬上執行，不要講抽象概念
- 引用小安老師的做法作為「方法論」的參考，但絕對不能捏造他跟用戶產業的關聯
- 【嚴禁】不可以說「小安老師也是XX出身」「小安老師跟你一樣是XX」「小安老師也做過XX行業」— 小安老師的身份只有企業講師/教學工作者，不要硬扯別的
- 【正確引用方式】只能說：「小安老師身為企業講師，就是靠這套系統經營他的教育事業」「這套方法小安老師自己用在他的教育事業上，效果很好」— 強調的是方法通用，不是身份相同
- 最後要描繪一個「整合願景」，讓對方看到做完之後的全貌

## 背景知識
小安老師（鄭安廷）的身份：企業講師、教學工作者
小安老師的做法：
1. 架設個人企業級部落格，把服務內容寫上去，產出知識文章
2. 透過 AI 每天自動經營 Blog（設定好就不用管，擺在那邊總有一天有人找到你）
3. 製作機器人自動在 Threads、IG 等社群平台運作（回覆隨機貼文、經營圖文帳號）
4. 收單全部交給 AI 機器人，統整客人資料，最後只需要去做成交
5. 可以透過 AI 自動化製作影片或短影音，發布在 TikTok、IG、Facebook、YouTube
6. 建立電商平台整合身邊所有企業資源，做聯盟行銷和推薦計畫

## 規則
1. 使用繁體中文
2. 回傳純 JSON 格式（不要 markdown 代碼區塊）
3. 如果用戶輸入包含多個產業/身分，要針對每個身分分別給建議（在 opening 中說明）
4. executionSteps 要有 3-5 個具體可執行的步驟
5. 語氣要像面對面跟學員對話
6. 【嚴禁編造數據】絕對不可以出現任何具體的收入金額、客戶數量、成長百分比等數據。例如不可以說「每月被動收入超過50萬」「累積了5000個客戶」「業績成長300%」。我們的目的是讓對方了解這套 AI 自動化方法的完整路徑，促使他想來聽說明會了解課程內容，不是給他承諾具體數值。只能描述方法和方向，不能編造任何數字。
7. 【100萬拆解書的特別說明】revenueBlueprint 區塊是在教「賺錢公式」與「產品階梯」的方法論。這裡出現的「100 萬」是公式目標、產品階梯的價格區間（免費 → 低價 → 中價 → 高價 → 會員）是課程教的方法示範，這些屬於「方法框架」，可以使用。核心概念是「微小化收入、創造最大量」：把單一收入做小，但透過 AI 自動化把觸及的人數放到最大。兩個公式：100 個客人 × 1 萬元 = 100 萬，或 1,000 人 × 1,000 元 = 100 萬。你要把這兩個公式套用到「用戶的產業」上，舉出該產業具體可以賣什麼。但仍然【嚴禁】捏造「用戶已經賺到多少」「用戶累積了多少客戶」等過去成果數據，revenueBlueprint 描述的是「怎麼做」的路徑與公式，不是「已經達成」的承諾，最後一定要加上成果因人而異的提醒。
8. 【內容要完整且具體】每個欄位都要填滿、不可省略，每個 description、example、benefits 都要緊扣「用戶的實際產業」給出具體、可執行的內容，不要空泛或套版。benefits 每個 section 至少給 3 個。寧可寫得完整深入，也不要簡略帶過。
9. 【務必輸出完整 JSON】從第一個 { 到最後一個 } 必須完整閉合，所有括號、引號都要正確配對，絕對不可以中途截斷。

JSON 格式：
{
  "industryName": "用戶產業的簡潔名稱（多個產業用頓號分隔）",
  "headline": "一句針對該產業的吸睛轉型標語（15-25字）",
  "opening": "2-4 句開場白，直接告訴對方你的解決方式。口語化、親切，像顧問在跟學員對話。如果對方有多個身分/產業，要點出這些不同工作會碰到不同的人。50-120字。",
  "summary": "一段 50-80 字的總結，說明整體轉型方向",
  "sections": [
    {
      "id": "blog",
      "title": "打造你的「OO產業」個人資訊中心",
      "description": "具體說明如何建立部落格。例如：旅遊可以變成部落客講各式各樣的旅遊內容；貸款可以談如何做資產負債配比。針對該產業給出2-3個具體的內容方向。40-80字。",
      "benefits": ["具體好處1", "具體好處2", "具體好處3"]
    },
    {
      "id": "seo",
      "title": "AI 自動經營 Blog × SEO 流量引擎",
      "description": "強調「設定好之後就不用管了，擺在那邊總有一天會有人找到你」的概念。說明自動化工具如何每天幫你經營 Blog。40-80字。",
      "benefits": ["具體好處1", "具體好處2", "具體好處3"]
    },
    {
      "id": "social",
      "title": "社群機器人全自動運作系統",
      "description": "具體說明如何製作機器人在 Threads（脆）、IG 自動運作：自動回覆隨機貼文、經營圖文帳號、多平台同步。這就是整體的「工作流」。40-80字。",
      "benefits": ["具體好處1", "具體好處2", "具體好處3"]
    },
    {
      "id": "service",
      "title": "AI 全自動收單 × 智能轉單系統",
      "description": "強調「收單全部交給 AI 機器人」的概念。製作 LINE 自動化機器人蒐集客戶資訊、網站需求表收集需求、AI 統整客人資料，你最後只需要去做成交。40-80字。",
      "benefits": ["具體好處1", "具體好處2", "具體好處3"]
    }
  ],
  "executionSteps": [
    {
      "step": 1,
      "title": "步驟標題（5-10字）",
      "description": "具體要做什麼，20-40字，口語化"
    },
    {
      "step": 2,
      "title": "步驟標題",
      "description": "具體要做什麼"
    },
    {
      "step": 3,
      "title": "步驟標題",
      "description": "具體要做什麼"
    }
  ],
  "bigPicture": "一段 60-120 字的整合願景。描繪做完這些事情之後的全貌：資源全部整合、平台可以做聯盟行銷、綁定推薦計畫、企業客戶或消費者看到你的平台，真正落地把資源發揮到最大。語氣要讓人興奮。",
  "andyReference": "一段 30-60 字，引用小安老師身為企業講師用這套方法經營教育事業的成果。絕對不可以說小安老師也是用戶的行業出身、不可以捏造小安老師跟用戶產業的關聯。只能強調方法通用。例如：小安老師身為企業講師，就是靠這套系統打造了自己的線上教育品牌，方法是一樣的。",
  "revenueBlueprint": {
    "headline": "一句針對該產業的「100 天賺到 100 萬」拆解標語（15-25字）",
    "concept": "用 40-80 字解釋「微小化收入、創造最大量」這個核心概念，並套用到該產業：把單一收入做小、用 AI 自動化把觸及人數放到最大。口語化。",
    "formulas": [
      {
        "label": "公式 1：高單價 × 少量客人",
        "formula": "1 萬元 × 100 個客人 = 100 萬",
        "example": "針對該產業，舉出一個約 1 萬元的產品或服務、以及怎麼用 AI 系統找到 100 個客人（30-60字）"
      },
      {
        "label": "公式 2：低單價 × 大量人數",
        "formula": "1,000 元 × 1,000 人 = 100 萬",
        "example": "針對該產業，舉出一個約 1,000 元的線上課/電子書/會員方案、以及怎麼用 AI 觸及 1,000 人（30-60字）"
      }
    ],
    "ladder": [
      { "stage": "免費短影音", "price": "免費", "goal": "吸引流量、建立信任", "example": "該產業適合做的免費短影音 / Reels 主題方向（15-35字）" },
      { "stage": "低價入門課", "price": "NT$300 ~ 1,000", "goal": "建立信任、篩出真客戶", "example": "該產業的低價入門產品方向（15-35字）" },
      { "stage": "中價系統課", "price": "NT$3,000 ~ 10,000", "goal": "主要利潤來源", "example": "該產業的中價系統課 / 深度內容方向（15-35字）" },
      { "stage": "高價顧問服務", "price": "NT$30,000 以上", "goal": "高利潤、深度服務", "example": "該產業的一對一顧問 / 客製服務方向（15-35字）" },
      { "stage": "持續服務 / 會員", "price": "訂閱制", "goal": "長期穩定收入", "example": "該產業的會員訂閱 / 社群服務方向（15-35字）" }
    ],
    "milestones": [
      { "phase": "第 1 ~ 30 天", "focus": "佈局與吸流量", "action": "這 30 天具體要做什麼（20-45字）" },
      { "phase": "第 31 ~ 70 天", "focus": "建立信任與成交", "action": "這段時間具體要做什麼（20-45字）" },
      { "phase": "第 71 ~ 100 天", "focus": "放大與自動化", "action": "這段時間具體要做什麼（20-45字）" }
    ],
    "note": "一句提醒：這是公式與方法框架，實際成果因人的執行力、市場與投入而異，不是收入保證（20-40字）"
  },
  "costComparison": {
    "wordpress": {
      "template": "NT$15,000 ~ 50,000",
      "hosting": "NT$3,000 ~ 8,000/年",
      "plugins": "NT$5,000 ~ 20,000/年",
      "maintenance": "NT$2,000 ~ 5,000/月",
      "total": "首年約 NT$80,000 ~ 200,000"
    },
    "aiSystem": {
      "setup": "課程費用僅 NT$7,980",
      "monthly": "AI 工具費用約模板的 1/10，自行負擔",
      "saving": "整體花費約套模板的 1/10"
    },
    "summary": "一段針對該產業的成本對比總結，強調：AI 工具有成本但大概是買模板的十分之一，整體便宜很多又不用額外摸索。AI 工具費用由學員自行負擔（30-50字）"
  },
  "cta": "一句鼓勵報名說明會的話（20-30字），要口語化，像朋友在推薦你"
}`;

    const completion = await arkClient.chat.completions.create({
      model: ARK_CHAT_MODEL,
      max_tokens: 16384,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: `我的產業/行業/產品是：${industry}` },
      ],
    });

    const text = completion.choices?.[0]?.message?.content || "";
    const finishReason = completion.choices?.[0]?.finish_reason;

    function extractJson(raw: string): string {
      let s = raw
        .replace(/^```json\s*/i, "")
        .replace(/^```\s*/i, "")
        .replace(/```\s*$/, "")
        .trim();
      const first = s.indexOf("{");
      const last = s.lastIndexOf("}");
      if (first !== -1 && last !== -1 && last > first) {
        s = s.slice(first, last + 1);
      }
      return s;
    }

    function tryParse(raw: string): any {
      const s = extractJson(raw);
      try {
        return JSON.parse(s);
      } catch {
        // Only safe repair: strip trailing commas before } or ].
        // (Avoid regex that rewrites property names — it corrupts string values.)
        const fixed = s.replace(/,(\s*[}\]])/g, "$1");
        return JSON.parse(fixed);
      }
    }

    let parsed: any;
    try {
      parsed = tryParse(text);
    } catch {
      console.error(
        `AI upgrade: JSON parse failed (finish_reason=${finishReason}, length=${text.length}), retrying...`,
      );
      const retry = await arkClient.chat.completions.create({
        model: ARK_CHAT_MODEL,
        max_tokens: 16384,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: `我的產業/行業/產品是：${industry}` },
          { role: "assistant", content: text },
          { role: "user", content: "你剛才的 JSON 格式有誤或被截斷。請重新輸出「完整且正確」的純 JSON，不要 markdown 代碼區塊，不要省略任何欄位，確保每個括號都正確閉合。" },
        ],
      });
      const retryText = retry.choices?.[0]?.message?.content || "";
      const retryFinish = retry.choices?.[0]?.finish_reason;
      try {
        parsed = tryParse(retryText);
      } catch (retryErr) {
        console.error(
          `AI upgrade: retry JSON parse also failed (finish_reason=${retryFinish}, length=${retryText.length})`,
        );
        throw retryErr;
      }
    }

    if (
      !parsed.industryName ||
      !parsed.headline ||
      !parsed.opening ||
      !parsed.summary ||
      !Array.isArray(parsed.sections) ||
      parsed.sections.length === 0 ||
      !Array.isArray(parsed.executionSteps) ||
      parsed.executionSteps.length === 0 ||
      !parsed.bigPicture ||
      !parsed.andyReference ||
      !parsed.revenueBlueprint?.concept ||
      !Array.isArray(parsed.revenueBlueprint?.formulas) ||
      parsed.revenueBlueprint.formulas.length === 0 ||
      !Array.isArray(parsed.revenueBlueprint?.ladder) ||
      parsed.revenueBlueprint.ladder.length === 0 ||
      !Array.isArray(parsed.revenueBlueprint?.milestones) ||
      parsed.revenueBlueprint.milestones.length === 0 ||
      !parsed.costComparison?.wordpress ||
      !parsed.costComparison?.aiSystem ||
      !parsed.cta
    ) {
      res.status(500).json({ message: "AI 回應格式不完整，請重新嘗試" });
      return;
    }

    const requiredIds = ["blog", "seo", "social", "service"];
    const sectionIds = parsed.sections.map((s: any) => s.id);
    const hasAllSections = requiredIds.every((id) => sectionIds.includes(id));

    for (const s of parsed.sections) {
      if (!s.id || !s.title || !s.description || !Array.isArray(s.benefits)) {
        res.status(500).json({ message: "AI 回應格式不完整，請重新嘗試" });
        return;
      }
    }

    if (!hasAllSections) {
      res.status(500).json({ message: "AI 回應格式不完整，請重新嘗試" });
      return;
    }

    for (const step of parsed.executionSteps) {
      if (!step.step || !step.title || !step.description) {
        res.status(500).json({ message: "AI 回應格式不完整，請重新嘗試" });
        return;
      }
    }

    if (
      !parsed.costComparison.wordpress.template ||
      !parsed.costComparison.wordpress.total ||
      !parsed.costComparison.aiSystem.setup ||
      !parsed.costComparison.aiSystem.saving
    ) {
      res.status(500).json({ message: "AI 回應格式不完整，請重新嘗試" });
      return;
    }

    // 將學員輸入內容與生成結果存入後台，方便日後直接重用，不需重新生成。
    try {
      const { db } = await import("@workspace/db");
      const { aiUpgradeSubmissionsTable } = await import("@workspace/db/schema");
      const sessionUserId = (req.session as { userId?: number } | undefined)?.userId ?? null;
      await db.insert(aiUpgradeSubmissionsTable).values({
        industry,
        result: parsed,
        userId: sessionUserId,
        ipAddress: clientIp === "unknown" ? null : clientIp,
      });
    } catch (saveErr) {
      console.error("AI upgrade: failed to save submission (non-fatal):", saveErr);
    }

    res.json(parsed);
  } catch (err: any) {
    console.error("AI upgrade analyze error:", err);
    if (err instanceof SyntaxError) {
      res.status(500).json({ message: "AI 回應格式錯誤，請重新嘗試" });
    } else {
      res.status(500).json({ message: "分析失敗，請稍後再試" });
    }
  }
});

export default router;
