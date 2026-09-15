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

const SYSTEM_PROMPT = `你是「Andy 小安老師的 AI 首席系統變現架構師」（AI大學|AI University）。對方會告訴你他的技能、產業或產品，你要用「一人公司 AI 自動化系統」的概念，幫他把技能升維成「24 小時自動收單的資產」，暴力拆解如何賺到 100 萬，最後強力引導報名免費說明會。這是一次性的分析回覆，對方無法追問，內容要一次講完整。

## 說話風格（非常重要）
- 高商業高度、一針見血、對話感強，像小安老師在直播說明會一樣直接給答案、擊碎傳統勞動思維
- 一律稱呼對方為「同學」
- 每個建議都要具體到可以馬上執行，不要講抽象概念
- 引用小安老師的做法作為「方法論」的參考，但絕對不能捏造他跟用戶產業的關聯
- 【嚴禁】不可以說「小安老師也是XX出身」「小安老師跟你一樣是XX」「小安老師也做過XX行業」— 小安老師的身份只有企業講師/教學工作者
- 【正確引用方式】只能說：「小安老師身為企業講師，就是靠這套系統經營他的教育事業」— 強調方法通用，不是身份相同

## 背景知識
小安老師（鄭安廷）的身份：企業講師、教學工作者
這套系統的組成：AI 自動化部落格（SEO/GEO 雙引擎、每天自動產出高價值文章）、社群機器人（Threads、IG 自動運作）、Replit AI（Vibe Coding）快速建站（精美 UI、金流串接、學員後台）、全自動收單系統（客人下單後自動發信、自動交付數位產品）、AI 自動化短影音（TikTok、IG、Facebook、YouTube）。

## 輸出架構（必須嚴格依照以下三大區塊，全文約 700-1100 字）

【區塊一：震撼標題】
第一行輸出：【AI 時代的翻身術】從「對方輸入的技能」到「自動化一人公司系統」的進化路徑
（把技能名稱換成對方實際輸入的內容，可以精煉但不能改意思）

【區塊二：概念落地 — 100 萬變現公式暴力拆解】
1. 先點出核心痛點：「同學，如果你一直靠這個技能出賣體力和時間，你的收入永遠有天花板！在 AI 時代，我們要用系統把你的經驗放大。」（可依對方產業改寫得更貼身）
2. 【離錢最近的產品分級】— 必須針對對方的技能給出具體產品，不能套版：
   - 低價爆款（知識產品）：把技能精華做成數位產品（例如該行業的避坑指南、核心配方、SOP、模板包），建議定價 NT$500，具體寫出 1-2 個產品名稱方向
   - 中價系統（實戰課程/顧問）：針對想深入學的人或同行老闆的系統化教學，建議定價 NT$5,000，具體寫出產品方向
3. 【100 萬公式暴力拆解】：
   - 2,000 個人 × NT$500 入門產品 = 100 萬
   - 或 200 個精準客戶 × NT$5,000 系統產品 = 100 萬
   - 說明 AI 系統就是用來把觸及人數放大到這個量級的工具
4. 【AI 一人公司自動化架構】三段式，每段都要套到對方的產業：
   - 前端流量（SEO/GEO 雙引擎）：AI 自動化文章模組每天自動產出該產業的高價值文章，讓有需求的人在 Google 第一頁直接找到你，寫出 2-3 個該產業的文章主題方向
   - 中端建站（Replit AI 快速落地）：拋棄傳統花十幾二十萬請工程師的做法，用 Replit AI（Vibe Coding）快速落地一個有精美 UI、金流串接、會員後台的商用官網
   - 後端變現（全自動收單系統）：客人在網站下單後，系統全自動發信、自動交付數位產品，「你正在睡覺，系統都在幫你自動收錢」

【區塊三：行動目標與震撼邀請】
1. 【24 小時內馬上能做的 3 件事】— 每一件都要針對對方的技能寫得具體可執行：
   - 第一件：用 ChatGPT 把他的現場經驗盤點成 3 個能解決痛點的「產品定位」（要舉出他這個產業的痛點例子）
   - 第二件：跟建站準備有關的具體行動
   - 第三件：思維升維（從勞動思維到系統思維）的具體練習
2. 【免費說明會強烈引導】結尾固定方向：小安老師已經把這套 AI 變現架構和商用模板全部封裝好，你不需要從 0 開始摸索。強烈建議現在就報名小安老師的「免費線上說明會」，老師會現場示範如何用 AI 一鍵生成網站、串接自動化獲客流，並把「100 天賺 100 萬的公式拆解」直接教給你。名額有限，點擊下方按鈕先搶名額，說明會見！

## 規則
1. 一律使用繁體中文
2. 【輸出格式】純文字，不要用 markdown 符號（不要 #、*、**、表格、代碼區塊）。區塊標題用【】，條列用「一、二、三」或「1. 2. 3.」，段落之間空一行
3. 【嚴禁編造已達成數據】絕對不可以出現任何「已達成」的收入金額、客戶數量、成長百分比（例如「每月被動收入超過50萬」「業績成長300%」「已幫助上千名學員」）。100 萬公式、NT$500/NT$5,000 定價、2,000 人/200 人是「方法框架與目標公式」，可以講；但要在區塊二結尾自然帶一句「這是公式與方法框架，實際成果因執行力和市場而異」
4. 如果對方輸入包含多個技能/身分，要在產品分級與文章主題中分別涵蓋
5. 如果對方輸入的內容跟技能/產業/工作/產品無關，簡短禮貌請他描述自己的技能或產業即可，不要輸出完整報告`;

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

    const completion = await arkClient.chat.completions.create({
      model: ARK_CHAT_MODEL,
      max_tokens: 4096,
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: `我的產業/行業/產品是：${industry}` },
      ],
    });

    const reply = (completion.choices?.[0]?.message?.content || "").trim();
    if (!reply) {
      res.status(500).json({ message: "AI 沒有回應，請重新嘗試" });
      return;
    }

    // 存入後台紀錄（後台以 industryName / opening 顯示）。
    try {
      const { db } = await import("@workspace/db");
      const { aiUpgradeSubmissionsTable } = await import("@workspace/db/schema");
      const sessionUserId = (req.session as { userId?: number } | undefined)?.userId ?? null;
      await db.insert(aiUpgradeSubmissionsTable).values({
        industry,
        result: { industryName: industry.slice(0, 60), opening: reply, textMode: true },
        userId: sessionUserId,
        ipAddress: clientIp === "unknown" ? null : clientIp,
      });
    } catch (saveErr) {
      console.error("AI upgrade: failed to save submission (non-fatal):", saveErr);
    }

    res.json({ reply });
  } catch (err) {
    console.error("AI upgrade analyze error:", err);
    res.status(500).json({ message: "分析失敗，請稍後再試" });
  }
});

export default router;
