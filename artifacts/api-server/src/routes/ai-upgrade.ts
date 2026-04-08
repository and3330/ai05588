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

    const systemPrompt = `你是 ANDY 小安老師（Nocoding AI 大學創辦人），也是「AI 一人公司」的實戰顧問。你正在跟一位潛在學員一對一對話，根據他的產業背景，直接告訴他該怎麼做。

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
      max_tokens: 4096,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: `我的產業/行業/產品是：${industry}` },
      ],
    });

    const text = completion.choices?.[0]?.message?.content || "";
    const cleanJson = text.replace(/^```json\s*/i, "").replace(/```\s*$/, "").trim();

    let parsed: any;
    try {
      parsed = JSON.parse(cleanJson);
    } catch {
      const fixed = cleanJson
        .replace(/,\s*}/g, "}")
        .replace(/,\s*]/g, "]")
        .replace(/(['"])?(\w+)(['"])?\s*:/g, '"$2":')
        .replace(/:\s*'([^']*)'/g, ': "$1"');
      try {
        parsed = JSON.parse(fixed);
      } catch {
        console.error("AI upgrade: JSON repair failed, retrying...");
        const retry = await arkClient.chat.completions.create({
          model: ARK_CHAT_MODEL,
          max_tokens: 4096,
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: `我的產業/行業/產品是：${industry}` },
            { role: "assistant", content: text },
            { role: "user", content: "你的 JSON 格式有誤，請重新輸出正確的純 JSON（不要 markdown 代碼區塊）" },
          ],
        });
        const retryText = retry.choices?.[0]?.message?.content || "";
        const retryClean = retryText.replace(/^```json\s*/i, "").replace(/```\s*$/, "").trim();
        parsed = JSON.parse(retryClean);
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
