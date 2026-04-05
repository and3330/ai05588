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

    const Anthropic = (await import("@anthropic-ai/sdk")).default;
    const client = new Anthropic({
      baseURL: process.env.AI_INTEGRATIONS_ANTHROPIC_BASE_URL,
      apiKey: process.env.AI_INTEGRATIONS_ANTHROPIC_API_KEY,
    });

    const systemPrompt = `你是 Nocoding AI 大學的「AI 一人公司」產業轉型顧問。你的任務是根據用戶輸入的產業、行業或產品，生成一份具體的 AI 轉型方案。

規則：
1. 使用繁體中文
2. 回傳純 JSON 格式（不要 markdown 代碼區塊）
3. 內容要具體、實用、有說服力，針對該產業量身定制
4. 每個區塊都要有 2-3 個具體的應用場景或建議
5. WordPress 成本對比要有具體數字
6. 語氣專業但親切，讓非技術背景的人也能理解

JSON 格式：
{
  "industryName": "用戶產業的簡潔名稱",
  "headline": "一句針對該產業的吸睛轉型標語（15-25字）",
  "summary": "一段 50-80 字的總結，說明這個產業如何透過 AI 一人公司系統實現轉型",
  "sections": [
    {
      "id": "blog",
      "title": "打造你的「OO產業」個人資訊中心",
      "description": "針對該產業如何建立個人化的部落格和知識庫",
      "benefits": ["具體好處1", "具體好處2", "具體好處3"]
    },
    {
      "id": "seo",
      "title": "AI 自動化內容 × SEO 流量引擎",
      "description": "針對該產業如何用 AI 自動撰寫內容並優化 SEO",
      "benefits": ["具體好處1", "具體好處2", "具體好處3"]
    },
    {
      "id": "social",
      "title": "社群全自動經營系統",
      "description": "針對該產業如何在 IG、Facebook、Threads 自動化經營",
      "benefits": ["具體好處1", "具體好處2", "具體好處3"]
    },
    {
      "id": "service",
      "title": "全自動客服 × 智能轉單系統",
      "description": "針對該產業如何用 AI 機器人處理客服和轉單",
      "benefits": ["具體好處1", "具體好處2", "具體好處3"]
    }
  ],
  "costComparison": {
    "wordpress": {
      "template": "NT$15,000 ~ 50,000",
      "hosting": "NT$3,000 ~ 8,000/年",
      "plugins": "NT$5,000 ~ 20,000/年",
      "maintenance": "NT$2,000 ~ 5,000/月",
      "total": "首年約 NT$80,000 ~ 200,000"
    },
    "aiSystem": {
      "setup": "僅需 NT$7,980 一次性費用",
      "monthly": "幾乎零額外成本",
      "saving": "省下 90% 以上費用"
    },
    "summary": "一段針對該產業的成本對比總結（30-50字）"
  },
  "cta": "一句鼓勵報名說明會的話（20-30字）"
}`;

    const message = await client.messages.create({
      model: "claude-sonnet-4-6",
      max_tokens: 4096,
      messages: [
        {
          role: "user",
          content: `我的產業/行業/產品是：${industry}`,
        },
      ],
      system: systemPrompt,
    });

    const block = message.content[0];
    const text = block.type === "text" ? block.text : "";
    const cleanJson = text.replace(/^```json\s*/i, "").replace(/```\s*$/, "").trim();

    const parsed = JSON.parse(cleanJson);

    if (
      !parsed.industryName ||
      !parsed.headline ||
      !parsed.summary ||
      !Array.isArray(parsed.sections) ||
      parsed.sections.length === 0 ||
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
